import type { CatalogState, EventCatalog, EventView } from '@timeleft/events-core';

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

export function readyCatalog(events: readonly EventView[]): EventCatalog {
  return fakeCatalog({ status: 'ready', eventCount: events.length }, events);
}
