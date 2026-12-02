import { eventStatus, type EventStatus } from './event-status.ts';
import { BOOKED_UNKNOWN, type ShapedDataset } from './shaped-dataset.ts';

/** A display-ready, read-only Event, built on demand from the Shaped Dataset columns. */
export type EventView = {
  readonly id: string;
  readonly type: string;
  /** Epoch milliseconds. */
  readonly startTime: number;
  /** The assumed Event Duration in milliseconds for this Event Type. */
  readonly durationMs: number;
  readonly zone: string;
  readonly city: string;
  readonly country: string;
  readonly capacity: number;
  /** `null` when the catalog doesn't say how many seats are taken. */
  readonly booked: number | null;
  /** `null` when Booked is unknown, unless Capacity is 0. */
  readonly spotsLeft: number | null;
  readonly full: boolean;
  /** As of the moment the view was read. */
  readonly status: EventStatus;
};

function name(dataset: ShapedDataset, column: Int32Array, index: number): string {
  return dataset.strings[column[index] ?? -1] ?? '';
}

export function eventView(dataset: ShapedDataset, index: number, now: number): EventView {
  if (!Number.isInteger(index) || index < 0 || index >= dataset.count) {
    throw new RangeError(`No Event at index ${index}`);
  }
  const capacity = dataset.capacity[index] ?? 0;
  const bookedValue = dataset.booked[index] ?? BOOKED_UNKNOWN;
  const booked = bookedValue === BOOKED_UNKNOWN ? null : bookedValue;
  const spotsLeft = capacity === 0 ? 0 : booked === null ? null : Math.max(0, capacity - booked);
  return {
    id: name(dataset, dataset.id, index),
    type: name(dataset, dataset.typeName, index),
    startTime: dataset.startTime[index] ?? Number.NaN,
    durationMs: (dataset.endTime[index] ?? Number.NaN) - (dataset.startTime[index] ?? Number.NaN),
    zone: name(dataset, dataset.zoneName, index),
    city: name(dataset, dataset.cityName, index),
    country: name(dataset, dataset.countryName, index),
    capacity,
    booked,
    spotsLeft,
    full: spotsLeft === 0,
    status: eventStatus(dataset, index, now),
  };
}
