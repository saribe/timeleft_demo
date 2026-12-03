import {
  DATA_QUALITY_ISSUE_KINDS,
  DEFAULT_EVENT_STATUSES,
  type CatalogState,
  type CityCatalogEntry,
  type CitySelection,
  type DataQualityIssueCounts,
  type EventCatalog,
  type EventView,
} from '@timeleft/events-core';

/** A repository with a fixed state and Events, for stories: no network, no ingestion, no clock. */
export function fakeCatalog(state: CatalogState, events: readonly EventView[] = []): EventCatalog {
  const options = (values: readonly string[]) =>
    [...new Set(values)].sort().map((value) => ({ value, count: values.filter((each) => each === value).length }));
  const cities = (): readonly CityCatalogEntry[] => {
    const entries = new Map<string, { selection: CitySelection; eventCount: number }>();
    const names = new Map<string, number>();
    for (const event of events) {
      const key = `${event.country}\u0000${event.city}`;
      const existing = entries.get(key);
      if (existing) existing.eventCount++;
      else {
        entries.set(key, { selection: { city: event.city, country: event.country }, eventCount: 1 });
        names.set(event.city, (names.get(event.city) ?? 0) + 1);
      }
    }
    return [...entries.values()]
      .map(({ selection, eventCount }) => ({ selection, eventCount, flag: '🏳️', showCountry: (names.get(selection.city) ?? 0) > 1 }))
      .sort(
        (left, right) =>
          left.selection.city.localeCompare(right.selection.city) || left.selection.country.localeCompare(right.selection.country),
      );
  };
  return {
    start() {},
    stop() {},
    refresh() {},
    getState: () => state,
    subscribe: () => () => {},
    async query({ search = '', city, types }) {
      const words = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const indexes = [...events.keys()]
        .filter((index) => {
          const event = events[index]!;
          const names = `${event.type} ${event.zone}`.toLowerCase();
          return (
            DEFAULT_EVENT_STATUSES.includes(event.status) &&
            words.every((word) => names.includes(word)) &&
            event.city === city.city && event.country === city.country &&
            (!types?.length || types.includes(event.type))
          );
        })
        .sort((left, right) => {
          const a = events[left]!;
          const b = events[right]!;
          return a.startTime - b.startTime;
        });
      const now = Date.now();
      const happeningSoon = indexes.filter((index) => {
        const event = events[index]!;
        return event.status === 'upcoming' && event.startTime >= now && event.startTime < now + 72 * 60 * 60_000;
      });
      const today = new Date(now);
      today.setHours(0, 0, 0, 0);
      const startOfWeek = (date: Date) => {
        const day = date.getDay() || 7;
        const start = new Date(date);
        start.setDate(start.getDate() - day + 1);
        start.setHours(0, 0, 0, 0);
        return start;
      };
      const currentWeek = startOfWeek(today).getTime();
      const week = 7 * 24 * 60 * 60_000;
      const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'long' });
      const groups = new Map<string, number[]>();
      for (const index of indexes) {
        const event = events[index]!;
        const eventDay = new Date(event.startTime);
        eventDay.setHours(0, 0, 0, 0);
        const weeksAway = Math.floor((startOfWeek(eventDay).getTime() - currentWeek) / week);
        const title =
          eventDay.getTime() === today.getTime()
            ? 'Today'
            : weeksAway === 0
              ? 'This week'
              : weeksAway === 1
                ? 'Next week'
                : weeksAway === 2
                  ? 'In 2 weeks'
                  : monthFormat.format(event.startTime);
        groups.set(title, [...(groups.get(title) ?? []), index]);
      }
      return {
        indexes: Int32Array.from(indexes),
        happeningSoon: Int32Array.from(happeningSoon),
        groups: [...groups].map(([title, groupIndexes]) => ({ title, indexes: Int32Array.from(groupIndexes) })),
        facets: {
          types: options(
            events
              .filter(
                (event) =>
                  (event.status === 'upcoming' || event.status === 'live') &&
                  event.city === city.city && event.country === city.country,
              )
              .map((event) => event.type),
          ),
        },
      };
    },
    event(index) {
      const event = events[index];
      if (!event) throw new RangeError(`No Event at index ${index}`);
      return event;
    },
    lookup(id) {
      return events.find((event) => event.id === id);
    },
    cities,
    findCities(search = '', pinned) {
      const query = search.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
      const matching = cities().filter(({ selection }) =>
        [selection.city, selection.country].some((value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().includes(query)),
      );
      const pinnedIndex = pinned && matching.findIndex(({ selection }) => selection.city === pinned.city && selection.country === pinned.country);
      return pinnedIndex === undefined || pinnedIndex < 0
        ? matching
        : [matching[pinnedIndex]!, ...matching.slice(0, pinnedIndex), ...matching.slice(pinnedIndex + 1)];
    },
  };
}

const NO_DATA_QUALITY_ISSUES = Object.fromEntries(
  DATA_QUALITY_ISSUE_KINDS.map((kind) => [kind, 0]),
) as DataQualityIssueCounts;

type Freshness = { lastUpdatedAt?: number; revalidating?: boolean; offline?: boolean };

/** A ready repository; by default updated 2 minutes ago, not revalidating and online. */
export function readyCatalog(events: readonly EventView[], freshness: Freshness = {}): EventCatalog {
  return fakeCatalog(
    {
      status: 'ready',
      eventCount: events.length,
      dataQualityIssues: NO_DATA_QUALITY_ISSUES,
      catalogVersion: 1,
      statusVersion: 0,
      lastUpdatedAt: Date.now() - 2 * 60_000,
      revalidating: false,
      offline: false,
      ...freshness,
    },
    events,
  );
}
