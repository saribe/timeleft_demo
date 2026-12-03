import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createEventCatalog,
  createMemoryCacheStore,
  type CacheStore,
  type CatalogState,
  type Clock,
  type EventCatalog,
  type HttpClient,
  type HttpHeaders,
  type HttpResponse,
} from '../src/index.ts';
import {
  countingIngestion,
  ENDPOINT_URL,
  fakeClock,
  pinnedCatalogBody,
  recordingTelemetry,
  scriptedHttp,
} from './support/fakes.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const FIRST_LAUNCH = Date.UTC(2026, 11, 2, 15, 0);
const ETAG = '"5ee5bd67c6c6ad8960d12b5de22a5e30"';
const LAST_MODIFIED = 'Wed, 25 Nov 2026 17:49:41 GMT';
const FALLBACK_TTL = 10 * MINUTE;

/** The headers the CDN sends with the catalog: max-age 3600, a strong ETag and Last-Modified. */
function cdnHeaders(at: number, age = 0): HttpHeaders {
  return {
    'cache-control': 'public,max-age=3600',
    etag: ETAG,
    'last-modified': LAST_MODIFIED,
    date: new Date(at).toUTCString(),
    age: String(age),
    'content-type': 'application/json',
  };
}

function cdnOk(body: string, at: number, age = 0): HttpResponse {
  return { status: 200, headers: cdnHeaders(at, age), body };
}

/** The CDN's 304: no body and no Last-Modified. */
function notModified(at: number, age = 0): HttpResponse {
  return {
    status: 304,
    headers: { 'cache-control': 'public,max-age=3600', etag: ETAG, date: new Date(at).toUTCString(), age: String(age) },
    body: '',
  };
}

function launch(http: HttpClient, cacheStore: CacheStore, clock: Clock) {
  const ingestion = countingIngestion();
  const telemetry = recordingTelemetry();
  const catalog = createEventCatalog(
    { http, ingestion: ingestion.strategy, cacheStore, clock, telemetry },
    { endpointUrl: ENDPOINT_URL, fallbackTtlMs: FALLBACK_TTL },
  );
  const states: CatalogState[] = [];
  catalog.subscribe(() => states.push(catalog.getState()));
  return { catalog, states, ingestion, telemetry };
}

/** Resolves once the repository is ready or failed, with no revalidation in flight. */
function settled(catalog: EventCatalog) {
  return new Promise<CatalogState>((resolve) => {
    const unsubscribe = catalog.subscribe(() => {
      const state = catalog.getState();
      if (state.status === 'error' || (state.status === 'ready' && !state.revalidating)) {
        unsubscribe();
        resolve(state);
      }
    });
  });
}

async function started(catalog: EventCatalog) {
  const done = settled(catalog);
  catalog.start();
  return done;
}

async function refreshed(catalog: EventCatalog) {
  const done = settled(catalog);
  catalog.refresh();
  return done;
}

function ready(state: CatalogState) {
  assert.equal(state.status, 'ready');
  return state;
}

/** A first launch at FIRST_LAUNCH that fetched the pinned catalog with the CDN's headers into `cacheStore`. */
async function afterFirstLaunch(cacheStore: CacheStore, response = cdnOk(pinnedCatalogBody(), FIRST_LAUNCH)) {
  const clock = fakeClock(FIRST_LAUNCH);
  const { catalog } = launch(scriptedHttp(response).client, cacheStore, clock);
  ready(await started(catalog));
  catalog.stop();
  return clock;
}

