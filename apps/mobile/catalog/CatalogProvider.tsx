import type { CatalogState, EventCatalog, EventView } from '@timeleft/events-core';
import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

const CatalogContext = createContext<EventCatalog | null>(null);

export function CatalogProvider({ catalog, children }: { catalog: EventCatalog; children: ReactNode }) {
  return <CatalogContext value={catalog}>{children}</CatalogContext>;
}

export function useCatalog(): EventCatalog {
  const catalog = use(CatalogContext);
  if (!catalog) throw new Error('useCatalog needs a CatalogProvider');
  return catalog;
}

export function useCatalogState(): CatalogState {
  const catalog = useCatalog();
  return useSyncExternalStore(catalog.subscribe, catalog.getState, catalog.getState);
}

/** The Event indexes to list, or `undefined` until the catalog is ready and the query has answered. */
export function useEventIndexes(): readonly number[] | undefined {
  const catalog = useCatalog();
  const state = useCatalogState();
  const [answer, setAnswer] = useState<{ state: CatalogState; indexes: readonly number[] }>();

  useEffect(() => {
    if (state.status !== 'ready') return;
    let current = true;
    void catalog.query().then(({ indexes }) => {
      if (current) setAnswer({ state, indexes: Array.from(indexes) });
    });
    return () => {
      current = false;
    };
  }, [catalog, state]);

  return answer?.state === state ? answer.indexes : undefined;
}

/** Re-reads the Event whenever the catalog state changes, since a new dataset can move indexes. */
export function useEventView(index: number): EventView {
  const catalog = useCatalog();
  useCatalogState();
  return catalog.event(index);
}
