import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { createEventCatalog, createMemoryCacheStore, EVENT_STATUSES, inlineIngestion, type CatalogState, type DeviceCalendar, type EventCatalog } from '../src/index.ts';
import { ENDPOINT_URL, fakeClock, ok, scriptedHttp } from './support/fakes.ts';

const HOUR = 3_600_000;
const START = Date.UTC(2027, 2, 1, 18, 0);

test('names the four Event Statuses in Status Summary order', () => {
  assert.deepEqual(EVENT_STATUSES, ['upcoming', 'live', 'past', 'cancelled']);
});

describe('Event Catalog repository: Event Status as time passes', () => {
  test('notifies subscribers when midnight groups and the rolling 72-hour rail change', async () => {
    const midnight = Date.UTC(2027, 2, 2);
    const { catalog, time, requests } = await readyCatalog(
      payload(
        { id: 'tomorrow', date: iso(midnight + 18 * HOUR) },
        { id: 'rail', date: iso(midnight + 72 * HOUR) },
      ),
      midnight - HOUR,
      { timeZone: 'UTC', locale: 'en-GB' },
    );
    const city = { city: 'London', country: 'United Kingdom' };
    const updates: Promise<{ groups: readonly string[]; rail: readonly string[] }>[] = [];
    catalog.subscribe(() => {
      updates.push(catalog.query({ city }).then((result) => ({
        groups: result.groups.map((group) => group.title),
        rail: Array.from(result.happeningSoon, (index) => catalog.event(index).id),
      })));
    });

    time.advanceTo(midnight);
    time.advanceTo(midnight + 1);

    assert.deepEqual(await Promise.all(updates), [
      { groups: ['Today', 'This week'], rail: ['tomorrow'] },
      { groups: ['Today', 'This week'], rail: ['tomorrow', 'rail'] },
    ]);
    assert.equal(requests.length, 1);
  });

  test('updates groups at device-local midnight on a daylight-saving transition day', async () => {
    const midnight = Date.UTC(2027, 2, 14, 5);
    const { catalog, time } = await readyCatalog(
      payload({ id: 'later', date: iso(Date.UTC(2027, 2, 14, 16)) }),
      midnight - 1,
      { timeZone: 'America/New_York', locale: 'en-US' },
    );
    const city = { city: 'London', country: 'United Kingdom' };
    const updates: Promise<readonly string[]>[] = [];
    catalog.subscribe(() => updates.push(catalog.query({ city }).then((result) => result.groups.map(({ title }) => title))));

    time.advanceTo(midnight);

    assert.deepEqual(await Promise.all(updates), [['Today']]);
  });

  test('a dinner is Upcoming before its Start Time, Live for its 3 h Event Duration, then Past', async () => {
    const { catalog, time } = await readyCatalog(payload({ id: 'evt_dinner', type: 'dinner', date: iso(START) }), START - 1);

    assert.equal(statusOf(catalog, 'evt_dinner'), 'upcoming');
    time.advanceTo(START);
    assert.equal(statusOf(catalog, 'evt_dinner'), 'live');
    time.advanceTo(START + 3 * HOUR - 1);
    assert.equal(statusOf(catalog, 'evt_dinner'), 'live');
    time.advanceTo(START + 3 * HOUR);
    assert.equal(statusOf(catalog, 'evt_dinner'), 'past');
  });

  for (const [type, hours] of [
    ['drink', 2],
    ['brunch', 2],
    ['run', 1],
    ['other', 2],
    ['wine tasting', 2],
  ] as const) {
    test(`a ${type} stays Live for ${hours} h after its Start Time`, async () => {
      const { catalog, time } = await readyCatalog(payload({ id: 'evt_x', type, date: iso(START) }), START);

      time.advanceTo(START + hours * HOUR - 1);
      assert.equal(statusOf(catalog, 'evt_x'), 'live');
      time.advanceTo(START + hours * HOUR);
      assert.equal(statusOf(catalog, 'evt_x'), 'past');
    });
  }

  test('a server status other than cancelled is ignored', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'evt_said_past', status: 'past', date: iso(START + HOUR) },
        { id: 'evt_said_upcoming', status: 'upcoming', date: iso(START - 4 * HOUR) },
      ),
      START,
    );

    assert.equal(statusOf(catalog, 'evt_said_past'), 'upcoming');
    assert.equal(statusOf(catalog, 'evt_said_upcoming'), 'past');
  });

  test('Cancelled overrides Upcoming, Live and Past', async () => {
    const { catalog, time } = await readyCatalog(
      payload({ id: 'evt_cancelled', status: 'cancelled', date: iso(START) }),
      START - 1,
    );

    for (const now of [START - 1, START + HOUR, START + 4 * HOUR]) {
      time.advanceTo(now);
      assert.equal(statusOf(catalog, 'evt_cancelled'), 'cancelled');
    }
  });

  test('subscribers hear each time an Event changes status, with no refetch', async () => {
    const { catalog, time, requests } = await readyCatalog(
      payload(
        { id: 'evt_run', type: 'run', date: iso(START) },
        { id: 'evt_dinner', type: 'dinner', date: iso(START + 30 * 60_000) },
      ),
      START - HOUR,
    );
    const heard: (number | string)[][] = [];
    catalog.subscribe(() => {
      const minutes = (time.now() - START) / 60_000;
      heard.push([minutes, statusOf(catalog, 'evt_run'), statusOf(catalog, 'evt_dinner')]);
    });

    time.advanceTo(START + 4 * HOUR);

    assert.deepEqual(
      heard,
      [
        [0, 'live', 'upcoming'],
        [30, 'live', 'live'],
        [60, 'past', 'live'],
        [210, 'past', 'past'],
      ],
    );
    assert.equal(requests.length, 1);
    assert.equal(catalog.getState().status, 'ready');
  });

  test('a status change bumps the status version but keeps the catalog version, so query indexes stay valid', async () => {
    const { catalog, time } = await readyCatalog(payload({ id: 'evt_dinner', date: iso(START) }), START - 1);
    const before = catalog.getState();

    time.advanceTo(START);

    const after = catalog.getState();
    assert.ok(before.status === 'ready' && after.status === 'ready');
    assert.equal(after.catalogVersion, before.catalogVersion);
    assert.notEqual(after.statusVersion, before.statusVersion);
  });

  test('a stopped repository stops tracking Event Status', async () => {
    const { catalog, time } = await readyCatalog(payload({ id: 'evt_dinner', date: iso(START) }), START - 1);
    let heard = 0;
    catalog.subscribe(() => heard++);

    catalog.stop();
    time.advanceTo(START + 4 * HOUR);

    assert.equal(heard, 0);
    assert.equal(time.pendingTimers(), 0);
  });

  test('a distant status boundary is still reached after discovery updates', async () => {
    const farAway = START + 60 * 24 * HOUR;
    const { catalog, time } = await readyCatalog(payload({ id: 'evt_later', date: iso(farAway) }), START);
    let heard = 0;
    catalog.subscribe(() => heard++);

    time.advanceTo(farAway - 1);
    assert.ok(heard > 0);
    const before = heard;
    time.advanceTo(farAway);
    assert.equal(heard, before + 1);
    assert.equal(statusOf(catalog, 'evt_later'), 'live');
  });
});