describe('Event Catalog repository: cold start with no cache', () => {
  test('fetches unconditionally, then caches the raw body with its validators and the time it arrived', async () => {
    const cacheStore = createMemoryCacheStore();
    const http = scriptedHttp(cdnOk(pinnedCatalogBody(), FIRST_LAUNCH));
    const { catalog } = launch(http.client, cacheStore, fakeClock(FIRST_LAUNCH));

    const state = ready(await started(catalog));

    assert.deepEqual(http.requests[0]?.headers, {});
    assert.equal(state.lastUpdatedAt, FIRST_LAUNCH);
    const cached = await cacheStore.get(ENDPOINT_URL);
    assert.equal(cached?.body, pinnedCatalogBody());
    assert.equal(cached?.storedAt, FIRST_LAUNCH);
    assert.equal(cached?.headers.etag, ETAG);
    assert.equal(cached?.headers['last-modified'], LAST_MODIFIED);
    assert.equal(cached?.headers['cache-control'], 'public,max-age=3600');
  });
});

describe('Event Catalog repository: warm start from the cache', () => {
  test('within max-age, the cached Event Catalog is ready without any request', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(59 * MINUTE);

    const http = scriptedHttp();
    const { catalog, states } = launch(http.client, cacheStore, clock);
    const state = ready(await started(catalog));

    assert.deepEqual(
      states.map((s) => s.status),
      ['loading', 'ready'],
    );
    assert.equal(http.requests.length, 0);
    assert.equal(state.lastUpdatedAt, FIRST_LAUNCH);
    assert.ok(state.eventCount > 1000);
  });

  test('past max-age, it shows the cached Event Catalog while revalidating with its ETag and Last-Modified', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(HOUR);

    const http = scriptedHttp(notModified(clock.now()));
    const { catalog, states } = launch(http.client, cacheStore, clock);
    await started(catalog);

    assert.deepEqual(
      states.map((s) => (s.status === 'ready' ? `ready${s.revalidating ? ', revalidating' : ''}` : s.status)),
      ['loading', 'ready, revalidating', 'ready'],
    );
    assert.equal(states[1]?.status === 'ready' && states[1].eventCount > 1000, true);
    assert.deepEqual(http.requests[0]?.headers, { 'if-none-match': ETAG, 'if-modified-since': LAST_MODIFIED });
  });

  test('a 304 keeps the Event Catalog without re-ingesting it, and records the confirmation in the cache', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(2 * HOUR);
    const confirmedAt = clock.now();

    const { catalog, ingestion } = launch(scriptedHttp(notModified(confirmedAt)).client, cacheStore, clock);
    const state = ready(await started(catalog));

    assert.equal(ingestion.runs, 1, 'only the cached body was ingested');
    assert.equal(state.lastUpdatedAt, confirmedAt);
    const cached = await cacheStore.get(ENDPOINT_URL);
    assert.equal(cached?.body, pinnedCatalogBody());
    assert.equal(cached?.storedAt, confirmedAt);
    assert.equal(cached?.headers.date, new Date(confirmedAt).toUTCString());
    assert.equal(cached?.headers['last-modified'], LAST_MODIFIED, 'the 304 omits Last-Modified, so the stored one is kept');
  });

  test('after a 304 the Event Catalog is fresh again for max-age', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(2 * HOUR);
    const first = launch(scriptedHttp(notModified(clock.now())).client, cacheStore, clock);
    await started(first.catalog);
    first.catalog.stop();
    clock.advance(59 * MINUTE);

    const http = scriptedHttp();
    const { catalog } = launch(http.client, cacheStore, clock);
    ready(await started(catalog));

    assert.equal(http.requests.length, 0);
  });

  test('a 200 with a new body replaces the shown and cached Event Catalog', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(HOUR);
    const newBody = payload({ id: 'evt_new_1' }, { id: 'evt_new_2' });
    const newEtag = '"new-catalog"';

    const http = scriptedHttp({
      status: 200,
      headers: { ...cdnHeaders(clock.now()), etag: newEtag },
      body: newBody,
    });
    const { catalog, ingestion } = launch(http.client, cacheStore, clock);
    const state = ready(await started(catalog));

    assert.equal(state.eventCount, 2);
    assert.equal(ingestion.runs, 2);
    const { indexes } = await catalog.query({ city: { city: 'London', country: 'United Kingdom' } });
    assert.deepEqual(
      Array.from(indexes, (index) => catalog.event(index).id),
      ['evt_new_1', 'evt_new_2'],
    );
    const cached = await cacheStore.get(ENDPOINT_URL);
    assert.equal(cached?.body, newBody);
    assert.equal(cached?.headers.etag, newEtag);
  });

  test('a cached body that no longer ingests is ignored and the Event Catalog is fetched again', async () => {
    const cacheStore = createMemoryCacheStore();
    await cacheStore.put(ENDPOINT_URL, { body: '{"truncated', headers: cdnHeaders(FIRST_LAUNCH), storedAt: FIRST_LAUNCH });
    const http = scriptedHttp(cdnOk(pinnedCatalogBody(), FIRST_LAUNCH));
    const { catalog } = launch(http.client, cacheStore, fakeClock(FIRST_LAUNCH));

    const state = ready(await started(catalog));

    assert.ok(state.eventCount > 1000);
    assert.deepEqual(http.requests[0]?.headers, {});
  });
});

