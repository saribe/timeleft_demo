import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createEventCatalog,
  createManualLifecycle,
  createMemoryCacheStore,
  inlineIngestion,
  type CatalogState,
  type Clock,
  type IdleScheduler,
} from '../src/index.ts';
import { ENDPOINT_URL, scriptedHttp } from './support/fakes.ts';

const START = Date.UTC(2026, 11, 2, 15);
const MINIMUM_RETRY_DELAY = 30_000;

function body() {
  return JSON.stringify([
    {
      id: 'evt_1',
      type: 'dinner',
      date: '2027-03-01T18:00:00Z',
      zone: { id: 27, name: 'Soho', city: { id: 11, name: 'London', country: { id: 7, name: 'United Kingdom' } } },
      booked: 0,
      capacity: 10,
      status: 'upcoming',
    },
  ]);
}

function headers(at: number, age = 0) {
  return { 'cache-control': 'public,max-age=60', date: new Date(at).toUTCString(), age: String(age), etag: '"catalog"' };
}

function fakeScheduler(clock: { now(): number; advance(ms: number): void }) {
  let next = 0;
  const idle = new Map<number, () => void>();
  const timers = new Map<number, { due: number; callback: () => void }>();
  const scheduler: IdleScheduler = {
    runAtIdle(callback) {
      const id = next++;
      idle.set(id, callback);
      return () => idle.delete(id);
    },
    setTimeout(callback, delayMs) {
      const id = next++;
      timers.set(id, { due: clock.now() + delayMs, callback });
      return () => timers.delete(id);
    },
  };
  return {
    scheduler,
    runIdle() {
      const callbacks = [...idle.values()];
      idle.clear();
      for (const callback of callbacks) callback();
    },
    advance(ms: number) {
      clock.advance(ms);
      const due = [...timers.entries()].filter(([, timer]) => timer.due <= clock.now());
      for (const [id, timer] of due) {
        timers.delete(id);
        timer.callback();
      }
    },
    timerCount: () => timers.size,
  };
}

function fakeClock(start: number) {
  let now = start;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

function settled(catalog: { subscribe(listener: () => void): () => void; getState(): CatalogState }) {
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

function foregroundCatalog(responses: Parameters<typeof scriptedHttp>, clock: Clock & { advance(ms: number): void }) {
  const http = scriptedHttp(...responses);
  const lifecycle = createManualLifecycle();
  const timers = fakeScheduler(clock);
  const catalog = createEventCatalog(
    {
      http: http.client,
      ingestion: inlineIngestion,
      cacheStore: createMemoryCacheStore(),
      clock,
      lifecycle,
      idleScheduler: timers.scheduler,
    },
    { endpointUrl: ENDPOINT_URL, minimumSyncDelayMs: MINIMUM_RETRY_DELAY },
  );
  return { catalog, http, lifecycle, timers };
}

describe('Event Catalog repository: foreground sync scheduler', () => {
  test('defers automatic cold start and reconnect revalidations until idle', async () => {
    const clock = fakeClock(START);
    const { catalog, http, lifecycle, timers } = foregroundCatalog(
      [
        { status: 200, headers: headers(START), body: body() },
        { status: 304, headers: headers(START + 1), body: '' },
      ],
      clock,
    );
    const ready = settled(catalog);
    catalog.start();

    assert.equal(http.requests.length, 0, 'cold start waits for idle');
    timers.runIdle();
    await ready;
    lifecycle.reconnect();
    assert.equal(http.requests.length, 1, 'reconnect also waits for idle');
    timers.runIdle();
    await Promise.resolve();

    assert.equal(http.requests.length, 2);
  });

  test('revalidates at the freshness deadline, but never fires a timer in the background', async () => {
    const clock = fakeClock(START);
    const { catalog, http, lifecycle, timers } = foregroundCatalog(
      [
        { status: 200, headers: headers(START), body: body() },
        { status: 304, headers: headers(START + 60_000), body: '' },
      ],
      clock,
    );
    const ready = settled(catalog);
    catalog.start();
    timers.runIdle();
    await ready;

    lifecycle.background();
    assert.equal(timers.timerCount(), 0);
    timers.advance(60_000);
    assert.equal(http.requests.length, 1);

    lifecycle.active();
    timers.runIdle();
    await Promise.resolve();
    assert.equal(http.requests.length, 2, 'resume rechecks the elapsed deadline once');
  });

  test('coalesces simultaneous foreground signals and keeps stale-on-arrival retries bounded', async () => {
    const clock = fakeClock(START);
    const { catalog, http, lifecycle, timers } = foregroundCatalog(
      [
        { status: 200, headers: headers(START, 120), body: body() },
        { status: 304, headers: headers(START + MINIMUM_RETRY_DELAY, 120), body: '' },
      ],
      clock,
    );
    const ready = settled(catalog);
    catalog.start();
    timers.runIdle();
    await ready;

    lifecycle.reconnect();
    lifecycle.active();
    timers.runIdle();
    assert.equal(http.requests.length, 2, 'multiple signals share one revalidation');
    timers.advance(MINIMUM_RETRY_DELAY - 1);
    assert.equal(http.requests.length, 2, 'a stale response cannot create a tight loop');
  });

  test('pull to refresh skips idle deferral', async () => {
    const clock = fakeClock(START);
    const { catalog, http, timers } = foregroundCatalog(
      [
        { status: 200, headers: headers(START), body: body() },
        { status: 304, headers: headers(START), body: '' },
      ],
      clock,
    );
    const ready = settled(catalog);
    catalog.start();
    timers.runIdle();
    await ready;

    catalog.refresh();
    await Promise.resolve();
    assert.equal(http.requests.length, 2);
  });
});
