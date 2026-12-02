import type { CatalogState, EventCatalog, EventView, Selection, StatusSummary } from '@timeleft/events-core';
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

export type EventQueryAnswer = { readonly indexes: readonly number[]; readonly summary: StatusSummary };

/**
 * The Events of a Selection and its Status Summary, or `undefined` until the
 * catalog is ready and the query has answered. While a newer query is pending
 * over the same catalog version, the previous answer stays, so the list
 * doesn't flash when a filter changes or an Event changes status.
 * Pass a stable Selection.
 */
export function useEventQuery(selection: Selection): EventQueryAnswer | undefined {
  const catalog = useCatalog();
  const state = useCatalogState();
  const [answer, setAnswer] = useState<{ catalogVersion: number } & EventQueryAnswer>();

  useEffect(() => {
    if (state.status !== 'ready') return;
    let current = true;
    void catalog.query(selection).then(({ indexes, summary }) => {
      if (current) setAnswer({ catalogVersion: state.catalogVersion, indexes: Array.from(indexes), summary });
    });
    return () => {
      current = false;
    };
  }, [catalog, state, selection]);

  return state.status === 'ready' && answer?.catalogVersion === state.catalogVersion ? answer : undefined;
}

/** Re-reads the Event whenever the catalog state changes, since a new dataset can move indexes. */
export function useEventView(index: number): EventView {
  const catalog = useCatalog();
  useCatalogState();
  return catalog.event(index);
}
