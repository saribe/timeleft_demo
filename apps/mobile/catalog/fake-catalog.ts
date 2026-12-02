import {
  DATA_QUALITY_ISSUE_KINDS,
  type CatalogState,
  type DataQualityIssueCounts,
  type EventCatalog,
  type EventView,
} from '@timeleft/events-core';

/** A repository with a fixed state and Events, for stories: no network, no ingestion. */
export function fakeCatalog(state: CatalogState, events: readonly EventView[] = []): EventCatalog {
  return {
    start() {},
    stop() {},
    refresh() {},
    getState: () => state,
    subscribe: () => () => {},
    query: async () => ({ indexes: Int32Array.from(events.keys()) }),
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
      lastUpdatedAt: Date.now() - 2 * 60_000,
      revalidating: false,
      offline: false,
      ...freshness,
    },
    events,
  );
}
