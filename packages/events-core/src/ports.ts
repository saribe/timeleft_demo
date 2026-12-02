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

export type Clock = {
  /** Epoch milliseconds. */
  now(): number;
  /** Calls `callback` once after `delayMs`; the returned function cancels it. */
  setTimeout(callback: () => void, delayMs: number): () => void;
};

export type EventCatalogPorts = {
  readonly http: HttpClient;
  readonly ingestion: IngestionStrategy;
  readonly clock: Clock;
  /** Defaults to `consoleTelemetry()`. */
  readonly telemetry?: Telemetry;
};

export type EventCatalogConfig = {
  readonly endpointUrl: string;
};
