# 15: Prove portability: Deno, browser adapters and the Web Worker

**What to build:** Other TimeLeft apps can reuse the core. The core test suite also runs under Deno with the inline ingestion strategy. In a headless browser, the browser adapters pass their contract suites: fetch with no-cache (where the browser HTTP cache revalidates), the Cache API or IndexedDB cache store, and the Web Worker ingestion strategy. React Native Web remains a test surface only (ADR-0021).

**Blocked by:** 06, 08

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] The core suite passes under Deno in CI.
- [ ] The cache store and ingestion strategy contract suites pass against the browser adapters in a headless browser in CI.
- [ ] There is no web-specific UI polish.
