import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { createEventCatalog, inlineIngestion, type CatalogState, type EventCatalog, type EventView } from '../src/index.ts';
import {
  emptyCache,
  ENDPOINT_URL,
  fakeClock,
  ok,
  pinnedCatalogBody,
  recordingTelemetry,
  scriptedHttp,
} from './support/fakes.ts';

/** Before the catalog's first Start Time, so every Event that isn't Cancelled is Upcoming. */
const BEFORE_THE_CATALOG = Date.UTC(2024, 0, 1);

const SOHO = { id: 27, name: 'Soho', city: { id: 11, name: 'London', country: { id: 7, name: 'United Kingdom' } } };

describe('Event Catalog repository: repairing bad records', () => {
  test('an empty Zone name is repaired from another record with the same zone id', async () => {
    const { catalog } = await readyCatalog(
      payload({ id: 'evt_named' }, { id: 'evt_blank', zone: { ...SOHO, name: '' } }),
    );

    assert.equal((await viewById(catalog, 'evt_blank')).zone, 'Soho');
  });

  test('an Event Type with stray case or whitespace is trimmed and lowercased, and reported', async () => {
    const { catalog, telemetry } = await readyCatalog(payload({ id: 'evt_shouty', type: ' DRINK ' }));

    assert.equal((await viewById(catalog, 'evt_shouty')).type, 'drink');
    assert.deepEqual(reported(telemetry), [['event-type-normalized', 'evt_shouty']]);
  });

  test('an empty or missing Event Type becomes other, and is reported', async () => {
    const { catalog, telemetry } = await readyCatalog(
      payload({ id: 'evt_blank', type: '' }, { id: 'evt_null', type: null }),
    );

    assert.equal((await viewById(catalog, 'evt_blank')).type, 'other');
    assert.equal((await viewById(catalog, 'evt_null')).type, 'other');
    assert.deepEqual(reported(telemetry), [
      ['event-type-missing', 'evt_blank'],
      ['event-type-missing', 'evt_null'],
    ]);
  });

  test('an Event with Booked above Capacity is Full with no Spots Left, and is reported', async () => {
    const { catalog, telemetry } = await readyCatalog(payload({ id: 'evt_over', booked: 16, capacity: 12 }));

    assert.deepEqual(pick(await viewById(catalog, 'evt_over'), 'booked', 'capacity', 'spotsLeft', 'full'), {
      booked: 16,
      capacity: 12,
      spotsLeft: 0,
      full: true,
    });
    assert.deepEqual(reported(telemetry), [['booked-above-capacity', 'evt_over']]);
  });

  test('an Event with Capacity 0 is Full, even when Booked is unknown, and is reported', async () => {
    const { catalog, telemetry } = await readyCatalog(
      payload({ id: 'evt_zero', booked: 0, capacity: 0 }, { id: 'evt_zero_unknown', booked: null, capacity: 0 }),
    );

    assert.deepEqual(pick(await viewById(catalog, 'evt_zero'), 'spotsLeft', 'full'), { spotsLeft: 0, full: true });
    assert.deepEqual(pick(await viewById(catalog, 'evt_zero_unknown'), 'booked', 'spotsLeft', 'full'), {
      booked: null,
      spotsLeft: 0,
      full: true,
    });
    assert.deepEqual(reported(telemetry), [
      ['capacity-zero', 'evt_zero'],
      ['capacity-zero', 'evt_zero_unknown'],
      ['booked-unknown', 'evt_zero_unknown'],
    ]);
  });

  test('a null Booked leaves availability unknown, and is reported', async () => {
    const { catalog, telemetry } = await readyCatalog(payload({ id: 'evt_unknown', booked: null, capacity: 12 }));

    assert.deepEqual(pick(await viewById(catalog, 'evt_unknown'), 'booked', 'spotsLeft', 'full'), {
      booked: null,
      spotsLeft: null,
      full: false,
    });
    assert.deepEqual(reported(telemetry), [['booked-unknown', 'evt_unknown']]);
  });

  test('each repair is reported as a Data Quality Issue log record and counter increment', async () => {
    const { telemetry } = await readyCatalog(
      payload({ id: 'evt_named' }, { id: 'evt_blank', zone: { ...SOHO, name: '' } }),
    );

    assert.deepEqual(
      telemetry.logs.map((log) => log.attributes),
      [{ 'data_quality.kind': 'zone-name-repaired', 'event.id': 'evt_blank' }],
    );
    assert.equal(telemetry.logs[0]?.severityText, 'WARN');
    assert.deepEqual(telemetry.counts, [
      { counter: 'timeleft.data_quality.issues', value: 1, attributes: { 'data_quality.kind': 'zone-name-repaired' } },
    ]);
  });

  test('a missing City is repaired, with its Country, from another record with the same zone id', async () => {
    const { catalog } = await readyCatalog(
      payload({ id: 'evt_cityless', zone: { ...SOHO, city: null } }, { id: 'evt_named' }),
    );

    assert.deepEqual(pick(await viewById(catalog, 'evt_cityless'), 'zone', 'city', 'country'), {
      zone: 'Soho',
      city: 'London',
      country: 'United Kingdom',
    });
  });
});

