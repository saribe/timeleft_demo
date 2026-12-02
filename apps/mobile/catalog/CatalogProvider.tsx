import type { CatalogState, EventCatalog, EventView } from '@timeleft/events-core';
import { createContext, use, useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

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

/**
 * The version of the shown Event Catalog, or `undefined` until one is ready. Unlike the state, it
 * survives revalidations that end in a 304, so components keyed on it don't re-render for them.
 */
function useCatalogVersion(): number | undefined {
  const catalog = useCatalog();
  const version = useCallback(() => {
    const state = catalog.getState();
    return state.status === 'ready' ? state.catalogVersion : undefined;
  }, [catalog]);
  return useSyncExternalStore(catalog.subscribe, version, version);
}

/** The Event indexes to list, or `undefined` until the catalog is ready and the query has answered. */
export function useEventIndexes(): readonly number[] | undefined {
  const catalog = useCatalog();
  const version = useCatalogVersion();
  const [answer, setAnswer] = useState<{ version: number; indexes: readonly number[] }>();

  useEffect(() => {
    if (version === undefined) return;
    let current = true;
    void catalog.query().then(({ indexes }) => {
      if (current) setAnswer({ version, indexes: Array.from(indexes) });
    });
    return () => {
      current = false;
    };
  }, [catalog, version]);

  return answer && answer.version === version ? answer.indexes : undefined;
}

/** Re-reads the Event whenever a new Event Catalog is shown, since it can move indexes. */
export function useEventView(index: number): EventView {
  const catalog = useCatalog();
  useCatalogVersion();
  return catalog.event(index);
}
