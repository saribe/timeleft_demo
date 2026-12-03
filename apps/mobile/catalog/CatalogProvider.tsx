import type { CatalogState, EventCatalog, EventView, QueryFacets, Selection } from '@timeleft/events-core';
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

export type EventQueryAnswer = {
  readonly indexes: readonly number[];
  readonly happeningSoon: readonly number[];
  readonly groups: readonly { readonly title: string; readonly indexes: readonly number[] }[];
  readonly facets: QueryFacets;
  readonly events: ReadonlyMap<number, EventView>;
};

/**
 * The Events of a Selection, or `undefined` until the
 * catalog is ready and the query has answered. While a newer query is pending
 * over the same City, the previous answer stays as a snapshot, so the list
 * doesn't flash while filters, Event status, or a background refresh are recomputed.
 * Pass a stable Selection.
 */
export function useEventQuery(selection: Selection | undefined): EventQueryAnswer | undefined {
  const catalog = useCatalog();
  const version = useCatalogVersion();
  const statusVersion = useStatusVersion();
  const [answer, setAnswer] = useState<{ catalog: EventCatalog; version: number; city: Selection['city'] } & EventQueryAnswer>();
  const sameCity = selection && answer?.city.city === selection.city.city && answer.city.country === selection.city.country;

  useEffect(() => {
    if (version === undefined || !selection) return;
    let current = true;
    void catalog.query(selection).then(({ indexes, happeningSoon, groups, facets }) => {
      if (current) {
        const eventIndexes: number[] = [...new Set([
          ...Array.from(indexes),
          ...Array.from(happeningSoon),
          ...groups.flatMap(({ indexes: groupIndexes }) => Array.from(groupIndexes)),
        ])];
        startTransition(() =>
          setAnswer({
            catalog,
            version,
            city: selection.city,
            indexes: Array.from(indexes),
            happeningSoon: Array.from(happeningSoon),
            groups: groups.map(({ title, indexes: groupIndexes }) => ({ title, indexes: Array.from(groupIndexes) })),
            facets,
            events: new Map<number, EventView>(eventIndexes.map((index) => [index, catalog.event(index)])),
          }),
        );
      }
    });
    return () => {
      current = false;
    };
  }, [catalog, version, statusVersion, selection]);

  return answer && sameCity
    ? answer
    : undefined;
}

/** Re-reads the Event when a new Event Catalog is shown, since it can move indexes, or a status changes. */
export function useEventView(index: number): EventView {
  const catalog = useCatalog();
  useCatalogVersion();
  useStatusVersion();
  return catalog.event(index);
}
