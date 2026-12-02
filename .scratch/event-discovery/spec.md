# Spec: Event discovery

Status: ready-for-agent

Sources:
- the challenge brief (Project store `docs/challenge-brief.md`);
- `GLOSSARY.md` and ADR-0001 to ADR-0017 (ADR-0009 is superseded);
- the design tokens (Project store `docs/design-tokens.md` and `docs/design-tokens/`);
- the threading analysis (Project store `docs/search-threading-analysis.md`);
- the endpoint findings (Project store `internal/events-endpoint-findings.md`).

## Problem Statement

TimeLeft members want to find a social dining **Event** they would enjoy, in their **City** or one they are travelling to. Today the app has no way to browse what's coming up. The **Event Catalog** lives in one large static file, and some Cities have over 1,000 Events. Its records are inconsistent: misspelt types, missing places, stale statuses and duplicate ids. A member needs to:
- find Events quickly by type, place or time;
- tell at a glance whether an Event is popular and still has room;
- share an Event with a friend, and open one a friend shared;
- trust that what they see is current.

It must stay smooth on low-end Android phones.

## Solution

An event discovery experience in the Expo app, backed by a shared, platform-agnostic events core package.

- **Browsing:** members browse a scrollable list of Events grouped by time. At the top, a **Status Summary** shows the total and the count per **Event Status**.
- **Finding:** members search by typing, and search ignores case, accents and small typos. They can also filter by **Location**, **Event Type**, **Event Status**, date and availability, and sort the results.
- **Event details:** tapping an Event shows its details: type, **Start Time** in the member's local time, Location, **Booked** out of **Capacity**, **Spots Left** and **Full**, and Event Status.
- **Sharing:** members share an Event as a **Shared Event Link**, and opening one goes straight to that Event.
- **Freshness:**
  - The list appears instantly from the local cache.
  - It refreshes in the background when the app opens, returns to the foreground, reconnects or passes the server's freshness deadline.
  - Pull to refresh always checks for the latest availability.
- **Responsiveness:** heavy work runs off the JavaScript thread, so typing and scrolling stay responsive.

## User Stories

### Browsing

1. As a member, I want to see upcoming Events in a scrollable list, so that I can discover what's happening.
2. As a member, I want the list to appear immediately when I open the app, even offline, so that I am not staring at a spinner.
3. As a member, I want a skeleton that matches the final layout on first launch with no cache, so that loading feels fast and stable.
4. As a member, I want Events grouped under headings like "Today", "This week" and "Next week", so that I can plan around time.
5. As a member, I want each row to show the Event Type, day, time, Zone and availability, so that I can judge it without opening it.
6. As a member browsing all Cities, I want each row to also show its City, so that I don't mistake one city's Event for another's.
7. As a member, I want Event Types shown with a recognisable colour and icon tile, so that I can scan the list by kind.
8. As a member, I want an Event Type the app has never seen before to still show with a sensible neutral style and a readable label, so that new kinds of gatherings are never hidden.
9. As a member, I want scrolling to stay smooth with over 1,000 Events, so that the app feels fast on my phone.
10. As a member, I want a clear empty state when nothing matches, with a way to clear filters, so that I'm never stuck.
11. As a member, I want a clear error state when there's no cache and the network fails, with a retry, so that I know what happened.

### Status Summary

12. As a member, I want a summary at the top showing the total number of Events and how many are Upcoming, Live, Past and Cancelled, so that I understand availability at a glance.
13. As a member, I want the summary to reflect where and what I'm looking at, so that the numbers match the list.
14. As a member, I want to tap a status in the summary to filter by it, so that the summary doubles as a quick filter.
15. As a member, I want an Event to count as Live while it's happening, so that I can see what's on right now.
16. As a member, I want Event Status to stay correct as time passes without a refresh, so that a finished Event doesn't keep claiming to be Upcoming.

### Search

17. As a member, I want to search by typing an Event Type, Zone, City or Country, so that I can find Events quickly.
18. As a member, I want search to ignore capitalisation, so that "PARIS" and "paris" behave the same.
19. As a member, I want search to ignore accents, so that "zurich" finds Zürich and "sao paulo" finds São Paulo.
20. As a member, I want search to tolerate small typos, so that "dinr" or "brooklin" still find results.
21. As a member, I want results to update as I type, without the keyboard lagging, so that searching feels instant.
22. As a member, I want multi-word queries such as "paris dinner" to narrow the results to Events matching both words, so that I can be specific.
23. As a member, I want to clear my search in one tap, so that I can start over.

