import type { CatalogState, EventCatalog, EventView, QueryFacets, Selection, StatusSummary } from '@timeleft/events-core';
import { createContext, startTransition, use, useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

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

/** Changes each time an Event changes status as time passes, and on nothing else. */
function useStatusVersion(): number | undefined {
  const catalog = useCatalog();
  const version = useCallback(() => {
    const state = catalog.getState();
    return state.status === 'ready' ? state.statusVersion : undefined;
  }, [catalog]);
  return useSyncExternalStore(catalog.subscribe, version, version);
}

export type EventQueryAnswer = { readonly indexes: readonly number[]; readonly summary: StatusSummary; readonly facets: QueryFacets };

/**
 * The Events of a Selection and its Status Summary, or `undefined` until the
 * catalog is ready and the query has answered. While a newer query is pending
 * over the same catalog version, the previous answer stays, so the list
 * doesn't flash when a filter changes or an Event changes status.
 * Pass a stable Selection.
 */
export function useEventQuery(selection: Selection): EventQueryAnswer | undefined {
  const catalog = useCatalog();
  const version = useCatalogVersion();
  const statusVersion = useStatusVersion();
  const [answer, setAnswer] = useState<{ version: number } & EventQueryAnswer>();

  useEffect(() => {
    if (version === undefined) return;
    let current = true;
    void catalog.query(selection).then(({ indexes, summary, facets }) => {
      if (current) startTransition(() => setAnswer({ version, indexes: Array.from(indexes), summary, facets }));
    });
    return () => {
      current = false;
    };
  }, [catalog, version, statusVersion, selection]);

  return answer && answer.version === version ? answer : undefined;
}

/** Re-reads the Event when a new Event Catalog is shown, since it can move indexes, or a status changes. */
export function useEventView(index: number): EventView {
  const catalog = useCatalog();
  useCatalogVersion();
  useStatusVersion();
  return catalog.event(index);
}
