import { countIssues, reportIssues, type DataQualityIssueCounts } from './data-quality.ts';
import { eventView, type EventView } from './event-view.ts';
import { consoleTelemetry } from './telemetry.ts';
import type { EventCatalogConfig, EventCatalogPorts } from './ports.ts';
import { runQuery, type QueryResult } from './query.ts';
import type { ShapedDataset } from './shaped-dataset.ts';

export type CatalogState =
  | { readonly status: 'empty' }
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly eventCount: number;
      /** How many records the latest ingestion repaired or dropped, per kind. */
      readonly dataQualityIssues: DataQualityIssueCounts;
    }
  | { readonly status: 'error'; readonly message: string };

export type EventCatalog = {
  start(): void;
  stop(): void;
  /** Re-fetches the Event Catalog; does nothing while a fetch is in flight. */
  refresh(): void;
  getState(): CatalogState;
  /** Called after every state change; read the new state with `getState`. */
  subscribe(listener: () => void): () => void;
  query(): Promise<QueryResult>;
  /** The Event at an index from the latest query, valid until the state changes. */
  event(index: number): EventView;
};

const NO_EVENTS: QueryResult = { indexes: new Int32Array(0) };

export function createEventCatalog(ports: EventCatalogPorts, config: EventCatalogConfig): EventCatalog {
  const telemetry = ports.telemetry ?? consoleTelemetry();
  const listeners = new Set<() => void>();
  let state: CatalogState = { status: 'empty' };
  let dataset: ShapedDataset | undefined;

  function setState(next: CatalogState) {
    state = next;
    for (const listener of [...listeners]) listener();
  }

  let generation = 0;
  let inFlight = false;

  async function load() {
    if (inFlight) return;
    inFlight = true;
    const current = generation;
    setState({ status: 'loading' });
    try {
      const response = await ports.http.request({ url: config.endpointUrl, headers: {} });
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`The Event Catalog endpoint answered ${response.status}`);
      }
      const next = await ports.ingestion.run(response.body);
      if (current !== generation) return;
      dataset = next;
      reportIssues(telemetry, next.dataQualityIssues);
      setState({ status: 'ready', eventCount: next.count, dataQualityIssues: countIssues(next.dataQualityIssues) });
    } catch (error) {
      if (current !== generation) return;
      setState({ status: 'error', message: error instanceof Error ? error.message : String(error) });
    } finally {
      if (current === generation) inFlight = false;
    }
  }

  return {
    start() {
      void load();
    },
    stop() {
      generation++;
      inFlight = false;
    },
    refresh() {
      void load();
    },
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async query() {
      return dataset ? runQuery(dataset) : NO_EVENTS;
    },
    event(index) {
      if (!dataset) throw new RangeError('The Event Catalog is not ready');
      return eventView(dataset, index);
    },
  };
}
