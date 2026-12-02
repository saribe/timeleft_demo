import type { DataQualityIssue } from './data-quality.ts';

/** Marks an unknown Booked count in the `booked` column. */
export const BOOKED_UNKNOWN = -1;

/**
 * The columnar output of the Ingestion Pipeline (ADR-0016). Row `i` of every
 * column describes the same Event; rows are in catalog order. Names and Event
 * ids live once in `strings`, and the `*Name` and `id` columns index into it.
 * Only plain data, so it can cross a worker boundary by structured clone.
 */
export type ShapedDataset = {
  readonly count: number;
  readonly strings: readonly string[];
  readonly id: Int32Array;
  /** Epoch milliseconds. */
  readonly startTime: Float64Array;
  /** Start Time plus the Event Duration of the Event Type, in epoch milliseconds. */
  readonly endTime: Float64Array;
  readonly capacity: Int32Array;
  /** `BOOKED_UNKNOWN` when the catalog doesn't say. */
  readonly booked: Int32Array;
  readonly typeName: Int32Array;
  readonly zoneName: Int32Array;
  readonly cityName: Int32Array;
  readonly countryName: Int32Array;
  /** 1 when the server says the Event is cancelled. */
  readonly cancelled: Uint8Array;
  /** Every repair and drop, in catalog order. */
  readonly dataQualityIssues: readonly DataQualityIssue[];
};