### Filter and sort

24. As a member, I want to pick a Country and then a City, so that I see Events where I'll be.
25. As a member, I want the app to remember my last chosen City, so that I don't pick it every time.
26. As a member, I want to filter by Zone within a City, so that I can stay close to home.
27. As a member, I want to filter by one or more Event Types, so that I only see what I like.
28. As a member, I want to filter by Event Status, so that I can include Past or Cancelled Events when I want to.
29. As a member, I want to filter by date (Today, This week, This month, Any), so that I can plan for a specific window.
30. As a member, I want to show only Events with Spots Left, so that I don't waste time on Full ones.
31. As a member, I want to sort by soonest, most Spots Left or most popular, so that I can order the list by what matters to me.
32. As a member, I want to see how many filters are active and reset them all at once, so that I understand why the list looks the way it does.
33. As a member, I want filter options built from the Events that actually exist, so that I'm never offered a choice with no results.

### Availability

34. As a member, I want to see Booked out of Capacity and Spots Left on each Event, so that I know how popular it is and whether there's room.
35. As a member, I want Full Events clearly marked, so that I don't try to join them.
36. As a member, I want an Event whose Booked count is unknown to say so, rather than show a wrong number, so that I can trust what I see.
37. As a member, I want Cancelled Events clearly marked, and hidden by default, so that I don't plan around them.

### Event details

38. As a member, I want to tap an Event to see its details, so that I can decide whether to book.
39. As a member, I want the Start Time in my own time zone, plus a relative hint such as "in 3 days", so that I can plan to attend.
40. As a member, I want to see the full Location (Zone, City, Country), so that I know where it is.
41. As a member, I want to see the Event Duration the app assumes, so that I know roughly when it ends.
42. As a member, I want to go back to the list in exactly the scroll position and filters I left, so that browsing isn't interrupted.

### Sharing

43. As a member, I want to share an Event from its details through my phone's share sheet, so that I can invite a friend.
44. As a member, I want the shared message to include the Event Type, date and City as well as the link, so that my friend knows what it is before opening it.
45. As a member who receives a Shared Event Link, I want it to open that Event in the app, so that I can see it directly.
46. As a member opening a Shared Event Link on a cold start, I want the Event shown as soon as the cached or fresh catalog is ready, so that I'm not dropped on the list.
47. As a member opening a Shared Event Link for an Event that no longer exists, I want a clear "no longer available" message and a way to browse, so that a dead link isn't a dead end.
48. As a member opening a Shared Event Link to a Past or Cancelled Event, I want to see it with its status, so that I understand why I can't join.

### Freshness and refresh

49. As a member, I want to pull to refresh, so that I see the latest availability.
50. As a member, I want refresh to be quick when nothing changed, so that I'm not waiting for or paying for a full download.
51. As a member, I want the app to refresh quietly when I come back to it after a while, so that the list is current without me asking.
52. As a member, I want the app to refresh when my connection returns, so that I recover from being offline automatically.
53. As a member, I want a subtle "last updated" indication, so that I know how current the data is.
54. As a member, I want background refreshes never to make the screen stutter, so that the app feels smooth.

### Developers, maintainers and other apps

55. As a TimeLeft developer, I want the events core to run unchanged in React Native, browsers, Node and Deno, so that other apps and tools can reuse it.
56. As a developer, I want to inject the HTTP client, cache store, clock, scheduler, ingestion strategy and telemetry, so that each platform and each test can supply its own.
57. As a developer, I want data-quality problems reported as **Data Quality Issues** through an OpenTelemetry-shaped telemetry port, so that a real observability backend can be plugged in later.
58. As a developer, I want the default telemetry to be a simple logger, so that issues are visible during development with no setup.
59. As a developer, I want query and ingestion durations recorded as spans, so that we know with evidence when queries need to move off-thread.
60. As a maintainer, I want typefaces mapped to semantic typography variants in one place, so that swapping a font is a one-file change.
61. As a maintainer, I want no commercial fonts in the repo, so that we never breach a licence.
62. As a reviewer, I want visual regression snapshots of every component and screen state, so that token and UI changes show up as reviewable image diffs.
63. As a reviewer, I want to clone the repo and run the app in Expo Go on a simulator, so that evaluation needs no native build.
64. As a reviewer, I want a README covering how to run it, the decisions, trade-offs, tests, assumptions and open questions, so that I can follow the thinking.

