import { DEFAULT_EVENT_STATUSES, eventStatus, type EventStatus } from './event-status.ts';
import { nameMatches, searchWords } from './name-matcher.ts';
import { BOOKED_UNKNOWN, type ShapedDataset } from './shaped-dataset.ts';
import type { CitySelection } from './city-catalog.ts';
import type { DeviceCalendar } from './ports.ts';

/** The filters a member has applied to the list of Events. */
export type Selection = {
  /** Event Type, Zone, City or Country words; every word must match. */
  readonly search?: string;
  /** Location pre-filters: Country first, then a City within it. */
  readonly country?: string;
  readonly city?: string | CitySelection;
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

/** A non-empty, locale-aware time section in the selected City's main Event list. */
export type TimeGroup = {
  readonly title: string;
  readonly indexes: Int32Array;
};

/** Indexes into the Shaped Dataset, never Event objects, so the query can move into a worker (ADR-0017). */
export type QueryResult = {
  readonly indexes: Int32Array;
  /** Upcoming Events that start within the next rolling 72 hours. */
  readonly happeningSoon: Int32Array;
  /** The complete visible Event list, partitioned into non-empty time sections. */
  readonly groups: readonly TimeGroup[];
  readonly summary: StatusSummary;
  readonly facets: QueryFacets;
};

export const EMPTY_STATUS_SUMMARY: StatusSummary = { total: 0, upcoming: 0, live: 0, past: 0, cancelled: 0 };
export const EMPTY_QUERY_FACETS: QueryFacets = { countries: [], cities: [], zones: [], types: [] };
export const EMPTY_QUERY_RESULT: QueryResult = {
  indexes: new Int32Array(0),
  happeningSoon: new Int32Array(0),
  groups: [],
  summary: EMPTY_STATUS_SUMMARY,
  facets: EMPTY_QUERY_FACETS,
};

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
  calendar?: DeviceCalendar,
): QueryRun {
  const words = searchWords(selection.search);
  const candidates = matchingIndexes(dataset, words, previousCandidates, isCitySelection(selection.city));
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
  return {
    indexes,
    happeningSoon: Int32Array.from(
      Array.from(indexes).filter(
        (index) =>
          eventStatus(dataset, index, now) === 'upcoming' &&
          (dataset.startTime[index] ?? 0) >= now &&
          (dataset.startTime[index] ?? 0) < now + 72 * 60 * 60_000,
      ),
    ),
    groups: groupIndexes(dataset, indexes, now, calendar),
    summary,
    facets: facetsFor(dataset, baseIndexes, selection, now),
    searchCandidates: Int32Array.from(candidates),
  };
}

function matchingIndexes(
  dataset: ShapedDataset,
  words: readonly string[],
  previousCandidates: ArrayLike<number> | undefined,
  cityScoped: boolean,
): readonly number[] {
  if (!words.length) return previousCandidates ? Array.from(previousCandidates) : Array.from({ length: dataset.count }, (_, index) => index);
  if (cityScoped) {
    const candidates = previousCandidates ? Array.from(previousCandidates) : Array.from({ length: dataset.count }, (_, index) => index);
    return candidates.filter((index) =>
      words.every(
        (word) =>
          nameMatches(word, name(dataset, dataset.typeName, index)) ||
          nameMatches(word, name(dataset, dataset.zoneName, index)),
      ),
    );
  }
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
  if (isCitySelection(selection.city)) {
    return (
      name(dataset, dataset.cityName, index) === selection.city.city &&
      name(dataset, dataset.countryName, index) === selection.city.country
    );
  }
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

function isCitySelection(city: Selection['city']): city is CitySelection {
  return typeof city === 'object' && city !== null;
}

function facetsFor(dataset: ShapedDataset, locationIndexes: readonly number[], selection: Selection, now: number): QueryFacets {
  const all = Array.from({ length: dataset.count }, (_, index) => index);
  const countryIndexes = selection.country
    ? all.filter((index) => name(dataset, dataset.countryName, index) === selection.country)
    : all;
  const cityIndexes = typeof selection.city === 'string'
    ? countryIndexes.filter((index) => name(dataset, dataset.cityName, index) === selection.city)
    : isCitySelection(selection.city)
      ? all.filter((index) => isInLocation(dataset, index, selection))
      : countryIndexes;
  return {
    countries: options(dataset, all, dataset.countryName),
    cities: options(dataset, countryIndexes, dataset.cityName),
    zones: options(dataset, cityIndexes, dataset.zoneName),
    types: options(
      dataset,
      cityIndexes.filter((index) => {
        const status = eventStatus(dataset, index, now);
        return status === 'upcoming' || status === 'live';
      }),
      dataset.typeName,
    ),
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

const DAY_MS = 24 * 60 * 60_000;

function calendarDay(time: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(time);
  const value = (type: 'year' | 'month' | 'day') => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(value('year'), value('month') - 1, value('day')) / DAY_MS;
}

function localeWeekStart(locale: string): number {
  const weekInfo = (new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number } }).getWeekInfo?.();
  return weekInfo?.firstDay ?? 1;
}

function startOfWeek(day: number, firstDay: number): number {
  const weekday = new Date(day * DAY_MS).getUTCDay() || 7;
  return day - ((weekday - firstDay + 7) % 7);
}

function groupIndexes(
  dataset: ShapedDataset,
  indexes: Int32Array,
  now: number,
  calendar: DeviceCalendar = {},
): readonly TimeGroup[] {
  const locale = calendar.locale ?? Intl.DateTimeFormat().resolvedOptions().locale;
  const timeZone = calendar.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = calendarDay(now, timeZone);
  const thisWeek = startOfWeek(today, localeWeekStart(locale));
  const monthFormat = new Intl.DateTimeFormat(locale, { timeZone, month: 'long' });
  const groups = new Map<string, { title: string; indexes: number[] }>();

  for (const index of indexes) {
    const startTime = dataset.startTime[index] ?? 0;
    const eventDay = calendarDay(startTime, timeZone);
    const weeksAway = (startOfWeek(eventDay, localeWeekStart(locale)) - thisWeek) / 7;
    const title =
      eventDay === today
        ? 'Today'
        : weeksAway === 0
          ? 'This week'
          : weeksAway === 1
            ? 'Next week'
            : weeksAway === 2
              ? 'In 2 weeks'
              : monthFormat.format(startTime);
    const key = title === 'Today' || title === 'This week' || title === 'Next week' || title === 'In 2 weeks'
      ? title
      : new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit' }).format(startTime);
    const group = groups.get(key);
    if (group) group.indexes.push(index);
    else groups.set(key, { title, indexes: [index] });
  }

  return [...groups.values()].map(({ title, indexes: groupIndexes }) => ({
    title,
    indexes: Int32Array.from(groupIndexes),
  }));
}
