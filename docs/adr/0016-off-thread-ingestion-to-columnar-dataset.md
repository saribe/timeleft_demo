# Ingestion runs off the JavaScript thread and returns a columnar Shaped Dataset

The Ingestion Pipeline runs off the JavaScript thread so that it never competes with input or rendering, even on low-end devices or at catalog sizes beyond today's. It takes the raw body and:

1. parses it;
2. repairs or drops records (ADR-0006);
3. normalizes them;
4. pre-groups them by **Country**, then **City**;
5. precomputes the indexes and the **Status Summary** inputs.

Its output is a Shaped Dataset, ready to consume in the shape the app's filters, grouping and stats need. The runtime is an injected platform strategy (ADR-0001):

| Platform | Strategy |
|---|---|
| React Native | a react-native-worklets Worker Runtime |
| Browsers | a Web Worker |
| Node | `worker_threads` |
| Deno | `Worker` |
| Tests and fallback | inline |

The Shaped Dataset is **columnar**: typed arrays (start time, Capacity, Booked, type, Zone and City indexes, flags), a string table of distinct names and Event ids, group offsets per Country and City, and precomputed counts. It is not an array of Event objects. It must cross a runtime boundary on every platform, and an object graph costs about as much to copy back as it costs to parse in the first place. Measured on Hermes, desktop, at 1.2k / 10k / 50k Events: ≥3.4 / 31 / 169 ms for objects versus 0.12 / 1.1 / 6.5 ms for columns.

On React Native the fetch stays on the JavaScript thread, and only the body string goes to the worklet. Worklet Runtimes get `fetch` and XHR only in Worklets Bundle Mode. Bundle Mode needs custom Babel and Metro config plus Metro patches, and Expo describes it as experimental and unsupported for production, so it would break ADR-0003. Network I/O is native anyway. Copying the 426 KB string into the worker cost about 0.3 ms in Node.

Ingestion code shares one source across platforms. It is plain functions over plain data: no classes, no third-party imports, no captured mutable module state. Each function carries a `'worklet'` directive, which Node, Deno and browsers ignore as an inert prologue string and React Native's Worklets Babel plugin compiles into worklets (Legacy Eval Mode, as bundled in Expo Go).

## Considered Options

- **Inline ingestion with time slicing**: simpler, but `JSON.parse` is one indivisible call (12–18 ms low-end at 1.2k, 84–126 ms at 10k), and normalization grows linearly.
- **Returning an object graph**: removes the benefit of the worker, as measured above.
- **Worklets Bundle Mode**: it would allow `fetch` and npm libraries in the worklet, but it is experimental and not Expo Go-safe today. Revisit when it becomes the default.

## Consequences

- The app reads Events through accessors over columns, by index.
- The Worklets Babel plugin must accept every ingestion function, which a test enforces.
- A simulator smoke test must confirm `createWorkletRuntime` and `runOnRuntimeAsync` under Expo Go. Expo Go SDK 58 bundles react-native-worklets 0.13.0, but it has not been exercised yet.
