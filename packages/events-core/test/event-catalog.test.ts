import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createEventCatalog,
  inlineIngestion,
  type CatalogState,
  type DeviceCalendar,
  type EventCatalog,
  type EventView,
  type HttpClient,
} from '../src/index.ts';
import { emptyCache, ENDPOINT_URL, fakeClock, heldHttp, ok, pinnedCatalogBody, scriptedHttp } from './support/fakes.ts';

/** Before the catalog's first Start Time, so every Event that isn't Cancelled is Upcoming. */
const BEFORE_THE_CATALOG = Date.UTC(2024, 0, 1);

function catalogWith(http: HttpClient, now = BEFORE_THE_CATALOG, calendar?: DeviceCalendar) {
  const catalog = createEventCatalog(
    { http, ingestion: inlineIngestion, ...emptyCache(), clock: fakeClock(now), calendar },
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
      durationMs: 3 * 60 * 60_000,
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

  test('looks up one Event by id through the Event Catalog repository', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody());

    assert.equal(catalog.lookup('evt_113')?.id, 'evt_113');
    assert.equal(catalog.lookup('no-longer-published'), undefined);
  });

  test('derives selectable Country-qualified Cities and finds them by City or Country name', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'paris', zone: { id: 1, name: 'Le Marais', city: { name: 'Paris', country: { name: 'France' } } } },
        { id: 'portugal', status: 'cancelled', zone: { id: 2, name: 'Baixa', city: { name: 'Porto', country: { name: 'Portugal' } } } },
        { id: 'lisbon', zone: { id: 6, name: 'Alfama', city: { name: 'Lisbon', country: { name: 'Portugal' } } } },
        { id: 'springfield-canada', zone: { id: 3, name: 'Downtown', city: { name: 'Springfield', country: { name: 'Canada' } } } },
        { id: 'springfield-us', zone: { id: 4, name: 'Southside', city: { name: 'Springfield', country: { name: 'United States' } } } },
        { id: 'springfield-us-past', date: '2023-01-01T10:00:00.000Z', zone: { id: 5, name: 'Northside', city: { name: 'Springfield', country: { name: 'United States' } } } },
      ),
    );

    assert.deepEqual(catalog.cities(), [
      { selection: { city: 'Lisbon', country: 'Portugal' }, eventCount: 1, flag: '🇵🇹', showCountry: false },
      { selection: { city: 'Paris', country: 'France' }, eventCount: 1, flag: '🇫🇷', showCountry: false },
      { selection: { city: 'Porto', country: 'Portugal' }, eventCount: 1, flag: '🇵🇹', showCountry: false },
      { selection: { city: 'Springfield', country: 'Canada' }, eventCount: 1, flag: '🇨🇦', showCountry: true },
      { selection: { city: 'Springfield', country: 'United States' }, eventCount: 2, flag: '🇺🇸', showCountry: true },
    ]);
    assert.deepEqual(
      catalog.findCities('PORT', { city: 'Porto', country: 'Portugal' }).map(({ selection }) => selection),
      [{ city: 'Porto', country: 'Portugal' }, { city: 'Lisbon', country: 'Portugal' }],
    );
    assert.deepEqual(
      catalog.findCities('pari', { city: 'Paris', country: 'France' }).map(({ selection }) => selection),
      [{ city: 'Paris', country: 'France' }],
    );
  });

  test('folds accents, expands Country matches, de-duplicates matches, and pins the saved City', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'sao', zone: { id: 1, name: 'Centro', city: { name: 'São Paulo', country: { name: 'Brazil' } } } },
        { id: 'rio', zone: { id: 2, name: 'Centro', city: { name: 'Rio de Janeiro', country: { name: 'Brazil' } } } },
        { id: 'zurich', zone: { id: 3, name: 'Altstadt', city: { name: 'Zürich', country: { name: 'Switzerland' } } } },
      ),
    );

    assert.deepEqual(
      catalog.findCities('brazil').map(({ selection }) => selection),
      [
        { city: 'Rio de Janeiro', country: 'Brazil' },
        { city: 'São Paulo', country: 'Brazil' },
      ],
    );
    assert.deepEqual(
      catalog.findCities('sao').map(({ selection }) => selection),
      [{ city: 'São Paulo', country: 'Brazil' }],
    );
    assert.deepEqual(
      catalog.findCities('zil', { city: 'Rio de Janeiro', country: 'Brazil' }).map(({ selection }) => selection),
      [
        { city: 'Rio de Janeiro', country: 'Brazil' },
        { city: 'São Paulo', country: 'Brazil' },
      ],
    );
    assert.deepEqual(
      catalog.findCities('', { city: 'Zürich', country: 'Switzerland' }).map(({ selection }) => selection),
      [
        { city: 'Zürich', country: 'Switzerland' },
        { city: 'Rio de Janeiro', country: 'Brazil' },
        { city: 'São Paulo', country: 'Brazil' },
      ],
    );
  });

  test('revalidates exactly once when an Event id is no longer in the Event Catalog', async () => {
    const body = payload({ id: 'published-event' });
    const { client, requests } = scriptedHttp(ok(body), ok(body));
    const { catalog } = catalogWith(client);
    const ready = settled(catalog);
    catalog.start();
    await ready;

    assert.equal(catalog.lookup('no-longer-published'), undefined);
    assert.equal(catalog.lookup('no-longer-published'), undefined);

    await settled(catalog);
    assert.equal(catalog.lookup('no-longer-published'), undefined);
    assert.equal(requests.length, 2);
  });

  test('resolves a duplicate Event id to its first published record', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'duplicate', type: 'dinner' },
        { id: 'duplicate', type: 'drink' },
      ),
    );

    assert.equal(catalog.lookup('duplicate')?.type, 'dinner');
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

  test('Spots Left filtering lists only Events with a positive known value', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'evt_open', booked: 2, capacity: 10 },
        { id: 'evt_full', booked: 10, capacity: 10 },
        { id: 'evt_unknown', booked: null, capacity: 10 },
      ),
    );

    const { indexes } = await catalog.query({ spotsLeftOnly: true });

    assert.deepEqual(Array.from(indexes, (index) => catalog.event(index).id), ['evt_open']);
  });
});

