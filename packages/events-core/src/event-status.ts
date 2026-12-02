import type { ShapedDataset } from './shaped-dataset.ts';

export const EVENT_STATUSES = ['upcoming', 'live', 'past', 'cancelled'] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];

/** What the list shows until the member picks other statuses. */
export const DEFAULT_EVENT_STATUSES: readonly EventStatus[] = ['upcoming', 'live'];

/** Derived from the clock, honouring the server only for cancelled (ADR-0005). */
export function eventStatus(dataset: ShapedDataset, index: number, now: number): EventStatus {
  if (dataset.cancelled[index] === 1) return 'cancelled';
  if (now < (dataset.startTime[index] ?? 0)) return 'upcoming';
  if (now < (dataset.endTime[index] ?? 0)) return 'live';
  return 'past';
}

/** The next moment after `now` at which any Event changes status, if one ever does. */
export function nextStatusChange(dataset: ShapedDataset, now: number): number | undefined {
  let next = Number.POSITIVE_INFINITY;
  for (let index = 0; index < dataset.count; index++) {
    if (dataset.cancelled[index] === 1) continue;
    const start = dataset.startTime[index] ?? 0;
    const end = dataset.endTime[index] ?? 0;
    const boundary = now < start ? start : now < end ? end : next;
    if (boundary < next) next = boundary;
  }
  return Number.isFinite(next) ? next : undefined;
}
