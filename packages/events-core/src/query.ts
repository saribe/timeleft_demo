import { Locale } from '@formatjs/intl-locale';

import { DEFAULT_EVENT_STATUSES, eventStatus } from './event-status.ts';
import { foldName, nameMatches, searchWords } from './name-matcher.ts';
import type { ShapedDataset } from './shaped-dataset.ts';
import type { CitySelection } from './city-catalog.ts';
import type { DeviceCalendar } from './ports.ts';

/** The filters a member has applied to the list of Events. */
export type Selection = {
  /** Event Type or Zone words; every word must match. */
  readonly search?: string;
  readonly city: CitySelection;
  /** Empty or omitted means all Event Types. */
  readonly types?: readonly string[];
};

export type FacetOption = { readonly value: string; readonly count: number };
export type QueryFacets = {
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
  readonly facets: QueryFacets;
};

export const EMPTY_QUERY_FACETS: QueryFacets = { types: [] };
export const EMPTY_QUERY_RESULT: QueryResult = {
  indexes: new Int32Array(0),
  happeningSoon: new Int32Array(0),
  groups: [],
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
  const baseIndexes = Array.from({ length: dataset.count }, (_, index) => index).filter((index) => isInLocation(dataset, index, selection));
  const candidates = matchingIndexes(dataset, words, previousCandidates ?? baseIndexes);
  const listed = new Set(DEFAULT_EVENT_STATUSES);
  const types = setOf(selection.types);
  const matches: number[] = [];
  for (const index of candidates) {
    if (types && !types.has(name(dataset, dataset.typeName, index))) continue;
    const status = eventStatus(dataset, index, now);
    if (listed.has(status)) matches.push(index);
  }
  const indexes = Int32Array.from(matches);
  indexes.sort((a, b) => (dataset.startTime[a] ?? 0) - (dataset.startTime[b] ?? 0) || a - b);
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
    groups: indexes.length ? groupIndexes(dataset, indexes, now, calendar) : [],
    facets: facetsFor(dataset, baseIndexes, now),
    searchCandidates: Int32Array.from(candidates),
  };
}

function matchingIndexes(
  dataset: ShapedDataset,
  words: readonly string[],
  previousCandidates: ArrayLike<number>,
): readonly number[] {
  const candidates = Array.from(previousCandidates);
  if (!words.length) return candidates;
  const matchedNames = new Map<number, readonly boolean[]>();
  const matches = (nameIndex: number, wordIndex: number) => {
    let matched = matchedNames.get(nameIndex);
    if (!matched) {
      const folded = foldName(dataset.strings[nameIndex] ?? '');
      matched = words.map((word) => nameMatches(word, folded));
      matchedNames.set(nameIndex, matched);
    }
    return matched[wordIndex];
  };
  return candidates.filter((index) => words.every((_, wordIndex) =>
    matches(dataset.typeName[index] ?? -1, wordIndex) || matches(dataset.zoneName[index] ?? -1, wordIndex),
  ));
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
    name(dataset, dataset.cityName, index) === selection.city.city &&
    name(dataset, dataset.countryName, index) === selection.city.country
  );
}
function facetsFor(dataset: ShapedDataset, locationIndexes: readonly number[], now: number): QueryFacets {
  return {
    types: options(
      dataset,
      locationIndexes.filter((index) => {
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

function calendarDay(time: number, formatter: Intl.DateTimeFormat): number {
  const parts = formatter.formatToParts(time);
  const value = (type: 'year' | 'month' | 'day') => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(value('year'), value('month') - 1, value('day')) / DAY_MS;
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
  const dateFormat = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' });
  const today = calendarDay(now, dateFormat);
  const firstDay = new Locale(locale).getWeekInfo().firstDay;
  const thisWeek = startOfWeek(today, firstDay);
  const monthFormat = new Intl.DateTimeFormat(locale, { timeZone, month: 'long' });
  const monthKeyFormat = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit' });
  const groups = new Map<string, { title: string; indexes: number[] }>();

  for (const index of indexes) {
    const startTime = dataset.startTime[index] ?? 0;
    const eventDay = calendarDay(startTime, dateFormat);
    const weeksAway = (startOfWeek(eventDay, firstDay) - thisWeek) / 7;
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
      : monthKeyFormat.format(startTime);
    const group = groups.get(key);
    if (group) group.indexes.push(index);
    else groups.set(key, { title, indexes: [index] });
  }

  return [...groups.values()].map(({ title, indexes: groupIndexes }) => ({
    title,
    indexes: Int32Array.from(groupIndexes),
  }));
}
