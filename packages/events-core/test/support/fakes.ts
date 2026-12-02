import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import type {
  Clock,
  HttpClient,
  HttpRequest,
  HttpResponse,
  Telemetry,
  TelemetryAttributes,
  TelemetryLogRecord,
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

/** A clock that only moves when the test advances it, firing due timers in time order. */
export function fakeClock(start: number) {
  let now = start;
  let nextId = 0;
  const timers = new Map<number, { at: number; callback: () => void }>();
  const clock: Clock = {
    now: () => now,
    setTimeout(callback, delayMs) {
      const id = nextId++;
      timers.set(id, { at: now + Math.max(0, delayMs), callback });
      return () => timers.delete(id);
    },
  };
  function advanceTo(time: number) {
    for (;;) {
      const due = [...timers].filter(([, timer]) => timer.at <= time).sort(([, a], [, b]) => a.at - b.at)[0];
      if (!due) break;
      const [id, timer] = due;
      timers.delete(id);
      now = timer.at;
      timer.callback();
    }
    now = time;
  }
  return { clock, advanceTo, pendingTimers: () => timers.size };
}

/** Telemetry that records every log record and counter increment, for assertions. */
export function recordingTelemetry() {
  const logs: TelemetryLogRecord[] = [];
  const counts: { counter: string; value: number; attributes?: TelemetryAttributes }[] = [];
  const telemetry: Telemetry = {
    logger: { emit: (record) => void logs.push(record) },
    meter: {
      createCounter: (counter) => ({
        add: (value, attributes) => void counts.push(attributes ? { counter, value, attributes } : { counter, value }),
      }),
    },
  };
  return Object.assign(telemetry, { logs, counts });
}

/** An HTTP client whose single response is held until the test releases it. */
export function heldHttp() {
  let release: (response: HttpResponse) => void = () => {};
  const client: HttpClient = {
    request: () => new Promise((resolve) => (release = resolve)),
  };
  return { client, release: (response: HttpResponse) => release(response) };
}
