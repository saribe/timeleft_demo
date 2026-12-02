# 03: Browse the Event list from the network (tracer bullet)

**What to build:** A member opens the discovery tab and sees a scrollable, virtualized list of Events fetched from the endpoint. Each row shows the Event Type tile, day and time, Zone, and Booked out of Capacity with Spots Left or Full. A first launch shows a skeleton that matches the final layout, and a failed fetch shows an error state with a retry. This slice creates the Event Catalog repository (the main test seam, ADR-0020) with its HTTP client port and fetch adapter. Ingestion runs through the inline strategy, covering only the happy path. The slice also adds the columnar Shaped Dataset, read-only Event view accessors, the repository's subscribable state, and app wiring through context with a FlashList.

**Blocked by:** 01, 02

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Repository tests run under Node against the pinned 1200-record fixture through a scripted HTTP fake, asserting on state transitions (empty, loading, ready, error) and the Event views returned.
- [ ] The query port returns Event indexes, never Event objects, and is asynchronous (ADR-0017).
- [ ] Rows read Event views by index, are memoized, and use stable keys. Scrolling the full list in Expo Go stays smooth on a simulator.
- [ ] Stories with baselines exist for a row (including Full and an unknown Event Type), the list, the loading skeleton and the error state.
