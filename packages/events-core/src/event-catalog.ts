import { countIssues, reportIssues, type DataQualityIssueCounts } from './data-quality.ts';
import { nextStatusChange } from './event-status.ts';
import { eventView, type EventView } from './event-view.ts';
import { consoleTelemetry } from './telemetry.ts';
import type { EventCatalogConfig, EventCatalogPorts } from './ports.ts';
import { EMPTY_STATUS_SUMMARY, runQuery, type QueryResult, type Selection } from './query.ts';
import type { ShapedDataset } from './shaped-dataset.ts';

export type CatalogState =
  | { readonly status: 'empty' }
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly eventCount: number;
      /** Changes only when a new Event Catalog loads; query indexes stay valid while it holds. */
      readonly catalogVersion: number;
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
  /**
   * Called after every state change, and when an Event changes status as time
   * passes; read the new state with `getState`.
   */
  subscribe(listener: () => void): () => void;
  /** The Events of the Selection, as of now, with its Status Summary. */
  query(selection?: Selection): Promise<QueryResult>;
  /** The Event at an index from the latest query, valid until the state changes. */
  event(index: number): EventView;
};

/** Platform timers overflow past a signed 32-bit delay. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

const NO_EVENTS: QueryResult = { indexes: new Int32Array(0), summary: EMPTY_STATUS_SUMMARY };

export function createEventCatalog(ports: EventCatalogPorts, config: EventCatalogConfig): EventCatalog {
  const telemetry = ports.telemetry ?? consoleTelemetry();
  const listeners = new Set<() => void>();
  let state: CatalogState = { status: 'empty' };
  let dataset: ShapedDataset | undefined;
  let catalogVersion = 0;

  function setState(next: CatalogState) {
    state = next;
    for (const listener of [...listeners]) listener();
  }

  let cancelStatusTimer = () => {};

  /** Re-announces the ready state whenever an Event changes status, so listeners re-query. */
  function trackStatuses() {
    cancelStatusTimer();
    if (!dataset) return;
    const changeAt = nextStatusChange(dataset, ports.clock.now());
    if (changeAt === undefined) return;
    cancelStatusTimer = ports.clock.setTimeout(
      () => {
        if (ports.clock.now() >= changeAt && state.status === 'ready') setState({ ...state });
        trackStatuses();
      },
      Math.min(changeAt - ports.clock.now(), MAX_TIMER_DELAY_MS),
    );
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
      setState({
        status: 'ready',
        eventCount: next.count,
        catalogVersion: ++catalogVersion,
        dataQualityIssues: countIssues(next.dataQualityIssues),
      });
      trackStatuses();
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
      cancelStatusTimer();
    },
    refresh() {
      void load();
    },
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async query(selection = {}) {
      return dataset ? runQuery(dataset, selection, ports.clock.now()) : NO_EVENTS;
    },
    event(index) {
      if (!dataset) throw new RangeError('The Event Catalog is not ready');
      return eventView(dataset, index, ports.clock.now());
    },
  };
}