describe('Event Catalog repository: name search', () => {
  test('limits discovery to the selected City and keeps City-wide Event Type facet counts stable', async () => {
    const { catalog } = await readyCatalogAt(
      payload(
        { id: 'london-dinner', type: 'dinner', date: '2027-03-01T20:00:00.000Z' },
        { id: 'london-brunch', type: 'brunch', date: '2027-03-02T20:00:00.000Z' },
        { id: 'london-past', type: 'drink', date: '2027-02-20T20:00:00.000Z' },
        {
          id: 'paris-dinner',
          type: 'dinner',
          date: '2027-03-01T21:00:00.000Z',
          zone: { id: 28, name: 'Le Marais', city: { id: 12, name: 'Paris', country: { id: 8, name: 'France' } } },
        },
      ),
      Date.UTC(2027, 2, 1, 9),
    );

    const result = await catalog.query({
      city: { city: 'London', country: 'United Kingdom' },
      types: ['dinner'],
      search: 'dinner',
    });

    assert.deepEqual(Array.from(result.indexes, (index) => catalog.event(index).id), ['london-dinner']);
    assert.deepEqual(result.facets.types, [
      { value: 'brunch', count: 1 },
      { value: 'dinner', count: 1 },
    ]);
  });

  test('returns the rolling Upcoming Happening Soon rail and non-empty time groups for a selected City', async () => {
    const now = Date.UTC(2027, 2, 1, 9);
    const { catalog } = await readyCatalogAt(
      payload(
        { id: 'live', type: 'dinner', date: '2027-03-01T08:00:00.000Z' },
        { id: 'soon', type: 'dinner', date: '2027-03-04T08:59:59.999Z' },
        { id: 'at-boundary', type: 'dinner', date: '2027-03-04T09:00:00.000Z' },
        { id: 'next-week', type: 'dinner', date: '2027-03-08T20:00:00.000Z' },
        {
          id: 'paris-soon',
          type: 'dinner',
          date: '2027-03-02T20:00:00.000Z',
          zone: { id: 28, name: 'Le Marais', city: { id: 12, name: 'Paris', country: { id: 8, name: 'France' } } },
        },
      ),
      now,
    );

    const result = await catalog.query({ city: { city: 'London', country: 'United Kingdom' } });

    assert.deepEqual(Array.from(result.happeningSoon, (index) => catalog.event(index).id), ['soon']);
    assert.deepEqual(
      result.groups.map(({ title, indexes }) => ({ title, ids: Array.from(indexes, (index) => catalog.event(index).id) })),
      [
        { title: 'Today', ids: ['live'] },
        { title: 'This week', ids: ['soon', 'at-boundary'] },
        { title: 'Next week', ids: ['next-week'] },
      ],
    );
  });

  test('groups with the injected device time zone and locale week convention', async () => {
    const { catalog } = await readyCatalogAt(
      payload({ id: 'sunday-evening', date: '2027-03-07T22:30:00.000Z' }),
      Date.UTC(2027, 2, 1, 8),
      { timeZone: 'Europe/Berlin', locale: 'en-US' },
    );

    const result = await catalog.query({ city: { city: 'London', country: 'United Kingdom' } });

    assert.deepEqual(
      result.groups.map(({ title, indexes }) => ({ title, ids: Array.from(indexes, (index) => catalog.event(index).id) })),
      [{ title: 'Next week', ids: ['sunday-evening'] }],
    );
  });

  test('matches Event Type and Location names regardless of case, accents or small typos, ANDs words, and combines with filters', async () => {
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
    assert.deepEqual(
      Array.from((await catalog.query({ search: 'dinner', country: 'Brazil', zones: ['Brooklyn'] })).indexes, (index) => catalog.event(index).id),
      ['sao-paulo-dinner'],
    );
  });
});

