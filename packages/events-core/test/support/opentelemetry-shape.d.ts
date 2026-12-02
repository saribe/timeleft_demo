/*
 * The parts of the OpenTelemetry JS API the telemetry port mirrors, copied
 * from `@opentelemetry/api` 1.9 and `@opentelemetry/api-logs` 0.57 so the
 * structural-subset check needs no @opentelemetry dependency (ADR-0007).
 */

type AttributeValue =
  | string
  | number
  | boolean
  | Array<null | undefined | string>
  | Array<null | undefined | number>
  | Array<null | undefined | boolean>;

export type Attributes = { [attributeKey: string]: AttributeValue | undefined };

export interface Context {
  getValue(key: symbol): unknown;
}

export declare enum SeverityNumber {
  UNSPECIFIED = 0,
  INFO = 9,
  WARN = 13,
  ERROR = 17,
}

type AnyValue = AnyValueScalar | Uint8Array | AnyValueArray | AnyValueMap | null | undefined;
type AnyValueScalar = string | number | boolean;
type AnyValueArray = Array<AnyValue>;
interface AnyValueMap {
  [attributeKey: string]: AnyValue;
}

export interface LogRecord {
  timestamp?: number | Date;
  observedTimestamp?: number | Date;
  severityNumber?: SeverityNumber;
  severityText?: string;
  body?: AnyValue;
  attributes?: AnyValueMap;
  context?: Context;
}

/** `@opentelemetry/api-logs` Logger. */
export interface Logger {
  emit(logRecord: LogRecord): void;
}

export interface MetricOptions {
  description?: string;
  unit?: string;
}

export interface Counter<AttributesTypes extends Attributes = Attributes> {
  add(value: number, attributes?: AttributesTypes, context?: Context): void;
}

/** `@opentelemetry/api` Meter, reduced to the instrument the port uses. */
export interface Meter {
  createCounter<AttributesTypes extends Attributes = Attributes>(
    name: string,
    options?: MetricOptions,
  ): Counter<AttributesTypes>;
}
