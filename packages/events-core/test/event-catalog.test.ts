import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createEventCatalog,
  inlineIngestion,
  type CatalogState,
  type EventCatalog,
  type EventView,
  type HttpClient,
} from '../src/index.ts';
import { emptyCache, ENDPOINT_URL, fakeClock, heldHttp, ok, pinnedCatalogBody, scriptedHttp } from './support/fakes.ts';

/** Before the catalog's first Start Time, so every Event that isn't Cancelled is Upcoming. */
const BEFORE_THE_CATALOG = Date.UTC(2024, 0, 1);

function catalogWith(http: HttpClient) {
  const catalog = createEventCatalog(
    { http, ingestion: inlineIngestion, ...emptyCache(), clock: fakeClock(BEFORE_THE_CATALOG) },
    { endpointUrl: ENDPOINT_URL },
  );
  const states: CatalogState['status'][] = [];
  catalog.subscribe(() => states.push(catalog.getState().status));
  return { catalog, states };
}

function settled(catalog: { subscribe: (listener: () => void) => () => void; getState: () => CatalogState }) {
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

describe('Event Catalog repository: browsing from the network', () => {
  test('is empty before it starts, then loads the Event Catalog from the endpoint and becomes ready', async () => {
    const { client, requests } = scriptedHttp(ok(pinnedCatalogBody()));
    const { catalog, states } = catalogWith(client);
    assert.equal(catalog.getState().status, 'empty');

    const done = settled(catalog);
    catalog.start();
    await done;

    assert.deepEqual(states, ['loading', 'ready']);
    assert.deepEqual(
      requests.map((request) => request.url),
      [ENDPOINT_URL],
    );
  });

  test('query answers asynchronously with Event indexes, soonest Start Time first', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody());

    const pending = catalog.query();
    assert.ok(pending instanceof Promise);
    const { indexes } = await pending;

    assert.ok(indexes instanceof Int32Array);
    assert.ok(indexes.length > 1000);
    const startTimes = Array.from(indexes, (index) => catalog.event(index).startTime);
    assert.deepEqual(
      startTimes,
      [...startTimes].sort((a, b) => a - b),
    );
  });

  test('an Event view shows its Event Type, Start Time, Location and availability', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody());
    const { indexes } = await catalog.query();

    assert.deepEqual(viewById(catalog, indexes, 'evt_113'), {
      id: 'evt_113',
      type: 'dinner',
      startTime: Date.UTC(2027, 8, 26, 18, 0),
      zone: 'Soho',
      city: 'London',
      country: 'United Kingdom',
      capacity: 60,
      booked: 16,
      spotsLeft: 44,
      full: false,
      status: 'upcoming',
    });
  });

  test('an Event with no Spots Left is Full', async () => {
    const { catalog } = await readyCatalog(
      payload({ id: 'evt_full', booked: 12, capacity: 12 }, { id: 'evt_open', booked: 11, capacity: 12 }),
    );
    const { indexes } = await catalog.query();

    assert.deepEqual(pick(viewById(catalog, indexes, 'evt_full'), 'spotsLeft', 'full'), { spotsLeft: 0, full: true });
    assert.deepEqual(pick(viewById(catalog, indexes, 'evt_open'), 'spotsLeft', 'full'), { spotsLeft: 1, full: false });
  });

  test('an Event whose Booked count is unknown has unknown Spots Left and is not Full', async () => {
    const { catalog } = await readyCatalog(payload({ id: 'evt_unknown', booked: null, capacity: 12 }));
    const { indexes } = await catalog.query();

    assert.deepEqual(pick(viewById(catalog, indexes, 'evt_unknown'), 'booked', 'spotsLeft', 'full'), {
      booked: null,
      spotsLeft: null,
      full: false,
    });
  });
});

