# Event data lives in a platform-agnostic core package with injected ports

Fetching, caching, syncing, normalizing and querying the **Event Catalog** live in one shared TypeScript core package that imports nothing from React Native, Expo, Node, Deno or the DOM. Every platform capability reaches the core through an injected port: the HTTP client, the cache store, the clock and scheduler, and the executor that decodes and normalizes the payload off the UI-critical thread. The React Native app is one composition root that supplies adapters. Node, Deno and browser are others, which is how the core is tested and what keeps it portable.

## Considered Options

- **Data hooks inside the app (for example TanStack Query over `fetch` and AsyncStorage)**: rejected as the owner of sync. It ties caching and scheduling to React and React Native, cannot run under plain Node or Deno for tests, and has no say over where normalization runs. A React binding over the core is still fine.
- **Server-side filtering**: not available. The endpoint is a static file on a CDN, so filtering, sorting, search and the **Status Summary** must all be computed on the client.

## Consequences

The core's public surface is ports plus a repository; adapters such as `expo-sqlite`, `expo-file-system`, `fetch` or a worker runtime are separate, swappable modules. Tests run the core in Node against fake ports with no simulator.