describe('Event Catalog repository: freshness deadline', () => {
  test('counts max-age from the Date header, not from when the response arrived', async () => {
    const cacheStore = createMemoryCacheStore();
    const servedAt = FIRST_LAUNCH - 10 * MINUTE;
    const clock = await afterFirstLaunch(cacheStore, cdnOk(pinnedCatalogBody(), servedAt));

    clock.advance(49 * MINUTE);
    const fresh = scriptedHttp();
    ready(await started(launch(fresh.client, cacheStore, clock).catalog));
    assert.equal(fresh.requests.length, 0, 'fresh 59 minutes after Date');

    clock.advance(MINUTE);
    const stale = scriptedHttp(notModified(clock.now()));
    ready(await started(launch(stale.client, cacheStore, clock).catalog));
    assert.equal(stale.requests.length, 1, 'stale 60 minutes after Date');
  });

  test('subtracts Age, so a response the CDN held longer than max-age is stale on arrival', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore, cdnOk(pinnedCatalogBody(), FIRST_LAUNCH, 10_893));
    clock.advance(1000);

    const http = scriptedHttp(notModified(clock.now()));
    ready(await started(launch(http.client, cacheStore, clock).catalog));

    assert.equal(http.requests.length, 1);
  });

  test('an Age within max-age shortens the freshness lifetime', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore, cdnOk(pinnedCatalogBody(), FIRST_LAUNCH, 1800));

    clock.advance(29 * MINUTE);
    const fresh = scriptedHttp();
    ready(await started(launch(fresh.client, cacheStore, clock).catalog));
    assert.equal(fresh.requests.length, 0);

    clock.advance(MINUTE);
    const stale = scriptedHttp(notModified(clock.now()));
    ready(await started(launch(stale.client, cacheStore, clock).catalog));
    assert.equal(stale.requests.length, 1);
  });

  test('with no caching headers, the fallback TTL applies and revalidation is unconditional', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore, { status: 200, headers: {}, body: pinnedCatalogBody() });

    clock.advance(FALLBACK_TTL - 1);
    const fresh = scriptedHttp();
    ready(await started(launch(fresh.client, cacheStore, clock).catalog));
    assert.equal(fresh.requests.length, 0);

    clock.advance(1);
    const stale = scriptedHttp({ status: 200, headers: {}, body: pinnedCatalogBody() });
    ready(await started(launch(stale.client, cacheStore, clock).catalog));
    assert.deepEqual(
      stale.requests.map((request) => request.headers),
      [{}],
    );
  });
});