## Implementation Decisions

### Workspace shape (ADR-0004)

- This is a pnpm workspaces monorepo with two packages: the Expo app (from the tabs template) and the platform-agnostic **events core** package.
- The core imports nothing from React Native, Expo, the DOM, Node or Deno. Platform adapters live in separate entry points of the core package, or in the app, and each depends only on its own platform.

### Events core: modules

1. **Event Catalog repository**, the single public entry point and the main test seam.
   - It is created with an injected set of ports and a configuration: endpoint URL, fallback TTL and Event Durations.
   - It exposes:
     - start and stop;
     - a subscribable state: empty, loading, ready or error; the last successful sync time; whether a revalidation is in flight; and Data Quality Issue counts;
     - a user-initiated refresh;
     - query;
     - lookup of one Event by id;
     - facet lists: Countries, then Cities, then Zones, and Event Types, each with counts.
   - It owns orchestration: read the cache, ingest, serve, schedule a revalidation, revalidate, re-ingest when the body changes.
2. **Freshness policy** (ADR-0002). A pure function from stored response metadata and the current time to "fresh until" and "how to revalidate".
   - It uses `max-age` minus `Age`, anchored on `Date`; validators are `ETag` and `Last-Modified`; a configurable TTL applies when headers are missing.
   - A user-initiated refresh revalidates immediately, conditionally.
3. **Sync scheduler** (ADR-0013). It turns platform signals (app active, network reconnect, idle) and the freshness deadline into revalidation requests. It coalesces concurrent triggers into one in-flight request.
4. **Ingestion Pipeline** (ADR-0006, ADR-0016). Pure functions over plain data:
   - parse;
   - repair or drop each record: zone name and City repaired by zone id; type trimmed and lowercased, with empty types becoming `other`; for duplicate ids the first wins; a record with no Start Time or no resolvable Location is dropped;
   - normalize;
   - pre-group by Country, then City, sorted by Start Time;
   - build the name index;
   - precompute the facet lists and the Status Summary inputs.

   It returns a columnar **Shaped Dataset**:
   - typed-array columns: Start Time, Event Duration end, Capacity, Booked (with unknown marked), Event Type, Zone, City and Country indexes, and the cancelled flag;
   - a string table of distinct names and Event ids;
   - Country and City group offsets;
   - the name index postings;
   - a Data Quality Issue tally.

   Every function is plain, with no classes, no third-party imports and no mutable module state, and carries a `'worklet'` directive.
5. **Query engine** (ADR-0017). Runs on the JavaScript thread over the Shaped Dataset.
   - It pre-filters by the selected Country or City group.
   - Search uses the name index: it folds case and accents, matches by prefix and fuzzily, ANDs across words and ORs across the names that match one word.
   - It then applies the filters, derives Event Status at query time from the clock (ADR-0005), sorts, and computes the Status Summary.
   - It returns Event indexes and the summary, never Event objects, and its contract is asynchronous so it can move into a worker.
   - It filters incrementally when a query only narrows the previous one.
6. **Event view accessors.** Read-only accessors that turn an index into a display-ready Event view: Location names, Spots Left, Full, Event Status, and Booked unknown.
7. **Telemetry** (ADR-0007). A structural subset of the OpenTelemetry API, declared by the core: a logger with severity and attributes, counters and spans. The defaults are a console logger and a no-op meter and tracer.

### Ports and adapters

