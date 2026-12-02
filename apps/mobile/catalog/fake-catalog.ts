import {
  DATA_QUALITY_ISSUE_KINDS,
  DEFAULT_EVENT_STATUSES,
  type CatalogState,
  type CityCatalogEntry,
  type CitySelection,
  type DataQualityIssueCounts,
  type EventCatalog,
  type EventStatus,
  type EventView,
  type QueryFacets,
  type Selection,
  type StatusSummary,
} from '@timeleft/events-core';

/** A repository with a fixed state and Events, for stories: no network, no ingestion, no clock. */
export function fakeCatalog(state: CatalogState, events: readonly EventView[] = []): EventCatalog {
  const count = (status: EventStatus) => events.filter((event) => event.status === status).length;
  const summary: StatusSummary = {
    total: events.length,
    upcoming: count('upcoming'),
    live: count('live'),
    past: count('past'),
    cancelled: count('cancelled'),
  };
  const options = (values: readonly string[]) =>
    [...new Set(values)].sort().map((value) => ({ value, count: values.filter((each) => each === value).length }));
  const facets: QueryFacets = {
    countries: options(events.map((event) => event.country)),
    cities: options(events.map((event) => event.city)),
    zones: options(events.map((event) => event.zone)),
    types: options(events.map((event) => event.type)),
  };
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
    async query({
      statuses = DEFAULT_EVENT_STATUSES,
      search = '',
      country,
      city,
      zones,
      types,
      spotsLeftOnly,
      sort = 'soonest',
    }: Selection = {}) {
      const citySelection = typeof city === 'object' ? city : undefined;
      const words = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const indexes = [...events.keys()]
        .filter((index) => {
          const event = events[index]!;
          const names = `${event.type} ${event.zone} ${event.city} ${event.country}`.toLowerCase();
          return (
            statuses.includes(event.status) &&
            words.every((word) => names.includes(word)) &&
            (!country || event.country === country) &&
            (!citySelection || (event.city === citySelection.city && event.country === citySelection.country)) &&
            (typeof city !== 'string' || event.city === city) &&
            (!zones?.length || zones.includes(event.zone)) &&
            (!types?.length || types.includes(event.type)) &&
            (!spotsLeftOnly || event.spotsLeft !== 0)
          );
        })
        .sort((left, right) => {
          const a = events[left]!;
          const b = events[right]!;
          if (sort === 'spots-left') return (b.spotsLeft ?? -1) - (a.spotsLeft ?? -1) || a.startTime - b.startTime;
          if (sort === 'popular') return (b.booked ?? -1) / b.capacity - (a.booked ?? -1) / a.capacity || a.startTime - b.startTime;
          return a.startTime - b.startTime;
        });
      return {
        indexes: Int32Array.from(indexes),
        happeningSoon: new Int32Array(0),
        groups: [],
        summary,
        facets,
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
