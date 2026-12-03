import { countIssues, reportIssues, type DataQualityIssueCounts } from './data-quality.ts';
import { cityCatalog, findCities, type CityCatalogEntry, type CitySelection } from './city-catalog.ts';
import { eventStatus, nextStatusChange } from './event-status.ts';
import { eventView, type EventView } from './event-view.ts';
import { cachingHeaders, freshUntil, validatorsOf } from './freshness.ts';
import { searchWords } from './name-matcher.ts';
import type { CachedResponse, EventCatalogConfig, EventCatalogPorts } from './ports.ts';
import { createForegroundSyncScheduler, type ForegroundSyncScheduler } from './sync-scheduler.ts';
import { consoleTelemetry } from './telemetry.ts';
import { EMPTY_QUERY_RESULT, runQuery, type QueryResult, type Selection } from './query.ts';
import type { ShapedDataset } from './shaped-dataset.ts';

export type CatalogState =
  | { readonly status: 'empty' }
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly eventCount: number;
      /** How many records the latest ingestion repaired or dropped, per kind. */
      readonly dataQualityIssues: DataQualityIssueCounts;
      /** Changes only when a different Event Catalog is shown, so a 304 leaves query results valid. */
      readonly catalogVersion: number;
      /** Changes when time-dependent discovery results may have changed. */
      readonly statusVersion: number;
      /** When the shown Event Catalog was last fetched or confirmed unchanged by the server. */
      readonly lastUpdatedAt: number;
      readonly revalidating: boolean;
      /** The latest revalidation got no response, so the shown Event Catalog may be out of date. */
      readonly offline: boolean;
    }
  | { readonly status: 'error'; readonly message: string };

export type EventCatalog = {
  start(): void;
  stop(): void;
  /** Revalidates now, conditionally, ignoring the freshness deadline; does nothing while a sync is in flight. */
  refresh(): void;
  getState(): CatalogState;
  /**
   * Called after every state change, and when an Event changes status as time
   * passes; read the new state with `getState`.
   */
  subscribe(listener: () => void): () => void;
  /** The visible Events of the City Selection, as of now. */
  query(selection: Selection): Promise<QueryResult>;
  /** The Event at an index from the latest query, valid until the state changes. */
  event(index: number): EventView;
  /** The currently published Event with this id, including ones excluded from the active Selection. */
  lookup(id: string): EventView | undefined;
  /** Every selectable Country-qualified City represented in the Event Catalog. */
  cities(): readonly CityCatalogEntry[];
  /** Finds Cities by City or Country name, keeping a matching saved City first. */
  findCities(search?: string, pinned?: CitySelection): readonly CityCatalogEntry[];
};

/** Platform timers overflow past a signed 32-bit delay. */
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;

