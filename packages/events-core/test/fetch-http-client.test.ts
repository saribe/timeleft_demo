import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { createFetchHttpClient } from '../src/adapters/fetch/index.ts';

describe('fetch HTTP client adapter', () => {
  test('sends a GET with the request headers and returns status, lowercase headers and body text', async () => {
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    const client = createFetchHttpClient(async (url, init) => {
      calls.push({ url: String(url), init });
      return new Response('[]', { status: 200, headers: { ETag: '"abc"', 'Cache-Control': 'max-age=60' } });
    });

    const response = await client.request({ url: 'https://cdn.example.test/e.json', headers: { 'if-none-match': '"abc"' } });

    assert.deepEqual(calls, [
      { url: 'https://cdn.example.test/e.json', init: { method: 'GET', headers: { 'if-none-match': '"abc"' } } },
    ]);
    assert.equal(response.status, 200);
    assert.equal(response.body, '[]');
    assert.equal(response.headers.etag, '"abc"');
    assert.equal(response.headers['cache-control'], 'max-age=60');
  });

  test('resolves with any HTTP status rather than rejecting', async () => {
    const client = createFetchHttpClient(async () => new Response('down', { status: 503 }));

    const response = await client.request({ url: 'https://cdn.example.test/e.json', headers: {} });

    assert.equal(response.status, 503);
  });

  test('passes a 304 through with an empty body', async () => {
    const client = createFetchHttpClient(async () => new Response(null, { status: 304, headers: { ETag: '"abc"' } }));

    const response = await client.request({ url: 'https://cdn.example.test/e.json', headers: { 'if-none-match': '"abc"' } });

    assert.deepEqual(response, { status: 304, headers: { etag: '"abc"' }, body: '' });
  });

  test('bypassing the platform HTTP cache asks for revalidation without changing the URL', async () => {
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    const client = createFetchHttpClient(
      async (url, init) => {
        calls.push({ url: String(url), init });
        return new Response(null, { status: 304 });
      },
      { bypassPlatformCache: true },
    );

    await client.request({ url: 'https://cdn.example.test/e.json', headers: { 'if-none-match': '"abc"' } });

    assert.deepEqual(calls, [
      {
        url: 'https://cdn.example.test/e.json',
        init: { method: 'GET', headers: { 'if-none-match': '"abc"', 'cache-control': 'no-cache' } },
      },
    ]);
  });

  test('rejects when no response arrives', async () => {
    const client = createFetchHttpClient(async () => {
      throw new TypeError('fetch failed');
    });

    await assert.rejects(client.request({ url: 'https://cdn.example.test/e.json', headers: {} }), TypeError);
  });
});