describe('Event Catalog repository: name search', () => {
  test('matches Event Type and Location names regardless of case, accents or small typos, and ANDs words', async () => {
    const { catalog } = await readyCatalog(
      payload(
        {
          id: 'paris-dinner',
          type: 'Dinner',
          zone: { id: 1, name: 'Montmartre', city: { name: 'Paris', country: { name: 'France' } } },
        },
        {
          id: 'zurich-drink',
          type: 'Drink',
          zone: { id: 2, name: 'Altstadt', city: { name: 'Zürich', country: { name: 'Switzerland' } } },
        },
        {
          id: 'sao-paulo-dinner',
          type: 'Dinner',
          zone: { id: 3, name: 'Brooklyn', city: { name: 'São Paulo', country: { name: 'Brazil' } } },
        },
      ),
    );

    await assertSearches(catalog, 'PARIS', ['paris-dinner']);
    await assertSearches(catalog, 'paris', ['paris-dinner']);
    await assertSearches(catalog, 'zurich', ['zurich-drink']);
    await assertSearches(catalog, 'sao paulo', ['sao-paulo-dinner']);
    await assertSearches(catalog, 'dinr', ['paris-dinner', 'sao-paulo-dinner']);
    await assertSearches(catalog, 'brooklin', ['sao-paulo-dinner']);
    await assertSearches(catalog, 'paris dinner', ['paris-dinner']);
  });
});

describe('Event Catalog repository: failed fetches', () => {
  test('a network failure with nothing loaded becomes an error state with no Events', async () => {
    const { client } = scriptedHttp(new TypeError('Network request failed'));
    const { catalog, states } = catalogWith(client);

    const done = settled(catalog);
    catalog.start();
    const state = await done;

    assert.deepEqual(states, ['loading', 'error']);
    assert.equal(state.status, 'error');
    assert.equal((await catalog.query()).indexes.length, 0);
  });

  test('a server error response becomes an error state', async () => {
    const { client } = scriptedHttp({ status: 503, headers: {}, body: 'Service Unavailable' });
    const { catalog } = catalogWith(client);

    const done = settled(catalog);
    catalog.start();

    assert.equal((await done).status, 'error');
  });

  test('a body that is not JSON becomes an error state', async () => {
    const { client } = scriptedHttp(ok('<html>maintenance</html>'));
    const { catalog } = catalogWith(client);

    const done = settled(catalog);
    catalog.start();

    assert.equal((await done).status, 'error');
  });

  test('refresh after an error retries the endpoint and becomes ready', async () => {
    const { client, requests } = scriptedHttp(new TypeError('Network request failed'), ok(pinnedCatalogBody()));
    const { catalog, states } = catalogWith(client);
    const failed = settled(catalog);
    catalog.start();
    await failed;

    const retried = settled(catalog);
    catalog.refresh();
    await retried;

    assert.deepEqual(states, ['loading', 'error', 'loading', 'ready']);
    assert.equal(requests.length, 2);
    assert.ok((await catalog.query()).indexes.length > 1000);
  });

  test('a stopped repository ignores a response that arrives later', async () => {
    const { client, release } = heldHttp();
    const { catalog, states } = catalogWith(client);
    catalog.start();
    catalog.stop();

    release(ok(pinnedCatalogBody()));
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.deepEqual(states, ['loading']);
    assert.equal((await catalog.query()).indexes.length, 0);
  });
});

async function readyCatalog(body: string) {
  const { client, requests } = scriptedHttp(ok(body));
  const { catalog, states } = catalogWith(client);
  const done = settled(catalog);
  catalog.start();
  assert.equal((await done).status, 'ready');
  return { catalog, states, requests };
}

function viewById(catalog: EventCatalog, indexes: Int32Array, id: string): EventView {
  const view = Array.from(indexes, (index) => catalog.event(index)).find((event) => event.id === id);
  assert.ok(view, `no Event ${id} in the query result`);
  return view;
}

async function assertSearches(catalog: EventCatalog, search: string, expectedIds: readonly string[]) {
  const { indexes } = await catalog.query({ search });
  assert.deepEqual(Array.from(indexes, (index) => catalog.event(index).id), expectedIds);
}

function pick<T, K extends keyof T>(value: T, ...keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((key) => [key, value[key]])) as Pick<T, K>;
}

/** A small hand-written payload: London dinners on 1 March 2027, one hour apart, overridden per record. */
function payload(...records: Record<string, unknown>[]): string {
  return JSON.stringify(
    records.map((record, i) => ({
      id: `evt_${i}`,
      type: 'dinner',
      date: new Date(Date.UTC(2027, 2, 1, 18 + i)).toISOString(),
      zone: { id: 27, name: 'Soho', city: { id: 11, name: 'London', country: { id: 7, name: 'United Kingdom' } } },
      booked: 0,
      capacity: 10,
      status: 'upcoming',
      ...record,
    })),
  );
}
