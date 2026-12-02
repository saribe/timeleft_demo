import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import {
  inlineIngestion,
  type HttpClient,
  type HttpRequest,
  type HttpResponse,
  type IngestionStrategy,
} from '../../src/index.ts';

export const ENDPOINT_URL = 'https://cdn.example.test/mobile-events.json';

const PINNED_CATALOG_MD5 = '5ee5bd67c6c6ad8960d12b5de22a5e30';

/** The real 1200-record payload, pinned on 2026-11-25 (its md5 is the server's ETag). */
export function pinnedCatalogBody(): string {
  const body = readFileSync(new URL('../fixtures/mobile-events-2026-11-25.json', import.meta.url), 'utf8');
  const md5 = createHash('md5').update(body).digest('hex');
  if (md5 !== PINNED_CATALOG_MD5) throw new Error(`Pinned catalog fixture drifted: md5 ${md5}`);
  return body;
}

export function ok(body: string): HttpResponse {
  return { status: 200, headers: { 'content-type': 'application/json' }, body };
}

type ScriptedStep = HttpResponse | Error;

/** An HTTP client that answers each request with the next scripted response, or throws the scripted error. */
export function scriptedHttp(...steps: ScriptedStep[]) {
  const requests: HttpRequest[] = [];
  const client: HttpClient = {
    async request(request) {
      requests.push(request);
      const step = steps.shift();
      if (step === undefined) throw new Error(`Unscripted request to ${request.url}`);
      if (step instanceof Error) throw step;
      return step;
    },
  };
  return { client, requests };
}

/** A clock that only moves when the test advances it. */
export function fakeClock(start: number) {
  let now = start;
  return {
    now: () => now,
    advance(ms: number) {
      now += ms;
    },
  };
}

/** An ingestion strategy that runs inline and counts how often the Ingestion Pipeline ran. */
export function countingIngestion() {
  const counter = {
    runs: 0,
    strategy: {
      run(body: string) {
        counter.runs++;
        return inlineIngestion.run(body);
      },
    } satisfies IngestionStrategy,
  };
  return counter;
}

/** An HTTP client whose single response is held until the test releases it. */
export function heldHttp() {
  let release: (response: HttpResponse) => void = () => {};
  const client: HttpClient = {
    request: () => new Promise((resolve) => (release = resolve)),
  };
  return { client, release: (response: HttpResponse) => release(response) };
}
