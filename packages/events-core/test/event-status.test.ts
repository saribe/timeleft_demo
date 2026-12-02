import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { createEventCatalog, createMemoryCacheStore, EVENT_STATUSES, inlineIngestion, type CatalogState, type EventCatalog } from '../src/index.ts';
import { ENDPOINT_URL, fakeClock, ok, pinnedCatalogBody, scriptedHttp } from './support/fakes.ts';

const HOUR = 3_600_000;
const START = Date.UTC(2027, 2, 1, 18, 0);

test('names the four Event Statuses in Status Summary order', () => {
  assert.deepEqual(EVENT_STATUSES, ['upcoming', 'live', 'past', 'cancelled']);
});

describe('Event Catalog repository: Event Status as time passes', () => {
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
    const heard: Promise<number[]>[] = [];
    catalog.subscribe(() => {
      const minutes = (time.now() - START) / 60_000;
      heard.push(catalog.query().then(({ summary }) => [minutes, summary.upcoming, summary.live, summary.past]));
    });

    time.advanceTo(START + 4 * HOUR);

    assert.deepEqual(
      await Promise.all(heard),
      [
        [0, 1, 1, 0],
        [30, 0, 2, 0],
        [60, 0, 1, 1],
        [210, 0, 0, 2],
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

  test('a boundary beyond the longest timer delay is still reached', async () => {
    const farAway = START + 60 * 24 * HOUR;
    const { catalog, time } = await readyCatalog(payload({ id: 'evt_later', date: iso(farAway) }), START);
    let heard = 0;
    catalog.subscribe(() => heard++);

    time.advanceTo(farAway - 1);
    assert.equal(heard, 0);
    time.advanceTo(farAway);
    assert.equal(heard, 1);
    assert.equal(statusOf(catalog, 'evt_later'), 'live');
  });
});

/** One Live Event at this moment: evt_251, a dinner from 20:00 to 23:00. */
const FIXTURE_NOW = Date.UTC(2026, 11, 1, 21, 0);

describe('Event Catalog repository: Status Summary and default visibility', () => {
  test('counts the real catalog by Event Status at a fixed now', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody(), FIXTURE_NOW);

    const { summary } = await catalog.query();

    assert.deepEqual(summary, { total: 1192, upcoming: 626, live: 1, past: 561, cancelled: 4 });
  });

  test('by default lists only Upcoming and Live Events', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody(), FIXTURE_NOW);

    const { indexes } = await catalog.query();

    assert.equal(indexes.length, 627);
    assert.deepEqual(statusesIn(catalog, indexes), ['live', 'upcoming']);
  });

  test('a status filter changes the list but not the Status Summary', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody(), FIXTURE_NOW);
    const unfiltered = await catalog.query();

    const pastAndCancelled = await catalog.query({ statuses: ['past', 'cancelled'] });

    assert.equal(pastAndCancelled.indexes.length, 565);
    assert.deepEqual(statusesIn(catalog, pastAndCancelled.indexes), ['cancelled', 'past']);
    assert.deepEqual(pastAndCancelled.summary, unfiltered.summary);
  });

  test('a status filter with no statuses lists no Events and keeps the Status Summary', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody(), FIXTURE_NOW);

    const { indexes, summary } = await catalog.query({ statuses: [] });

    assert.equal(indexes.length, 0);
    assert.equal(summary.total, 1192);
  });

  test('listed Events stay soonest Start Time first', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody(), FIXTURE_NOW);

    const { indexes } = await catalog.query({ statuses: ['upcoming', 'live', 'past', 'cancelled'] });

    const startTimes = Array.from(indexes, (index) => catalog.event(index).startTime);
    assert.equal(startTimes.length, 1192);
    assert.deepEqual(
      startTimes,
      [...startTimes].sort((a, b) => a - b),
    );
  });

  test('a catalog that is not ready answers with no Events and an empty Status Summary', async () => {
    const catalog = createEventCatalog(
      { http: scriptedHttp().client, ingestion: inlineIngestion, cacheStore: createMemoryCacheStore(), clock: fakeClock(FIXTURE_NOW) },
      { endpointUrl: ENDPOINT_URL },
    );

    assert.deepEqual(await catalog.query(), {
      indexes: new Int32Array(0),
      happeningSoon: new Int32Array(0),
      groups: [],
      summary: { total: 0, upcoming: 0, live: 0, past: 0, cancelled: 0 },
      facets: { countries: [], cities: [], zones: [], types: [] },
    });
  });
});

function statusesIn(catalog: EventCatalog, indexes: Int32Array) {
  return [...new Set(Array.from(indexes, (index) => catalog.event(index).status))].sort();
}

async function readyCatalog(body: string, now: number) {
  const time = fakeClock(now);
  const { client, requests } = scriptedHttp(ok(body));
  const catalog = createEventCatalog(
    { http: client, ingestion: inlineIngestion, cacheStore: createMemoryCacheStore(), clock: time },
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

/** Reads an Event's status by id from the whole catalog, whatever the status filter. */
function statusOf(catalog: EventCatalog, id: string) {
  const state = catalog.getState();
  assert.equal(state.status, 'ready');
  for (let index = 0; index < state.eventCount; index++) {
    const event = catalog.event(index);
    if (event.id === id) return event.status;
  }
  assert.fail(`no Event ${id}`);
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