describe('Event Catalog repository: offline', () => {
  test('starting offline with a stale cache shows the cached Event Catalog, marked offline with its last update', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(3 * HOUR);

    const { catalog } = launch(scriptedHttp(new TypeError('Network request failed')).client, cacheStore, clock);
    const state = ready(await started(catalog));

    assert.equal(state.offline, true);
    assert.equal(state.lastUpdatedAt, FIRST_LAUNCH);
    assert.ok(state.eventCount > 1000);
  });

  test('a later successful revalidation clears the offline mark', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(3 * HOUR);
    const http = scriptedHttp(new TypeError('Network request failed'), notModified(clock.now() + MINUTE));
    const { catalog } = launch(http.client, cacheStore, clock);
    await started(catalog);

    clock.advance(MINUTE);
    const state = ready(await refreshed(catalog));

    assert.equal(state.offline, false);
    assert.equal(state.lastUpdatedAt, clock.now());
  });

  test('a server error while revalidating keeps the shown Event Catalog', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = await afterFirstLaunch(cacheStore);
    clock.advance(3 * HOUR);

    const http = scriptedHttp({ status: 503, headers: {}, body: 'Service Unavailable' });
    const state = ready(await started(launch(http.client, cacheStore, clock).catalog));

    assert.equal(state.offline, false);
    assert.ok(state.eventCount > 1000);
  });
});

describe('Event Catalog repository: pull to refresh', () => {
  test('revalidates immediately even while fresh, still conditionally, and a 304 re-ingests nothing', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = fakeClock(FIRST_LAUNCH);
    const http = scriptedHttp(cdnOk(pinnedCatalogBody(), FIRST_LAUNCH), notModified(FIRST_LAUNCH + MINUTE));
    const { catalog, states, ingestion } = launch(http.client, cacheStore, clock);
    await started(catalog);
    clock.advance(MINUTE);
    states.length = 0;

    const state = ready(await refreshed(catalog));

    assert.deepEqual(http.requests[1]?.headers, { 'if-none-match': ETAG, 'if-modified-since': LAST_MODIFIED });
    assert.equal(ingestion.runs, 1);
    assert.deepEqual(
      states.map((s) => s.status === 'ready' && s.revalidating),
      [true, false],
    );
    assert.equal(state.lastUpdatedAt, FIRST_LAUNCH + MINUTE);
  });

  test('the catalog version stays the same after a 304 and changes when a new body arrives', async () => {
    const clock = fakeClock(FIRST_LAUNCH);
    const http = scriptedHttp(
      cdnOk(pinnedCatalogBody(), FIRST_LAUNCH),
      notModified(FIRST_LAUNCH),
      cdnOk(payload({ id: 'evt_new' }), FIRST_LAUNCH),
    );
    const { catalog } = launch(http.client, createMemoryCacheStore(), clock);
    const first = ready(await started(catalog)).catalogVersion;

    const afterNotModified = ready(await refreshed(catalog)).catalogVersion;
    const afterNewBody = ready(await refreshed(catalog)).catalogVersion;

    assert.equal(afterNotModified, first);
    assert.notEqual(afterNewBody, first);
  });

  test('a 304 reports no Data Quality Issues again, and a new body reports its own', async () => {
    const clock = fakeClock(FIRST_LAUNCH);
    const http = scriptedHttp(
      cdnOk(pinnedCatalogBody(), FIRST_LAUNCH),
      notModified(FIRST_LAUNCH),
      cdnOk(payload({ id: 'evt_a' }, { id: 'evt_a' }), FIRST_LAUNCH),
    );
    const { catalog, telemetry } = launch(http.client, createMemoryCacheStore(), clock);
    await started(catalog);
    const reportedOnLaunch = telemetry.logs.length;

    await refreshed(catalog);
    assert.equal(telemetry.logs.length, reportedOnLaunch);

    await refreshed(catalog);
    assert.equal(telemetry.logs.length, reportedOnLaunch + 1);
  });

  test('a refresh while one is in flight sends no second request', async () => {
    const cacheStore = createMemoryCacheStore();
    const clock = fakeClock(FIRST_LAUNCH);
    const http = scriptedHttp(cdnOk(pinnedCatalogBody(), FIRST_LAUNCH), notModified(FIRST_LAUNCH));
    const { catalog } = launch(http.client, cacheStore, clock);
    await started(catalog);

    const done = refreshed(catalog);
    catalog.refresh();
    await done;

    assert.equal(http.requests.length, 2);
  });
});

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