| Port | React Native | Browser | Node | Deno | Tests |
|---|---|---|---|---|---|
| HTTP client: request with headers, returns status, headers and body text | fetch, with the platform HTTP cache disabled so 304s reach the core | fetch with `no-cache`; the browser HTTP cache revalidates, because CORS hides `ETag` and `Age` | fetch | fetch | scripted fake |
| Cache store: get and put of body plus metadata (ADR-0012) | expo-file-system: body file plus JSON sidecar | Cache API or IndexedDB | fs | fs | in memory |
| Ingestion strategy: run(body text) returns the Shaped Dataset (ADR-0016) | react-native-worklets Worker Runtime, Legacy Eval Mode; the body string is passed in, and the fetch stays on the JavaScript thread | Web Worker | `worker_threads` | `Worker` | inline |
| Clock and scheduler: now, timers, run-at-idle | requestIdleCallback-style idle | requestIdleCallback | setImmediate | setTimeout | fake clock |
| Lifecycle signals: app active, connectivity (ADR-0013) | AppState, NetInfo | visibilitychange, online | none | none | manual |
| Telemetry (ADR-0007) | console logger | console logger | console logger | console logger | recording fake |

### App

- **Routing** uses Expo Router from the tabs template: the discovery list, an Event details route addressed by Event id, and a deep-link scheme for Shared Event Links.
- **Wiring:** the app creates one repository at startup with the React Native adapters and provides it through React context. Screens read state through a small set of hooks over the repository's subscribable state and the query engine.
- **Responsiveness** (ADR-0017):
  - The search input is urgent. Results flow through deferred values and transitions.
  - The list is virtualized with FlashList, with memoized rows that read Event views by index and stable keys.
  - The list and filters survive navigation to details and back.
- **Styling:**
  - NativeWind, using the TimeLeft-derived design tokens.
  - Components only use semantic tokens.
  - Typography goes through semantic variants. One mapping module ties variants to font families and feeds both font loading and the theme (ADR-0010).
  - The fonts are Fixel Text (OFL) and Newsreader (OFL) standing in for Feature Deck.
  - Type styles come from the Event Type style map, with a neutral fallback (ADR-0014).
- **Platform constraint:** everything must run in Expo Go for SDK 58 (ADR-0003). That includes react-native-worklets 0.13.0, at exactly the bundled version.

### Assumptions recorded for the README

- Event Durations: dinner 3 h, drink 2 h, brunch 2 h, run 1 h, any other type 2 h.
- The server's status is ignored except for `cancelled`.
- Start Times are shown in the device time zone.
- Booked above Capacity, or Capacity 0, counts as Full.

## Testing Decisions

### Proposed seams (pending confirmation, Q1)

1. **The Event Catalog repository's public API**, the main seam.
   - Tests drive the repository through its public methods with fake ports (scripted HTTP, in-memory cache store, fake clock and scheduler, recording telemetry) and the inline ingestion strategy.
   - They assert only on observable behaviour:
     - state transitions;
     - query results and the Status Summary;
     - Event lookups;
     - what was requested over HTTP and with which validators;
     - what was cached;
     - which Data Quality Issues were reported.
   - Fixtures: a pinned copy of the real 1200-record payload, plus small hand-written payloads for each anomaly.
   - The freshness policy, Ingestion Pipeline and query engine are tested through this seam, not one by one.
2. **The UI, through Storybook stories.**
   - Every component and screen state is a story: loading skeleton, ready, empty, error, offline with a stale cache, Full, Cancelled, unknown Booked, an unknown Event Type, and a Shared Event Link that is no longer available.
   - The stories are rendered with a fake repository.
   - Playwright screenshots of the React Native Web build are compared with committed baselines, generated in one pinned Linux Docker image (ADR-0015).
   - The same stories run on-device for manual review.

### Supporting checks

These are not new behavioural seams.
- **Adapter contract suites:** one shared suite per port, run against each adapter that the platform's runner can execute. Examples: the cache store contract against in-memory and fs; the ingestion strategy contract (same input, identical Shaped Dataset) against inline, `worker_threads` and Web Worker.
- **Worklet compilation check:** the React Native Worklets Babel plugin runs over the Ingestion Pipeline module and must accept it.
- **Expo Go smoke test**, a manual or scripted checklist on a simulator: a worklet runtime starts, ingestion completes, and a Shared Event Link opens.
- **Performance guard:** a benchmark of ingestion and per-keystroke query on the pinned fixture, plus a synthetic 10k catalog, run under Node. It fails if the numbers regress past the ADR-0017 boundary scaled to the runner.