describe('Event Catalog repository: discovery visibility', () => {
  test('a catalog that is not ready answers with no Events', async () => {
    const catalog = createEventCatalog(
      { http: scriptedHttp().client, ingestion: inlineIngestion, cacheStore: createMemoryCacheStore(), clock: fakeClock(START) },
      { endpointUrl: ENDPOINT_URL },
    );

    assert.deepEqual(await catalog.query({ city: { city: 'London', country: 'United Kingdom' } }), {
      indexes: new Int32Array(0),
      happeningSoon: new Int32Array(0),
      groups: [],
      facets: { types: [] },
    });
  });
});

async function readyCatalog(body: string, now: number, calendar?: DeviceCalendar) {
  const time = fakeClock(now);
  const { client, requests } = scriptedHttp(ok(body));
  const catalog = createEventCatalog(
    { http: client, ingestion: inlineIngestion, cacheStore: createMemoryCacheStore(), clock: time, calendar },
    { endpointUrl: ENDPOINT_URL },
  );
  const done = settled(catalog);
  catalog.start();
  assert.equal((await done).status, 'ready');
  return { catalog, time, requests };
}

function settled(catalog: EventCatalog) {
  return new Promise<CatalogState>((resolve) => {
    const unsubscribe = catalog.subscribe(() => {
      const state = catalog.getState();
      if (state.status === 'ready' || state.status === 'error') {
        unsubscribe();
        resolve(state);
      }
    });
  });
}

function statusOf(catalog: EventCatalog, id: string) {
  const event = catalog.lookup(id);
  assert.ok(event, `no Event ${id}`);
  return event.status;
}

function iso(time: number) {
  return new Date(time).toISOString();
}

/** A small hand-written payload of London Events, overridden per record. */
function payload(...records: Record<string, unknown>[]): string {
  return JSON.stringify(
    records.map((record, i) => ({
      id: `evt_${i}`,
      type: 'dinner',
      date: iso(START),
      zone: { id: 27, name: 'Soho', city: { id: 11, name: 'London', country: { id: 7, name: 'United Kingdom' } } },
      booked: 0,
      capacity: 10,
      status: 'upcoming',
      ...record,
    })),
  );
}
