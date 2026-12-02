import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { createMemoryCacheStore } from '../src/index.ts';
import { createFsCacheStore } from '../src/adapters/node/index.ts';
import { cacheStoreContract } from './support/cache-store-contract.ts';

const KEY = 'https://cdn.example.test/mobile-events.json';
const entry = { body: '[]', headers: { etag: '"a"' }, storedAt: 1 };

cacheStoreContract('in memory', async () => {
  const store = createMemoryCacheStore();
  return { open: () => store };
});

const directories: string[] = [];
after(() => Promise.all(directories.map((directory) => rm(directory, { recursive: true, force: true }))));

async function tempDirectory() {
  const directory = await mkdtemp(join(tmpdir(), 'events-cache-'));
  directories.push(directory);
  return directory;
}

cacheStoreContract('fs', async () => {
  const directory = join(await tempDirectory(), 'not-yet-created');
  return { open: () => createFsCacheStore(directory) };
});

describe('fs cache store', () => {
  test('an entry whose sidecar is missing or unreadable counts as not stored', async () => {
    const directory = await tempDirectory();
    const store = createFsCacheStore(directory);
    await store.put(KEY, entry);
    const sidecar = (await readdir(directory)).find((name) => name.endsWith('.meta.json'));
    assert.ok(sidecar);

    await writeFile(join(directory, sidecar), '{"headers":');
    assert.equal(await store.get(KEY), undefined);

    await rm(join(directory, sidecar));
    assert.equal(await store.get(KEY), undefined);
  });

  test('leaves no temporary files behind', async () => {
    const directory = await tempDirectory();
    await createFsCacheStore(directory).put(KEY, entry);

    assert.deepEqual((await readdir(directory)).filter((name) => name.endsWith('.tmp')), []);
  });
});
