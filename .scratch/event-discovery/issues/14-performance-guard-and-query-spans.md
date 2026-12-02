# 14: Performance guard and query telemetry

**What to build:** We know with evidence when queries must move off the JavaScript thread. Query and ingestion durations are recorded as telemetry spans. A benchmark runs in CI on the pinned fixture and on a synthetic 10k catalog, covering ingestion and per-keystroke search, filter, sort and summary. It fails when results regress past the ADR-0017 boundary scaled to the runner, and it reports p50 and p95. The README states the boundary: more than about 5k Events, query p95 above 8 ms, or a step that can't be sliced below 50 ms, measured on the reference low-end device.

**Blocked by:** 08, 09, 10

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] A benchmark command prints p50 and p95 for each step, and CI fails it on regression.
- [x] The recording telemetry fake receives query spans with result counts as attributes.
- [x] Benchmark code reuses the Project store's search-threading benchmark approach as prior art.

## Comments

### 2026-12-02

Implemented the Node benchmark over the pinned fixture and deterministic 10k catalog. It drives the Event Catalog public API, reports p50/p95 for ingestion and every search/filter/sort/Status Summary keystroke, and gates runner-calibrated p95 regressions with a 3× baseline margin. Query spans now carry `events.result_count`; ingestion spans remain recorded around every strategy invocation. `pnpm check` passed.
