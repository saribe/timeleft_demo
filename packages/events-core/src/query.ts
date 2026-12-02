import type { ShapedDataset } from './shaped-dataset.ts';

/** Indexes into the Shaped Dataset, never Event objects, so the query can move into a worker (ADR-0017). */
export type QueryResult = {
  readonly indexes: Int32Array;
};

export function runQuery(dataset: ShapedDataset): QueryResult {
  const { startTime } = dataset;
  const indexes = Int32Array.from({ length: dataset.count }, (_, i) => i);
  indexes.sort((a, b) => (startTime[a] ?? 0) - (startTime[b] ?? 0) || a - b);
  return { indexes };
}