describe('Event Catalog repository: filtering and sorting Events', () => {
  test('filters the Selection by Country, City, Zones, Event Types, Event Status, date and Spots Left', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'london-open', date: '2024-01-01T10:00:00.000Z', type: 'brunch', booked: 2, capacity: 10 },
        {
          id: 'london-full',
          date: '2024-01-01T11:00:00.000Z',
          type: 'dinner',
          booked: 10,
          capacity: 10,
          status: 'upcoming',
        },
        {
          id: 'paris-open',
          date: '2024-01-01T12:00:00.000Z',
          type: 'dinner',
          zone: { id: 28, name: 'Le Marais', city: { id: 12, name: 'Paris', country: { id: 8, name: 'France' } } },
          booked: 1,
          capacity: 5,
        },
      ),
    );

    const { indexes } = await catalog.query({
      country: 'United Kingdom',
      city: 'London',
      zones: ['Soho'],
      types: ['brunch'],
      statuses: ['upcoming'],
      dateWindow: 'today',
      spotsLeftOnly: true,
    });

    assert.deepEqual(Array.from(indexes, (index) => catalog.event(index).id), ['london-open']);
  });

  test('sorts by soonest, most Spots Left and popularity, using Start Time to break ties and unknown Booked last', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'first', date: '2027-03-01T10:00:00.000Z', booked: 5, capacity: 10 },
        { id: 'second', date: '2027-03-01T11:00:00.000Z', booked: 5, capacity: 10 },
        { id: 'many-spots', date: '2027-03-01T12:00:00.000Z', booked: 1, capacity: 10 },
        { id: 'unknown-booked', date: '2027-03-01T09:00:00.000Z', booked: null, capacity: 10 },
      ),
    );

    const ids = async (sort: 'soonest' | 'spots-left' | 'popular') =>
      Array.from((await catalog.query({ statuses: ['upcoming'], sort })).indexes, (index) => catalog.event(index).id);

    assert.deepEqual(await ids('soonest'), ['unknown-booked', 'first', 'second', 'many-spots']);
    assert.deepEqual(await ids('spots-left'), ['many-spots', 'first', 'second', 'unknown-booked']);
    assert.deepEqual(await ids('popular'), ['first', 'second', 'many-spots', 'unknown-booked']);
  });

  test('reports derived facet options and status counts for the current Selection, and a reset Selection restores defaults', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'london', type: 'brunch' },
        {
          id: 'paris',
          type: 'dinner',
          zone: { id: 28, name: 'Le Marais', city: { id: 12, name: 'Paris', country: { id: 8, name: 'France' } } },
        },
      ),
    );

    const selected = await catalog.query({ country: 'France', city: 'Paris', statuses: ['upcoming'] });
    assert.deepEqual(selected.facets.countries, [
      { value: 'France', count: 1 },
      { value: 'United Kingdom', count: 1 },
    ]);
    assert.deepEqual(selected.facets.cities, [{ value: 'Paris', count: 1 }]);
    assert.deepEqual(selected.facets.zones, [{ value: 'Le Marais', count: 1 }]);
    assert.deepEqual(selected.facets.types, [{ value: 'dinner', count: 1 }]);
    assert.equal(selected.summary.total, 1);
    assert.equal(selected.summary.upcoming, 1);

    const reset = await catalog.query();
    assert.deepEqual(Array.from(reset.indexes, (index) => catalog.event(index).id), ['london', 'paris']);
  });

  test('uses the fake clock for Today, This week and This month date windows', async () => {
    const { catalog } = await readyCatalogAt(
      payload(
        { id: 'today', date: '2027-03-01T20:00:00.000Z' },
        { id: 'this-week', date: '2027-03-07T20:00:00.000Z' },
        { id: 'this-month', date: '2027-03-31T20:00:00.000Z' },
        { id: 'next-month', date: '2027-04-01T20:00:00.000Z' },
      ),
      Date.UTC(2027, 2, 1, 8), // Monday
    );
    const ids = async (dateWindow: 'today' | 'this-week' | 'this-month' | 'any') =>
      Array.from((await catalog.query({ dateWindow })).indexes, (index) => catalog.event(index).id);

    assert.deepEqual(await ids('today'), ['today']);
    assert.deepEqual(await ids('this-week'), ['today', 'this-week']);
    assert.deepEqual(await ids('this-month'), ['today', 'this-week', 'this-month']);
    assert.deepEqual(await ids('any'), ['today', 'this-week', 'this-month', 'next-month']);
  });

  test('This week includes Sunday and ends at the following Monday', async () => {
    const { catalog } = await readyCatalogAt(
      payload(
        { id: 'sunday', date: '2027-03-07T20:00:00.000Z' },
        { id: 'next-monday', date: '2027-03-08T00:00:00.000Z' },
      ),
      Date.UTC(2027, 2, 7, 8), // Sunday
    );

    const { indexes } = await catalog.query({ dateWindow: 'this-week' });

    assert.deepEqual(Array.from(indexes, (index) => catalog.event(index).id), ['sunday']);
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
  return readyCatalogAt(body, BEFORE_THE_CATALOG);
}

async function readyCatalogAt(body: string, now: number, calendar?: DeviceCalendar) {
  const { client, requests } = scriptedHttp(ok(body));
  const { catalog, states } = catalogWith(client, now, calendar);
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
