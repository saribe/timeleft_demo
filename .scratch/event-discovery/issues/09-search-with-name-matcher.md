# 09: Search by typing, tolerant of case, accents and typos

**What to build:** A member types in a search field and the list narrows immediately to Events whose Event Type, Zone, City or Country match. Matching ignores capitalisation and accents and tolerates small typos. Multi-word queries AND their words together. Search uses the hand-written name matcher over distinct names (ADR-0019), built during ingestion as part of the Shaped Dataset, and the query engine on the JavaScript thread (ADR-0017). The input stays urgent while results arrive through deferred values and transitions. A query that only narrows the previous one filters the previous results, and the field clears with one tap.

**Blocked by:** 05

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] Repository tests pin the brief's cases: "PARIS" and "paris" behave the same, "zurich" finds Zürich, "sao paulo" finds São Paulo, "dinr" and "brooklin" find dinner and Brooklyn, and "paris dinner" ANDs its words.
- [x] The core has no search-library dependency, and the matcher passes the worklet compilation check once ticket 08 has landed.
- [x] The Status Summary reflects the search.
- [x] Stories with baselines exist for the empty, typing and no-results states, including clear-filters in the empty state.

## Comments

- 2026-12-02: Implemented the hand-written case/accent-folding Damerau-Levenshtein name index and asynchronous incremental search. Added responsive input and clear actions, behavioural repository coverage, and visual baselines. `pnpm check` passes.
