import { createFetchHttpClient } from '../../src/adapters/fetch/index.ts';
import { createBrowserCacheStore } from '../../src/adapters/web/cache.ts';
import { createWebWorkerIngestion } from '../../src/adapters/web/ingestion.ts';
import type { IngestionWebWorker } from '../../src/adapters/web/ingestion.ts';
import { inlineIngestion } from '../../src/ingestion/inline.ts';

type BrowserContractApi = {
  run(): Promise<void>;
};

declare global {
  interface Window {
    browserContractApi: BrowserContractApi;
  }
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function sameDataset(left: Awaited<ReturnType<typeof inlineIngestion.run>>, right: Awaited<ReturnType<typeof inlineIngestion.run>>) {
  return JSON.stringify({
    ...left,
    id: [...left.id],
    startTime: [...left.startTime],
    endTime: [...left.endTime],
    capacity: [...left.capacity],
    booked: [...left.booked],
    typeName: [...left.typeName],
    zoneName: [...left.zoneName],
    cityName: [...left.cityName],
    countryName: [...left.countryName],
    cancelled: [...left.cancelled],
  }) ===
    JSON.stringify({
      ...right,
      id: [...right.id],
      startTime: [...right.startTime],
      endTime: [...right.endTime],
      capacity: [...right.capacity],
      booked: [...right.booked],
      typeName: [...right.typeName],
      zoneName: [...right.zoneName],
      cityName: [...right.cityName],
      countryName: [...right.countryName],
      cancelled: [...right.cancelled],
    });
}

async function fetchContract() {
  let init: RequestInit | undefined;
  const client = createFetchHttpClient(
    async (_url, requestInit) => {
      init = requestInit;
      return new Response('[]', { status: 200, headers: { ETag: '"browser"' } });
    },
    { bypassPlatformCache: true },
  );

  const response = await client.request({ url: '/catalog.json', headers: { 'if-none-match': '"old"' } });

  check(init?.method === 'GET', 'browser fetch adapter must request with GET');
  check(init?.headers instanceof Object, 'browser fetch adapter must pass request headers');
  check((init.headers as Record<string, string>)['cache-control'] === 'no-cache', 'browser fetch adapter must revalidate with no-cache');
  check(response.headers.etag === '"browser"', 'browser fetch adapter must expose lowercase response headers');
}

async function cacheStoreContract() {
  const cacheName = `timeleft-contract-${crypto.randomUUID()}`;
  const store = createBrowserCacheStore(caches, (body) => new Response(body), cacheName);
  const key = '/catalog.json';
  const first = { body: '[{"city":"São Paulo"}]', headers: { etag: '"one"' }, storedAt: 1 };
  const second = { body: '[]', headers: { date: 'Wed, 02 Dec 2026 16:00:00 GMT' }, storedAt: 2 };

  check((await store.get(key)) === undefined, 'browser cache store must be empty for a new key');
  await store.put(key, first);
  check(JSON.stringify(await store.get(key)) === JSON.stringify(first), 'browser cache store must preserve body and metadata');
  await store.put(key, second);
  check(JSON.stringify(await store.get(key)) === JSON.stringify(second), 'browser cache store must replace an entry');
  const returned = await store.get(key);
  if (returned === undefined) throw new Error('browser cache store lost the stored response');
  (returned.headers as Record<string, string>).etag = '"tampered"';
  check((await store.get(key))?.headers.etag === undefined, 'browser cache store must not retain caller mutations');
  await caches.delete(cacheName);
}

async function workerIngestionContract() {
  const worker = createWebWorkerIngestion(
    () => new Worker(new URL('../../src/adapters/web/worker.ts', import.meta.url), { type: 'module' }) as unknown as IngestionWebWorker,
  );
  const body = JSON.stringify([
    {
      id: 'evt_known',
      type: ' Dinner ',
      date: '2027-03-01T18:00:00Z',
      zone: { id: 1, name: 'Soho', city: { name: 'London', country: { name: 'United Kingdom' } } },
      capacity: 10,
    },
    { id: 'evt_repaired', date: '2027-03-01T19:00:00Z', zone: { id: 1 }, capacity: 0 },
    { id: 'evt_dropped', type: 'dinner', zone: { id: 1 }, capacity: 10 },
  ]);

  check(sameDataset(await worker.run(body), await inlineIngestion.run(body)), 'Web Worker ingestion must match inline ingestion');
}

window.browserContractApi = {
  async run() {
    await fetchContract();
    await cacheStoreContract();
    await workerIngestionContract();
  },
};
