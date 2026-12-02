import type { ShapedDataset } from './shaped-dataset.ts';
import type { Telemetry } from './telemetry.ts';

/** Header names are lowercase. */
export type HttpHeaders = Readonly<Record<string, string>>;

export type HttpRequest = {
  readonly url: string;
  readonly headers: HttpHeaders;
};

export type HttpResponse = {
  readonly status: number;
  readonly headers: HttpHeaders;
  readonly body: string;
};

/** Rejects only when no response arrives (offline, DNS, aborted); any status resolves. */
export type HttpClient = {
  request(request: HttpRequest): Promise<HttpResponse>;
};

/** Runs the Ingestion Pipeline over a raw body, on whichever runtime the platform provides (ADR-0016). */
export type IngestionStrategy = {
  run(body: string): Promise<ShapedDataset>;
};

/** A response kept exactly as received, plus what the freshness policy needs (ADR-0002, ADR-0008). */
export type CachedResponse = {
  readonly body: string;
  /** The response's caching headers (lowercase names): validators, `cache-control`, `date` and `age`. */
  readonly headers: HttpHeaders;
  /** Clock time when the response arrived or was last revalidated. */
  readonly storedAt: number;
};

/** Persists one cached response per key, surviving app restarts (ADR-0012). */
export type CacheStore = {
  /** Resolves `undefined` when nothing usable is stored under the key. */
  get(key: string): Promise<CachedResponse | undefined>;
  put(key: string, response: CachedResponse): Promise<void>;
};

export type Clock = {
  /** Milliseconds since the Unix epoch. */
  now(): number;
  /** Calls `callback` once after `delayMs`; the returned function cancels it. */
  setTimeout(callback: () => void, delayMs: number): () => void;
};

export type EventCatalogPorts = {
  readonly http: HttpClient;
  readonly ingestion: IngestionStrategy;
  readonly cacheStore: CacheStore;
  readonly clock: Clock;
  /** Defaults to `consoleTelemetry()`. */
  readonly telemetry?: Telemetry;
};

export type EventCatalogConfig = {
  readonly endpointUrl: string;
  /** How long a response without `max-age` stays fresh. Defaults to 10 minutes. */
  readonly fallbackTtlMs?: number;
};