### What makes a good test here

- Test behaviour through the public API, never internals.
- Use the glossary's vocabulary in test names.
- Use the fake clock for anything time-dependent, such as Event Status transitions and freshness deadlines. No sleeps.
- Use real payload fixtures over mocks of our own modules.

### Prior art

None yet; the repo is greenfield. The benchmark harness in the Project store (`internal/search-threading-bench/`) is the starting point for the performance guard.

## Out of Scope

- Booking, payments, onboarding gates and anything that writes to the server. The details view stops at a non-functional "Book" placeholder, or none at all (Q5).
- Authentication and user accounts; the user's real location or geolocation.
- OS background fetch, MMKV, native worker modules and Worklets Bundle Mode. These are dev-build adapters for later (ADR-0003, ADR-0013, ADR-0016).
- Universal links or App Links on an https domain.
- A real OpenTelemetry SDK or exporter.
- Dark mode, which the design tokens don't define.
- Localisation beyond device time-zone formatting.
- Moving queries off the JavaScript thread, until the ADR-0017 boundary is crossed.

## Open questions / pending confirmation

### Round-3 proposed defaults

These are not yet confirmed. Each is easy to flip, and no ADR is written yet.

| # | Topic | Proposed default |
|---|---|---|
| R3-1 | Shared Event Link | An Expo Router Event details route by Event id, shared through the native share sheet with an app-scheme link (an `exp://…/--/` link in Expo Go). If the id isn't in the catalog, the screen loads, revalidates once, then shows "This event is no longer available" with a way to browse. Records dropped as Data Quality Issues behave the same way. |
| R3-2 | Default visibility | The list shows Upcoming and Live by default. Past and Cancelled appear only when chosen in the status filter. A Shared Event Link always opens its Event, whatever its status. |
| R3-3 | Filters and sort | Country then City (defaults to all Cities, last choice remembered); Zone (multi-select, within the City); Event Type (multi-select, from the data); Event Status (multi-select); date (Today, This week, This month, Any); a "Spots Left" toggle. Sort by soonest (default), most Spots Left, or most popular (Booked divided by Capacity). |
| R3-4 | Grouping | Sections by relative time ("Today", "This week", "Next week", "In 2 weeks", then month names). When all Cities are shown, each row shows its City. |
| R3-5 | Status Summary scope | Counts the current Location, search and filters, excluding the status filter itself, so the status chips act as facet counts. |
| R3-6 | Name matcher | A small hand-written matcher in the core (case and accent folding, prefix, Damerau-Levenshtein within 1–2 edits over the distinct names), replacing MiniSearch. That drops a dependency and lets the name index be built inside the ingestion worker. |

### Questions raised by this spec

- **Q1 – Test seams:** two seams, the repository public API and the Storybook stories with visual regression, plus supporting contract checks. Recommended: yes.
- **Q2 – Web as a target:** React Native Web must build for visual regression anyway. Is web a supported runtime for reviewers, or only a test surface? Recommended: test surface only, with the Web Worker adapter built and contract-tested, and no web polish.
- **Q3 – Deno:** ship and test a Deno adapter set now, or keep the core Deno-compatible and prove it by running the core suite under Deno with the inline strategy? Recommended: the latter.
- **Q4 – Event details presentation:** a route presented as a modal bottom sheet, like the TimeLeft app, or a pushed full screen? Recommended: a route presented as a form sheet, which keeps deep links simple and matches the observed UX.
- **Q5 – "Book" call to action:** show a disabled or placeholder Book button on Event details, or omit it? Recommended: show it disabled, labelled "Booking coming soon", so the screen reads as complete without implying a working feature.

## Further Notes

- **Data quality in the current payload:** 1200 records; 8 dropped (3 with no date, 4 with no zone, 1 duplicate id); several repaired. Expect the README's "ambiguities" section to cite these.
- **The brief vs the data:** the brief's example type `Coffee` doesn't appear in the data, and the brief names a Live status the server never sends. Both are handled by ADR-0014 and ADR-0005.
- **Deliverable reminders from the brief:** keep the git history; include the raw AI conversation export; the README must cover how to run it, decisions and trade-offs, testing rationale, improvements with more time, and ambiguities.