describe('Event Catalog repository: dropping records that cannot be shown', () => {
  test('a record with no Start Time is dropped, and reported', async () => {
    const { catalog, state, telemetry } = await readyCatalog(
      payload({ id: 'evt_kept' }, { id: 'evt_null', date: null }, { id: 'evt_garbled', date: 'soon' }),
    );

    assert.deepEqual(await ids(catalog), ['evt_kept']);
    assert.equal(state.status === 'ready' && state.eventCount, 1);
    assert.deepEqual(reported(telemetry), [
      ['start-time-missing', 'evt_null'],
      ['start-time-missing', 'evt_garbled'],
    ]);
  });

  test('a record whose Location cannot be resolved from its zone or zone id is dropped, and reported', async () => {
    const { catalog, telemetry } = await readyCatalog(
      payload(
        { id: 'evt_kept' },
        { id: 'evt_no_zone', zone: null },
        { id: 'evt_orphan', zone: { id: 99, name: '', city: null } },
      ),
    );

    assert.deepEqual(await ids(catalog), ['evt_kept']);
    assert.deepEqual(reported(telemetry), [
      ['location-unresolvable', 'evt_no_zone'],
      ['location-unresolvable', 'evt_orphan'],
    ]);
  });

  test('for a duplicate id the first record wins and the later one is dropped, and reported', async () => {
    const { catalog, telemetry } = await readyCatalog(
      payload({ id: 'evt_twice', type: 'drink' }, { id: 'evt_twice', type: 'dinner' }),
    );

    assert.deepEqual(await ids(catalog), ['evt_twice']);
    assert.equal((await viewById(catalog, 'evt_twice')).type, 'drink');
    assert.deepEqual(reported(telemetry), [['duplicate-id', 'evt_twice']]);
  });

  test('a record with no id is dropped, and reported with an empty Event id', async () => {
    const { catalog, telemetry } = await readyCatalog(payload({ id: 'evt_kept' }, { id: null }));

    assert.deepEqual(await ids(catalog), ['evt_kept']);
    assert.deepEqual(reported(telemetry), [['id-missing', '']]);
  });
});

