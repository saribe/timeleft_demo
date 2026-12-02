# Interactive queries run on the JavaScript thread over a name index, behind a worker-ready port

Search, filter and sort run on the JavaScript thread over the Shaped Dataset (ADR-0016). Each query is pre-filtered by the **Country** and **City** groups. Search matches a name index: the distinct **Event Type**, **Zone**, **City** and **Country** names (62 today), folded for case and accents, with prefix and fuzzy matching. Each name maps to the Events it covers.

Benchmarked on Hermes 0.12 with a ×4–6 low-end factor, a keystroke costs 3–5 ms p95 at 1.2k Events and 26–39 ms at 10k. Indexing names instead of Events gave identical result counts in all 96 benchmark cases, builds about 20× faster, and answers queries 3–5× faster.

The query port is asynchronous and returns `{ ids, summary }`, never Event objects, so it can move into the ingestion worker without changing callers. The UI keeps the text input urgent and defers results through `useDeferredValue` and `startTransition`.

**Move queries off-thread when any of these holds on the reference low-end device**, as measured through telemetry spans (ADR-0007):
- the catalog exceeds about 5,000 Events;
- query p95 exceeds 8 ms;
- a step can't be sliced below 50 ms.

## Considered Options

- **A per-Event MiniSearch index (formerly ADR-0009)**: dropped. Its build was a 188–282 ms long task on low-end devices at 1.2k Events and grows linearly, to about 2 s at 10k.
- **Queries in the worker from day one**: about 1 ms of copy and an async hop per keystroke for no measurable gain at today's size. It stays one adapter away.

## Consequences

Benchmark sources and full numbers: `docs/search-threading-analysis.md` in the Project store.
