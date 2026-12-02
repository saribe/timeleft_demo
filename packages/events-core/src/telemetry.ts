/*
 * The telemetry port (ADR-0007): a structural subset of the OpenTelemetry JS
 * API, declared here so the core depends on no @opentelemetry package. A
 * `Logger` from `@opentelemetry/api-logs` and a `Meter` from
 * `@opentelemetry/api` already satisfy it.
 */

export type TelemetryAttributes = Readonly<Record<string, string | number | boolean>>;

/** Mirrors the OpenTelemetry `SeverityNumber` values the core uses. */
export const SEVERITY_WARN = 13;

export type TelemetryLogRecord = {
  readonly severityNumber?: number;
  readonly severityText?: string;
  readonly body?: string;
  readonly attributes?: TelemetryAttributes;
};

export type TelemetryLogger = {
  emit(record: TelemetryLogRecord): void;
};

export type TelemetryCounter = {
  add(value: number, attributes?: TelemetryAttributes): void;
};

export type TelemetryMeter = {
  createCounter(name: string, options?: { readonly description?: string; readonly unit?: string }): TelemetryCounter;
};

/** The minimal span shape required to time Event Catalog work. */
export type TelemetrySpan = {
  /** Optional for simple tracing adapters that only record span boundaries. */
  setAttribute?(name: string, value: string | number | boolean): void;
  end(): void;
};

export type TelemetryTracer = {
  startSpan(name: string, attributes?: TelemetryAttributes): TelemetrySpan;
};

export type Telemetry = {
  readonly logger: TelemetryLogger;
  readonly meter: TelemetryMeter;
  /** Optional while hosts migrate to ingestion timing spans. */
  readonly tracer?: TelemetryTracer;
};

type Console = { warn(...data: unknown[]): void; log(...data: unknown[]): void };

/** The default: log records go to the console, metrics go nowhere. */
export function consoleTelemetry(console: Console = (globalThis as unknown as { console: Console }).console): Telemetry {
  return {
    logger: {
      emit({ severityNumber = 0, body, attributes }) {
        (severityNumber >= SEVERITY_WARN ? console.warn : console.log)(`[events-core] ${body ?? ''}`, attributes ?? {});
      },
    },
    meter: { createCounter: () => ({ add() {} }) },
    tracer: { startSpan: () => ({ setAttribute() {}, end() {} }) },
  };
}
