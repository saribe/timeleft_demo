import { DEFAULT_EVENT_STATUSES, eventStatus, type EventStatus } from './event-status.ts';
import { nameMatches, searchWords } from './name-matcher.ts';
import { BOOKED_UNKNOWN, type ShapedDataset } from './shaped-dataset.ts';

/** The filters a member has applied to the list of Events. */
export type Selection = {
  /** Event Type, Zone, City or Country words; every word must match. */
  readonly search?: string;
  /** Location pre-filters: Country first, then a City within it. */
  readonly country?: string;
  readonly city?: string;
  /** Multi-select filters. Empty or omitted means all. */
  readonly zones?: readonly string[];
  readonly types?: readonly string[];
  /** The Event Statuses to list; defaults to `DEFAULT_EVENT_STATUSES`. */
  readonly statuses?: readonly EventStatus[];
  readonly dateWindow?: DateWindow;
  readonly spotsLeftOnly?: boolean;
  readonly sort?: EventSort;
};

export type DateWindow = 'today' | 'this-week' | 'this-month' | 'any';
export type EventSort = 'soonest' | 'spots-left' | 'popular';

/** The total and the count per Event Status of the Selection, ignoring its status filter. */
export type StatusSummary = { readonly total: number } & Readonly<Record<EventStatus, number>>;

export type FacetOption = { readonly value: string; readonly count: number };
export type QueryFacets = {
  readonly countries: readonly FacetOption[];
  readonly cities: readonly FacetOption[];
  readonly zones: readonly FacetOption[];
  readonly types: readonly FacetOption[];
};

/** Indexes into the Shaped Dataset, never Event objects, so the query can move into a worker (ADR-0017). */
export type QueryResult = {
  readonly indexes: Int32Array;
  readonly summary: StatusSummary;
  readonly facets: QueryFacets;
};

export const EMPTY_STATUS_SUMMARY: StatusSummary = { total: 0, upcoming: 0, live: 0, past: 0, cancelled: 0 };
export const EMPTY_QUERY_FACETS: QueryFacets = { countries: [], cities: [], zones: [], types: [] };

type QueryRun = QueryResult & { readonly searchCandidates: Int32Array };

/**
 * Runs entirely on the JavaScript thread. `previousCandidates` is used only
 * when the next search text narrows the preceding one.
 */
export function runQuery(
  dataset: ShapedDataset,
  selection: Selection,
  now: number,
  previousCandidates?: ArrayLike<number>,
): QueryRun {
  const words = searchWords(selection.search);
  const candidates = matchingIndexes(dataset, words, previousCandidates);
  const listed = new Set(selection.statuses ?? DEFAULT_EVENT_STATUSES);
  const zones = setOf(selection.zones);
  const types = setOf(selection.types);
  const summary = { ...EMPTY_STATUS_SUMMARY };
  const matches: number[] = [];
  const baseIndexes: number[] = [];
  for (const index of candidates) {
    if (!isInLocation(dataset, index, selection)) continue;
    baseIndexes.push(index);
    if (!matchesNonStatusFilters(dataset, index, selection, zones, types, now)) continue;
    const status = eventStatus(dataset, index, now);
    summary[status]++;
    if (listed.has(status)) matches.push(index);
  }
  summary.total = summary.upcoming + summary.live + summary.past + summary.cancelled;
  const indexes = Int32Array.from(matches);
  indexes.sort((a, b) => compare(dataset, a, b, selection.sort ?? 'soonest'));
  return { indexes, summary, facets: facetsFor(dataset, baseIndexes, selection), searchCandidates: Int32Array.from(candidates) };
}

function matchingIndexes(
  dataset: ShapedDataset,
  words: readonly string[],
  previousCandidates: ArrayLike<number> | undefined,
): readonly number[] {
  if (!words.length) return previousCandidates ? Array.from(previousCandidates) : Array.from({ length: dataset.count }, (_, index) => index);
  let matches: Set<number> | undefined;
  for (const word of words) {
    const matchedForWord = new Set<number>();
    for (let name = 0; name < dataset.nameIndex.names.length; name++) {
      if (!nameMatches(word, dataset.nameIndex.names[name]!)) continue;
      for (const index of dataset.nameIndex.postings[name]!) matchedForWord.add(index);
    }
    matches = matches === undefined ? matchedForWord : new Set([...matches].filter((index) => matchedForWord.has(index)));
    if (!matches.size) return [];
  }
  return previousCandidates ? Array.from(previousCandidates).filter((index) => matches!.has(index)) : [...matches!];
}

