import { DEFAULT_EVENT_STATUSES, eventStatus, type EventStatus } from './event-status.ts';
import type { ShapedDataset } from './shaped-dataset.ts';

/** The filters a member has applied to the list of Events. */
export type Selection = {
  /** The Event Statuses to list; defaults to `DEFAULT_EVENT_STATUSES`. */
  readonly statuses?: readonly EventStatus[];
};

/** The total and the count per Event Status of the Selection, ignoring its status filter. */
export type StatusSummary = { readonly total: number } & Readonly<Record<EventStatus, number>>;

/** Indexes into the Shaped Dataset, never Event objects, so the query can move into a worker (ADR-0017). */
export type QueryResult = {
  readonly indexes: Int32Array;
  readonly summary: StatusSummary;
};

export const EMPTY_STATUS_SUMMARY: StatusSummary = { total: 0, upcoming: 0, live: 0, past: 0, cancelled: 0 };

export function runQuery(dataset: ShapedDataset, selection: Selection, now: number): QueryResult {
  const listed = new Set(selection.statuses ?? DEFAULT_EVENT_STATUSES);
  const summary = { ...EMPTY_STATUS_SUMMARY, total: dataset.count };
  const matches: number[] = [];
  for (let index = 0; index < dataset.count; index++) {
    const status = eventStatus(dataset, index, now);
    summary[status]++;
    if (listed.has(status)) matches.push(index);
  }
  const { startTime } = dataset;
  const indexes = Int32Array.from(matches);
  indexes.sort((a, b) => (startTime[a] ?? 0) - (startTime[b] ?? 0) || a - b);
  return { indexes, summary };
}