const NO_EVENTS: QueryResult = EMPTY_QUERY_RESULT;

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createEventCatalog(ports: EventCatalogPorts, config: EventCatalogConfig): EventCatalog {
  const fallbackTtlMs = config.fallbackTtlMs ?? 10 * 60_000;
  const telemetry = ports.telemetry ?? consoleTelemetry();
  const listeners = new Set<() => void>();
  let state: CatalogState = { status: 'empty' };
  /** The shown Event Catalog and the response it came from; both set, or neither. */
  let shown: { dataset: ShapedDataset; response: CachedResponse; version: number } | undefined;
  let previousSearch: { readonly words: readonly string[]; readonly candidates: Int32Array; readonly city: CitySelection } | undefined;
  /** An absent Event id gets one forced revalidation, so a Shared Event Link cannot cause a refresh loop. */
  const revalidatedMissingIds = new Set<string>();
  let versions = 0;

  function setState(next: CatalogState) {
    state = next;
    for (const listener of [...listeners]) listener();
  }

  let statusVersion = 0;
  let cancelStatusTimer = () => {};

  /** Re-announces the ready state when time-dependent discovery results may change. */
  function trackStatuses() {
    cancelStatusTimer();
    if (!shown) return;
    const now = ports.clock.now();
    const dataset = shown.dataset;
    let changeAt = nextStatusChange(dataset, now) ?? Number.POSITIVE_INFINITY;
    let hasVisibleEvents = false;
    for (let index = 0; index < dataset.count; index++) {
      const status = eventStatus(dataset, index, now);
      if (status !== 'upcoming' && status !== 'live') continue;
      hasVisibleEvents = true;
      if (status === 'upcoming') {
        const railEntry = (dataset.startTime[index] ?? 0) - 72 * 60 * 60_000 + 1;
        if (railEntry > now) changeAt = Math.min(changeAt, railEntry);
      }
    }
    if (hasVisibleEvents) {
      if (!ports.calendar?.timeZone) {
        const midnight = new Date(now);
        midnight.setHours(24, 0, 0, 0);
        changeAt = Math.min(changeAt, midnight.getTime());
      } else {
        const formatter = new Intl.DateTimeFormat('en-US', { timeZone: ports.calendar.timeZone, year: 'numeric', month: 'numeric', day: 'numeric' });
        const today = formatter.format(now);
        let lower = now;
        let upper = now + 36 * 60 * 60_000;
        while (upper - lower > 1) {
          const middle = Math.floor((lower + upper) / 2);
          if (formatter.format(middle) === today) lower = middle;
          else upper = middle;
        }
        changeAt = Math.min(changeAt, upper);
      }
    }
    if (!Number.isFinite(changeAt)) return;
    cancelStatusTimer = ports.clock.setTimeout(
      () => {
        if (ports.clock.now() >= changeAt && state.status === 'ready') {
          setState({ ...state, statusVersion: ++statusVersion });
        }
        trackStatuses();
      },
      Math.min(changeAt - ports.clock.now(), MAX_TIMER_DELAY_MS),
    );
  }

  /** Makes `dataset` the shown Event Catalog; a newly ingested one gets a new version and reports its issues. */
  function display(dataset: ShapedDataset, response: CachedResponse) {
    if (shown && dataset === shown.dataset) {
      shown = { ...shown, response };
      return;
    }
    shown = { dataset, response, version: ++versions };
    previousSearch = undefined;
    reportIssues(telemetry, dataset.dataQualityIssues);
    trackStatuses();
  }

  function readyState(revalidating: boolean, offline: boolean): CatalogState {
    if (!shown) throw new Error('No Event Catalog to show');
    const { dataset, response, version } = shown;
    return {
      status: 'ready',
      eventCount: dataset.count,
      dataQualityIssues: countIssues(dataset.dataQualityIssues),
      catalogVersion: version,
      statusVersion,
      lastUpdatedAt: response.storedAt,
      revalidating,
      offline,
    };
  }

  let generation = 0;
  let inFlight = false;
  let foregroundSync: ForegroundSyncScheduler | undefined;

  /** Runs one sync at a time; triggers while one is in flight are dropped. */
  async function exclusive(sync: (current: number) => Promise<void>) {
    if (inFlight) return;
    inFlight = true;
    const current = generation;
    try {
      await sync(current);
    } finally {
      if (current === generation) inFlight = false;
    }
  }

  /** Ends the sync before announcing its outcome, so a listener can trigger the next one. */
  function settle(current: number, next: CatalogState) {
    if (current !== generation) return;
    inFlight = false;
    setState(next);
  }

  async function persist(response: CachedResponse) {
    try {
      await ports.cacheStore.put(config.endpointUrl, response);
    } catch {
      // The cache only speeds up the next launch; the Events on screen are unaffected.
    }
  }

  /** Times every ingestion strategy invocation, regardless of its runtime. */
  async function ingest(body: string) {
    const span = telemetry.tracer?.startSpan('events.ingestion', { 'events.body_bytes': body.length });
    try {
      return await ports.ingestion.run(body);
    } finally {
      span?.end();
    }
  }

  async function readCache() {
    try {
      const response = await ports.cacheStore.get(config.endpointUrl);
      return response && { dataset: await ingest(response.body), response };
    } catch {
      return undefined;
    }
  }

  async function show(current: number, dataset: ShapedDataset, response: CachedResponse) {
    await persist(response);
    if (current !== generation) return;
    display(dataset, response);
    foregroundSync?.setDeadline(freshUntil(response, fallbackTtlMs));
    settle(current, readyState(false, false));
  }

  function fail(current: number, error: unknown, offline: boolean) {
    settle(current, shown ? readyState(false, offline) : { status: 'error', message: describe(error) });
  }

  async function revalidate(current: number) {
    const previous = shown?.response;
    let response;
    try {
      response = await ports.http.request({
        url: config.endpointUrl,
        headers: previous ? validatorsOf(previous.headers) : {},
      });
    } catch (error) {
      fail(current, error, true);
      return;
    }
    if (current !== generation) return;
    const receivedAt = ports.clock.now();
    try {
      if (response.status === 304 && shown && previous) {
        const headers = { ...previous.headers, ...cachingHeaders(response.headers) };
        await show(current, shown.dataset, { body: previous.body, headers, storedAt: receivedAt });
        return;
      }
      if (response.status < 200 || response.status >= 300) {
        throw new Error(`The Event Catalog endpoint answered ${response.status}`);
      }
      const dataset = await ingest(response.body);
      if (current !== generation) return;
      await show(current, dataset, { body: response.body, headers: cachingHeaders(response.headers), storedAt: receivedAt });
    } catch (error) {
      fail(current, error, false);
    }
  }

  async function startFromCache(current: number) {
    setState({ status: 'loading' });
    const cached = await readCache();
    if (current !== generation) return;
    if (cached) {
      display(cached.dataset, cached.response);
      if (!foregroundSync && ports.clock.now() < freshUntil(cached.response, fallbackTtlMs)) {
        settle(current, readyState(false, false));
        return;
      }
      setState(readyState(true, false));
    }
    await revalidate(current);
  }

  async function revalidateNow(current: number) {
    setState(state.status === 'ready' ? readyState(true, state.offline) : { status: 'loading' });
    await revalidate(current);
  }

  if (ports.lifecycle && ports.idleScheduler) {
    let hasStarted = false;
    foregroundSync = createForegroundSyncScheduler({
      clock: ports.clock,
      lifecycle: ports.lifecycle,
      scheduler: ports.idleScheduler,
      minimumDelayMs: config.minimumSyncDelayMs ?? 30_000,
      revalidate: () => {
        const sync = hasStarted ? revalidateNow : startFromCache;
        hasStarted = true;
        void exclusive(sync);
      },
    });
  }

  return {
    start() {
      if (foregroundSync) {
        foregroundSync.start();
      } else {
        void exclusive(startFromCache);
      }
    },
    stop() {
      foregroundSync?.stop();
      generation++;
      inFlight = false;
      cancelStatusTimer();
    },
    refresh() {
      void exclusive(revalidateNow);
    },
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async query(selection) {
      if (typeof selection?.city?.city !== 'string' || !selection.city.city.trim() ||
          typeof selection.city.country !== 'string' || !selection.city.country.trim()) {
        throw new TypeError('A country-qualified City Selection is required');
      }
      if (!shown) return NO_EVENTS;
      const span = telemetry.tracer?.startSpan('events.query');
      try {
        const words = searchWords(selection.search);
        const prior = previousSearch;
        const narrowed =
          prior !== undefined &&
          prior.city.city === selection.city.city && prior.city.country === selection.city.country &&
          words.length >= prior.words.length &&
          prior.words.every((word, index) => words[index] === word || ((words[index]?.length ?? 0) < 4 && words[index]?.startsWith(word)));
        const result = runQuery(shown.dataset, selection, ports.clock.now(), narrowed ? prior?.candidates : undefined, ports.calendar);
        previousSearch = { words, candidates: result.searchCandidates, city: selection.city };
        span?.setAttribute?.('events.result_count', result.indexes.length);
        return result;
      } finally {
        span?.end();
      }
    },
    event(index) {
      if (!shown) throw new RangeError('The Event Catalog is not ready');
      return eventView(shown.dataset, index, ports.clock.now());
    },
    lookup(id) {
      if (!shown) return undefined;
      const { dataset } = shown;
      for (let index = 0; index < dataset.count; index++) {
        if (dataset.strings[dataset.id[index] ?? -1] === id) return eventView(dataset, index, ports.clock.now());
      }
      if (!revalidatedMissingIds.has(id)) {
        revalidatedMissingIds.add(id);
        void exclusive(revalidateNow);
      }
      return undefined;
    },
    cities() {
      return shown ? cityCatalog(shown.dataset) : [];
    },
    findCities(search, pinned) {
      return shown ? findCities(cityCatalog(shown.dataset), search, pinned) : [];
    },
  };
}
