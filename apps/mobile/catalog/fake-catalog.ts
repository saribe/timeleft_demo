import {
  DATA_QUALITY_ISSUE_KINDS,
  DEFAULT_EVENT_STATUSES,
  type CatalogState,
  type DataQualityIssueCounts,
  type EventCatalog,
  type EventStatus,
  type EventView,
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
  return {
    start() {},
    stop() {},
    refresh() {},
    getState: () => state,
    subscribe: () => () => {},
    async query({ statuses = DEFAULT_EVENT_STATUSES, search = '' } = {}) {
      const words = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
      const indexes = [...events.keys()].filter((index) => {
        const event = events[index]!;
        const names = `${event.type} ${event.zone} ${event.city} ${event.country}`.toLowerCase();
        return statuses.includes(event.status) && words.every((word) => names.includes(word));
      });
      return { indexes: Int32Array.from(indexes), summary };
    },
    event(index) {
      const event = events[index];
      if (!event) throw new RangeError(`No Event at index ${index}`);
      return event;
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
