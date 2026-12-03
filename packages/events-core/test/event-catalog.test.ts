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
  type Selection,
} from '../src/index.ts';
import { emptyCache, ENDPOINT_URL, fakeClock, heldHttp, ok, pinnedCatalogBody, scriptedHttp } from './support/fakes.ts';

/** Before the catalog's first Start Time, so every Event that isn't Cancelled is Upcoming. */
const BEFORE_THE_CATALOG = Date.UTC(2024, 0, 1);
const LONDON = { city: 'London', country: 'United Kingdom' };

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

    const pending = catalog.query({ city: LONDON });
    assert.ok(pending instanceof Promise);
    const { indexes } = await pending;

    assert.ok(indexes instanceof Int32Array);
    assert.ok(indexes.length > 0);
    const startTimes = Array.from(indexes, (index) => catalog.event(index).startTime);
    assert.deepEqual(
      startTimes,
      [...startTimes].sort((a, b) => a - b),
    );
  });

  test('normal discovery requires a non-empty Country-qualified City Selection', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody());

    for (const selection of [undefined, {}, { city: 'London' }, { city: { city: 'London' } }, { city: { city: ' ', country: 'UK' } }, { city: { city: 'London', country: '' } }]) {
      await assert.rejects(Reflect.apply(catalog.query, catalog, [selection]), /city selection/i);
    }
    const requiredCity: Record<never, never> extends Selection ? false : true = true;
    const allowedKeys: Record<keyof Selection, true> = { city: true, types: true, search: true };
    assert.equal(requiredCity, true);
    assert.deepEqual(Object.keys(allowedKeys).sort(), ['city', 'search', 'types']);
  });

  test('normal discovery ignores obsolete filters and lists only Upcoming and Live Events in the selected City', async () => {
    const { catalog } = await readyCatalogAt(payload(
      { id: 'upcoming', date: '2027-03-01T20:00:00.000Z' },
      { id: 'live', date: '2027-03-01T08:00:00.000Z' },
      { id: 'past', date: '2027-02-20T08:00:00.000Z' },
      { id: 'cancelled', status: 'cancelled' },
    ), Date.UTC(2027, 2, 1, 9));

    const legacySelection = {
      city: { city: 'London', country: 'United Kingdom' },
      statuses: ['past', 'cancelled'],
      zones: ['elsewhere'],
    };
    const result = await catalog.query(legacySelection);
    assert.deepEqual(Array.from(result.indexes, (index) => catalog.event(index).id), ['live', 'upcoming']);
  });

  test('an Event view shows its Event Type, Start Time, Location and availability', async () => {
    const { catalog } = await readyCatalog(pinnedCatalogBody());
    const { indexes } = await catalog.query({ city: LONDON });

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

  test('shows Country flags for Germany and every Country in the pinned catalog', async () => {
    const { catalog } = await readyCatalog(payload({
      id: 'berlin', zone: { id: 1, name: 'Mitte', city: { name: 'Berlin', country: { name: 'Germany' } } },
    }));
    assert.equal(catalog.cities()[0]?.flag, '🇩🇪');

    const fixture = await readyCatalog(pinnedCatalogBody());
    assert.ok(fixture.catalog.cities().every(({ flag }) => flag !== '🏳️'));
  });

  test('shows Country flags beyond the pinned catalog', async () => {
    const { catalog } = await readyCatalog(payload(
      { id: 'tokyo', zone: { id: 1, name: 'Shibuya', city: { name: 'Tokyo', country: { name: 'Japan' } } } },
      { id: 'rome', zone: { id: 2, name: 'Centro', city: { name: 'Rome', country: { name: 'Italy' } } } },
      { id: 'nairobi', zone: { id: 3, name: 'Westlands', city: { name: 'Nairobi', country: { name: 'Kenya' } } } },
    ));

    assert.deepEqual(catalog.cities().map(({ selection, flag }) => [selection.country, flag]), [
      ['Kenya', '🇰🇪'],
      ['Italy', '🇮🇹'],
      ['Japan', '🇯🇵'],
    ]);
  });

  test('uses the fallback for ambiguous or unknown Country names', async () => {
    const { catalog } = await readyCatalog(payload(
      { id: 'congo', zone: { id: 1, name: 'Centre', city: { name: 'Brazzaville', country: { name: 'Congo' } } } },
      { id: 'unknown', zone: { id: 2, name: 'Centre', city: { name: 'Somewhere', country: { name: 'Unknown Country' } } } },
    ));

    assert.deepEqual(catalog.cities().map(({ flag }) => flag), ['🏳️', '🏳️']);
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
    const { indexes } = await catalog.query({ city: LONDON });

    assert.deepEqual(pick(viewById(catalog, indexes, 'evt_full'), 'spotsLeft', 'full'), { spotsLeft: 0, full: true });
    assert.deepEqual(pick(viewById(catalog, indexes, 'evt_open'), 'spotsLeft', 'full'), { spotsLeft: 1, full: false });
  });

  test('an Event whose Booked count is unknown has unknown Spots Left and is not Full', async () => {
    const { catalog } = await readyCatalog(payload({ id: 'evt_unknown', booked: null, capacity: 12 }));
    const { indexes } = await catalog.query({ city: LONDON });

    assert.deepEqual(pick(viewById(catalog, indexes, 'evt_unknown'), 'booked', 'spotsLeft', 'full'), {
      booked: null,
      spotsLeft: null,
      full: false,
    });
  });

});

