import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import type { CachedResponse, CacheStore } from '../../src/index.ts';
import { pinnedCatalogBody } from './fakes.ts';

/** Opens a store; a second `open()` on the same location must see what the first one stored. */
export type CacheStoreLocation = { open(): CacheStore };

const KEY = 'https://cdn.example.test/mobile-events.json';

const catalogResponse: CachedResponse = {
  body: pinnedCatalogBody(),
  headers: {
    'cache-control': 'public,max-age=3600',
    etag: '"5ee5bd67c6c6ad8960d12b5de22a5e30"',
    'last-modified': 'Wed, 25 Nov 2026 17:49:41 GMT',
    date: 'Wed, 02 Dec 2026 15:00:00 GMT',
    age: '176',
  },
  storedAt: Date.UTC(2026, 11, 2, 15, 0),
};

/** The behaviour every cache store adapter shares (ADR-0012), run against each adapter Node can execute. */
export function cacheStoreContract(name: string, newLocation: () => Promise<CacheStoreLocation>) {
  describe(`cache store contract: ${name}`, () => {
    test('holds nothing under a key that was never stored', async () => {
      const store = (await newLocation()).open();

      assert.equal(await store.get(KEY), undefined);
    });

    test('gives back the raw body, headers and storage time exactly as stored', async () => {
      const store = (await newLocation()).open();

      await store.put(KEY, catalogResponse);

      assert.deepEqual(await store.get(KEY), catalogResponse);
    });

    test('keeps non-ASCII text intact', async () => {
      const store = (await newLocation()).open();
      const response = { ...catalogResponse, body: '[{"city":"São Paulo","zone":"Malasaña","x":"Zürich 🍷"}]' };

      await store.put(KEY, response);

      assert.equal((await store.get(KEY))?.body, response.body);
    });

    test('a later put replaces the whole entry', async () => {
      const store = (await newLocation()).open();
      const confirmed = { body: '[]', headers: { date: 'Wed, 02 Dec 2026 16:00:00 GMT' }, storedAt: catalogResponse.storedAt + 3_600_000 };

      await store.put(KEY, catalogResponse);
      await store.put(KEY, confirmed);

      assert.deepEqual(await store.get(KEY), confirmed);
    });

    test('entries under different keys are independent', async () => {
      const store = (await newLocation()).open();
      const other = { ...catalogResponse, body: '[]' };

      await store.put(KEY, catalogResponse);
      await store.put(`${KEY}?city=paris`, other);

      assert.deepEqual(await store.get(KEY), catalogResponse);
      assert.deepEqual(await store.get(`${KEY}?city=paris`), other);
    });

    test('a store opened again at the same location still holds the entry', async () => {
      const location = await newLocation();
      await location.open().put(KEY, catalogResponse);

      assert.deepEqual(await location.open().get(KEY), catalogResponse);
    });

    test('changing a returned entry does not change what is stored', async () => {
      const store = (await newLocation()).open();
      await store.put(KEY, catalogResponse);

      const entry = await store.get(KEY);
      (entry?.headers as Record<string, string>).etag = '"tampered"';

      assert.equal((await store.get(KEY))?.headers.etag, catalogResponse.headers.etag);
    });
  });
}