function setOf(values: readonly string[] | undefined): ReadonlySet<string> | undefined {
  return values && values.length > 0 ? new Set(values) : undefined;
}

function name(dataset: ShapedDataset, column: Int32Array, index: number): string {
  return dataset.strings[column[index] ?? -1] ?? '';
}

/** Applies the Country/City group predicate before the remaining query work. */
function isInLocation(dataset: ShapedDataset, index: number, selection: Selection): boolean {
  return (
    (!selection.country || name(dataset, dataset.countryName, index) === selection.country) &&
    (!selection.city || name(dataset, dataset.cityName, index) === selection.city)
  );
}

function matchesNonStatusFilters(
  dataset: ShapedDataset,
  index: number,
  selection: Selection,
  zones: ReadonlySet<string> | undefined,
  types: ReadonlySet<string> | undefined,
  now: number,
): boolean {
  if (zones && !zones.has(name(dataset, dataset.zoneName, index))) return false;
  if (types && !types.has(name(dataset, dataset.typeName, index))) return false;
  const availableSpots = spotsLeft(dataset, index);
  if (selection.spotsLeftOnly && (availableSpots === null || availableSpots <= 0)) return false;
  return isInDateWindow(dataset.startTime[index] ?? 0, selection.dateWindow ?? 'any', now);
}

function isInDateWindow(startTime: number, window: DateWindow, now: number): boolean {
  if (window === 'any') return true;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  if (window === 'today') end.setDate(end.getDate() + 1);
  // The locale-independent product week ends at the next Monday midnight.
  if (window === 'this-week') end.setDate(end.getDate() + (end.getDay() === 0 ? 1 : 8 - end.getDay()));
  if (window === 'this-month') end.setMonth(end.getMonth() + 1, 1);
  return startTime >= start.getTime() && startTime < end.getTime();
}

function spotsLeft(dataset: ShapedDataset, index: number): number | null {
  const capacity = dataset.capacity[index] ?? 0;
  const booked = dataset.booked[index] ?? BOOKED_UNKNOWN;
  return capacity === 0 ? 0 : booked === BOOKED_UNKNOWN ? null : Math.max(0, capacity - booked);
}

function popularity(dataset: ShapedDataset, index: number): number | undefined {
  const booked = dataset.booked[index] ?? BOOKED_UNKNOWN;
  const capacity = dataset.capacity[index] ?? 0;
  return booked === BOOKED_UNKNOWN || capacity <= 0 ? undefined : booked / capacity;
}

function compare(dataset: ShapedDataset, left: number, right: number, sort: EventSort): number {
  const leftStart = dataset.startTime[left] ?? 0;
  const rightStart = dataset.startTime[right] ?? 0;
  if (sort === 'soonest') return leftStart - rightStart || left - right;
  if (sort === 'spots-left') {
    const a = spotsLeft(dataset, left);
    const b = spotsLeft(dataset, right);
    return (b ?? -1) - (a ?? -1) || leftStart - rightStart || left - right;
  }
  const a = popularity(dataset, left);
  const b = popularity(dataset, right);
  return (b ?? -1) - (a ?? -1) || leftStart - rightStart || left - right;
}

function facetsFor(dataset: ShapedDataset, locationIndexes: readonly number[], selection: Selection): QueryFacets {
  const all = Array.from({ length: dataset.count }, (_, index) => index);
  const countryIndexes = selection.country
    ? all.filter((index) => name(dataset, dataset.countryName, index) === selection.country)
    : all;
  const cityIndexes = selection.city
    ? countryIndexes.filter((index) => name(dataset, dataset.cityName, index) === selection.city)
    : countryIndexes;
  return {
    countries: options(dataset, all, dataset.countryName),
    cities: options(dataset, countryIndexes, dataset.cityName),
    zones: options(dataset, cityIndexes, dataset.zoneName),
    types: options(dataset, cityIndexes, dataset.typeName),
  };
}

function options(dataset: ShapedDataset, indexes: readonly number[], column: Int32Array): readonly FacetOption[] {
  const counts = new Map<string, number>();
  for (const index of indexes) {
    const value = name(dataset, column, index);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value));
}
