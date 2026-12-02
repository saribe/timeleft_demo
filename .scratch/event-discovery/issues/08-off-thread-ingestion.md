# 08: Off-thread ingestion on every platform

**What to build:** Ingestion no longer competes with input or scrolling. The full Ingestion Pipeline runs off the JavaScript thread through the injected ingestion strategy (ADR-0016): parse, repair, normalize, group by Country then City, and precompute the facet and Status Summary inputs. On React Native it uses a react-native-worklets Worker Runtime in Legacy Eval Mode, which Expo Go bundles at 0.13.0, with the fetch kept on the JavaScript thread and only the body string handed over. Node uses worker_threads and browsers use a Web Worker, and inline remains for tests and as a fallback. Every ingestion function is plain and carries a 'worklet' directive. The result is the columnar Shaped Dataset. Ingestion duration is recorded as a telemetry span.

**Blocked by:** 04, 05

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] A shared ingestion strategy contract suite proves that inline and worker_threads produce an identical Shaped Dataset from the real and anomaly fixtures.
- [x] A check runs the Worklets Babel plugin over the Ingestion Pipeline module, and CI fails on unsupported syntax.
- [ ] A documented Expo Go smoke checklist passes on a simulator: the worklet runtime starts, ingestion completes and the list renders.
- [x] No Event object graph crosses the runtime boundary, only typed arrays and string tables, which a contract test asserts.

## Comments

### 2026-12-02 — Cursor agent

- Added injected Node worker-thread, browser Web Worker and Expo Go SDK 58 Worklets (0.13.0, Legacy Eval) ingestion strategies. The app keeps its native adapter in a `.native.ts` module and uses inline ingestion in Storybook/web, where Worklets runtime APIs throw.
- Added strategy-contract coverage for the pinned Event Catalog and a repair/drop anomaly payload, plus a Worklets Babel transform-and-evaluate check to catch unsupported syntax and helper-order TDZ failures.
- Added an `events.ingestion` telemetry span around every injected strategy invocation. `pnpm typecheck`, `pnpm lint`, and `pnpm test` pass.
- Simulator smoke remains intentionally unchecked: this environment has no running Expo Go simulator. Manual checklist: launch Expo Go with `pnpm --filter mobile start`, open the app, confirm `event-ingestion` runtime starts without a Worklets error, wait for the catalog/list to render, then repeat after a refresh.
