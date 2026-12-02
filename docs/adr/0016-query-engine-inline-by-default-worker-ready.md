# Query engine runs inline on a name index, behind a worker-ready port

Status: proposed. On acceptance it replaces ADR-0009.

The worry is that filtering and searching the **Event Catalog** on the JavaScript thread will cause jank or a poor INP on low-end devices. We benchmarked it on Hermes 0.12 with the real 1200-record payload and synthetic 10k and 50k scale-ups. A ×4–6 low-end factor approximates a Moto G-class phone (Lighthouse's 4× mobile CPU throttle and Chrome's low-tier mobile preset). The results:

- **Per-keystroke queries are cheap at today's size.** A query costs 8–15 ms p95 with a per-Event MiniSearch index, and 3–5 ms with a name index.
- **The index build is the real long task.** A per-Event MiniSearch index takes about 180–280 ms to build.
- **Moving work to a worker doesn't remove it.** The worker still pays for the work, and returning event objects costs about as much as the query itself.

So we decided:

1. **Search uses a name index.** MiniSearch indexes the distinct Event Type, **Zone**, **City** and **Country** names (62 today) with case and accent folding, prefix and fuzzy matching. Each name maps to the Event indexes it covers. The name index gave identical result counts in 96 of 96 benchmark cases. It builds about 20× faster and answers queries 3–5× faster.
2. **The query engine is a port with an asynchronous, message-shaped contract.** `load(body)` returns a handle, and `query(params)` returns `{ ids, summary }`, so the engine returns indexes, never Event objects. Inline and worker adapters are interchangeable without touching callers.
3. **The default adapter is inline on the JavaScript thread.** It loads from the cache after first paint, sliced into chunks of 8 ms or less and yielding between them. On web, a Web Worker adapter can be swapped in cheaply.
4. **Responsiveness comes from React, not a thread.**
   - The text input stays urgent; list results flow through `useDeferredValue` and `startTransition`.
   - The list is a FlashList whose rows read Events by id.
   - When the query only narrows, filtering starts from the previous results.
   - Query and load durations are recorded as spans through the telemetry port (ADR-0007).
5. **Decision boundary: move the engine to a worker when any of these holds on the reference low-end device.**
   - The catalog exceeds about 5,000 Events.
   - Query p95 exceeds 8 ms, which is half a 60 Hz frame.
   - Some load step can't be sliced below 50 ms.

## Considered Options

- **A worker from day one on every platform.**
  - Expo Go has no Web Worker. React Native's alternatives are a react-native-worklets runtime, which needs the core to be worklet-compatible and copies values across runtimes, or a native threads module, which needs a dev build and conflicts with ADR-0003.
  - Startup costs about 27 ms (in Node) before any work.
  - Returning Event objects per keystroke costs 1.4 ms at 663 results and 69 ms at 27.8k on desktop Hermes, measured as a JSON round trip. Returning ids costs 0.05–2.4 ms.
- **Keeping a per-Event MiniSearch index (ADR-0009).** It works today, but its index build is a 180–280 ms low-end long task at 1200 Events and grows linearly: about 2 s at 10k.

## Consequences

The worker path stays a measured, reversible change instead of an up-front cost. Rendering, not querying, becomes the main budget to watch. Benchmarks: `docs/search-threading-analysis.md` in the Project store.