describe('Event Catalog repository: name search', () => {
  test('finds a Zone as the search narrows from one character to its full name', async () => {
    const { catalog } = await readyCatalog(payload({ id: 'soho' }));
    const city = { city: 'London', country: 'United Kingdom' };

    for (const search of ['s', 'soho']) {
      const { indexes } = await catalog.query({ city, search });
      assert.deepEqual(Array.from(indexes, (index) => catalog.event(index).id), ['soho']);
    }
  });

  test('finds typo-tolerant matches that appear as the search grows', async () => {
    const { catalog } = await readyCatalog(payload({
      id: 'coho', zone: { id: 27, name: 'Coho', city: { name: 'London', country: { name: 'United Kingdom' } } },
    }));
    const city = { city: 'London', country: 'United Kingdom' };
    assert.equal((await catalog.query({ city, search: 's' })).indexes.length, 0);
    const { indexes } = await catalog.query({ city, search: 'soho' });
    assert.deepEqual(Array.from(indexes, (index) => catalog.event(index).id), ['coho']);
  });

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

  test('groups by locale week boundaries without Intl.Locale', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(Intl, 'Locale');
    assert.ok(descriptor);
    Object.defineProperty(Intl, 'Locale', { ...descriptor, value: undefined });
    try {
      for (const [locale, expected] of [
        ['en-US', [{ title: 'Next week', ids: ['sunday', 'monday'] }]],
        ['en-GB', [{ title: 'This week', ids: ['sunday'] }, { title: 'Next week', ids: ['monday'] }]],
        ['en', [{ title: 'Next week', ids: ['sunday', 'monday'] }]],
        ['en-US-u-fw-mon', [{ title: 'This week', ids: ['sunday'] }, { title: 'Next week', ids: ['monday'] }]],
        ['en-US-u-rg-gbzzzz', [{ title: 'This week', ids: ['sunday'] }, { title: 'Next week', ids: ['monday'] }]],
      ] as const) {
        const { catalog } = await readyCatalogAt(
          payload(
            { id: 'sunday', date: '2027-03-07T12:00:00.000Z' },
            { id: 'monday', date: '2027-03-08T12:00:00.000Z' },
          ),
          Date.UTC(2027, 2, 1, 8),
          { timeZone: 'UTC', locale },
        );
        const result = await catalog.query({ city: { city: 'London', country: 'United Kingdom' } });
        assert.deepEqual(
          result.groups.map(({ title, indexes }) => ({ title, ids: Array.from(indexes, (index) => catalog.event(index).id) })),
          expected,
        );
      }
    } finally {
      Object.defineProperty(Intl, 'Locale', descriptor);
    }
  });

  test('matches Event Type and Zone names regardless of case, accents or small typos and ANDs words within the City', async () => {
    const { catalog } = await readyCatalog(
      payload(
        {
          id: 'paris-dinner',
          type: 'Dinner',
          zone: { id: 1, name: 'Montmártre', city: { name: 'Paris', country: { name: 'France' } } },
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

    const paris = { city: 'Paris', country: 'France' };
    const saoPaulo = { city: 'São Paulo', country: 'Brazil' };
    await assertSearches(catalog, paris, 'PARIS', []);
    await assertSearches(catalog, paris, 'DINR montmartre', ['paris-dinner']);
    await assertSearches(catalog, saoPaulo, 'brooklin dinner', ['sao-paulo-dinner']);
    await assertSearches(catalog, saoPaulo, 'dinr', ['sao-paulo-dinner']);
  });
});

describe('Event Catalog repository: City and Event Type selection', () => {
  test('matches multiple Event Types with OR semantics without crossing Country-qualified City boundaries', async () => {
    const { catalog } = await readyCatalog(
      payload(
        { id: 'canada-dinner', type: 'dinner', date: '2024-01-01T10:00:00.000Z', zone: { id: 1, name: 'Centre', city: { name: 'Springfield', country: { name: 'Canada' } } } },
        { id: 'canada-drink', type: 'drink', date: '2024-01-01T11:00:00.000Z', zone: { id: 2, name: 'Centre', city: { name: 'Springfield', country: { name: 'Canada' } } } },
        { id: 'canada-run', type: 'run', date: '2024-01-01T12:00:00.000Z', zone: { id: 3, name: 'Centre', city: { name: 'Springfield', country: { name: 'Canada' } } } },
        { id: 'us-dinner', type: 'dinner', date: '2024-01-01T13:00:00.000Z', zone: { id: 4, name: 'Centre', city: { name: 'Springfield', country: { name: 'United States' } } } },
      ),
    );
    const city = { city: 'Springfield', country: 'Canada' };
    const result = await catalog.query({ city, types: ['dinner', 'drink'] });
    assert.deepEqual(Array.from(result.indexes, (index) => catalog.event(index).id), ['canada-dinner', 'canada-drink']);
    assert.deepEqual(Array.from(result.happeningSoon, (index) => catalog.event(index).id), ['canada-dinner', 'canada-drink']);
    assert.deepEqual(result.groups.flatMap(({ indexes }) => Array.from(indexes, (index) => catalog.event(index).id)), ['canada-dinner', 'canada-drink']);
    assert.equal(catalog.lookup('us-dinner')?.country, 'United States');
    await assertSearches(catalog, city, 'dinner', ['canada-dinner']);
    await assertSearches(catalog, { city: 'Springfield', country: 'United States' }, 'dinner', ['us-dinner']);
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
    assert.equal((await catalog.query({ city: LONDON })).indexes.length, 0);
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
    assert.ok((await catalog.query({ city: LONDON })).indexes.length > 0);
  });

  test('a stopped repository ignores a response that arrives later', async () => {
    const { client, release } = heldHttp();
    const { catalog, states } = catalogWith(client);
    catalog.start();
    catalog.stop();

    release(ok(pinnedCatalogBody()));
    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.deepEqual(states, ['loading']);
    assert.equal((await catalog.query({ city: LONDON })).indexes.length, 0);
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

async function assertSearches(catalog: EventCatalog, city: typeof LONDON, search: string, expectedIds: readonly string[]) {
  const { indexes } = await catalog.query({ city, search });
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