describe('Event Catalog repository: Data Quality Issues in the real catalog', () => {
  test('keeps 1192 Events, drops 8, and exposes the Data Quality Issue counts in its state', async () => {
    const { state } = await readyCatalog(pinnedCatalogBody());

    assert.partialDeepStrictEqual(state, {
      status: 'ready',
      eventCount: 1192,
      dataQualityIssues: {
        'zone-name-repaired': 2,
        'city-repaired': 2,
        'event-type-normalized': 4,
        'event-type-missing': 2,
        'booked-above-capacity': 4,
        'capacity-zero': 3,
        'booked-unknown': 3,
        'id-missing': 0,
        'start-time-missing': 3,
        'location-unresolvable': 4,
        'duplicate-id': 1,
      },
    });
  });

  test('reports each drop with its Event id', async () => {
    const { telemetry } = await readyCatalog(pinnedCatalogBody());
    const drops = new Set(['start-time-missing', 'location-unresolvable', 'duplicate-id']);

    assert.deepEqual(
      reported(telemetry)
        .filter(([kind]) => drops.has(String(kind)))
        .sort(),
      [
        ['duplicate-id', 'evt_219'],
        ['location-unresolvable', 'evt_1147'],
        ['location-unresolvable', 'evt_636'],
        ['location-unresolvable', 'evt_951'],
        ['location-unresolvable', 'evt_995'],
        ['start-time-missing', 'evt_76'],
        ['start-time-missing', 'evt_865'],
        ['start-time-missing', 'evt_894'],
      ],
    );
    assert.equal(telemetry.counts.length, telemetry.logs.length);
  });

  test('repairs Locations from the zone id and keeps the first evt_219', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody());
    const location = async (id: string) => pick(await viewById(catalog, id), 'zone', 'city', 'country');

    assert.deepEqual(await location('evt_60'), { zone: 'Brooklyn', city: 'New York', country: 'United States' });
    assert.deepEqual(await location('evt_280'), { zone: 'Le Marais', city: 'Paris', country: 'France' });
    assert.deepEqual(await location('evt_530'), { zone: 'Malasaña', city: 'Madrid', country: 'Spain' });
    assert.deepEqual(await location('evt_569'), { zone: 'Shoreditch', city: 'London', country: 'United Kingdom' });
    assert.deepEqual(pick(await viewById(catalog, 'evt_219'), 'type', 'city'), { type: 'drink', city: 'Paris' });
  });

  test('normalizes Event Types and marks Full and unknown availability', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody());
    const view = (id: string) => viewById(catalog, id);

    assert.deepEqual(
      await Promise.all(['evt_832', 'evt_233', 'evt_484', 'evt_489', 'evt_308', 'evt_503'].map(async (id) => (await view(id)).type)),
      ['drink', 'run', 'dinner', 'drink', 'other', 'other'],
    );
    for (const id of ['evt_87', 'evt_361', 'evt_996', 'evt_1128', 'evt_41', 'evt_172', 'evt_114']) {
      assert.equal((await view(id)).full, true, `${id} should be Full`);
    }
    for (const id of ['evt_559', 'evt_327', 'evt_414']) {
      assert.deepEqual(pick(await view(id), 'booked', 'spotsLeft'), { booked: null, spotsLeft: null }, id);
    }
  });
});

async function ids(catalog: EventCatalog): Promise<string[]> {
  const { indexes } = await catalog.query();
  return Array.from(indexes, (index) => catalog.event(index).id);
}

async function readyCatalog(body: string) {
  const { client } = scriptedHttp(ok(body));
  const telemetry = recordingTelemetry();
  const catalog = createEventCatalog(
    { http: client, ingestion: inlineIngestion, telemetry, ...emptyCache(), clock: fakeClock(BEFORE_THE_CATALOG) },
    { endpointUrl: ENDPOINT_URL },
  );
  const done = new Promise<CatalogState>((resolve) => {
    const unsubscribe = catalog.subscribe(() => {
      const state = catalog.getState();
      if (state.status === 'ready' || state.status === 'error') {
        unsubscribe();
        resolve(state);
      }
    });
  });
  catalog.start();
  const state = await done;
  assert.equal(state.status, 'ready');
  return { catalog, state, telemetry };
}

async function viewById(catalog: EventCatalog, id: string): Promise<EventView> {
  const { indexes } = await catalog.query();
  const view = Array.from(indexes, (index) => catalog.event(index)).find((event) => event.id === id);
  assert.ok(view, `no Event ${id} in the query result`);
  return view;
}

/** The Data Quality Issues reported as log records, as [kind, Event id] pairs. */
function reported(telemetry: ReturnType<typeof recordingTelemetry>) {
  return telemetry.logs.map((log) => [log.attributes?.['data_quality.kind'], log.attributes?.['event.id']]);
}

function pick<T, K extends keyof T>(value: T, ...keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((key) => [key, value[key]])) as Pick<T, K>;
}

/** A small hand-written payload: Soho dinners on 1 March 2027, one hour apart, overridden per record. */
function payload(...records: Record<string, unknown>[]): string {
  return JSON.stringify(
    records.map((record, i) => ({
      id: `evt_${i}`,
      type: 'dinner',
      date: new Date(Date.UTC(2027, 2, 1, 18 + i)).toISOString(),
      zone: SOHO,
      booked: 0,
      capacity: 10,
      status: 'upcoming',
      ...record,
    })),
  );
}
