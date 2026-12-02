# 14: Performance guard and query telemetry

**What to build:** We know with evidence when queries must move off the JavaScript thread. Query and ingestion durations are recorded as telemetry spans. A benchmark runs in CI on the pinned fixture and on a synthetic 10k catalog, covering ingestion and per-keystroke search, filter, sort and summary. It fails when results regress past the ADR-0017 boundary scaled to the runner, and it reports p50 and p95. The README states the boundary: more than about 5k Events, query p95 above 8 ms, or a step that can't be sliced below 50 ms, measured on the reference low-end device.

**Blocked by:** 08, 09, 10

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] A benchmark command prints p50 and p95 for each step, and CI fails it on regression.
- [ ] The recording telemetry fake receives query spans with result counts as attributes.
- [ ] Benchmark code reuses the Project store's search-threading benchmark approach as prior art.
