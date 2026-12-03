Type: task
Status: resolved
Blocked by: 01

# City-scoped discovery query and time-derived results

Simplify the Event Catalog selection contract to a mandatory City Selection, multi-select Event Type and retained discovery search. Remove Country, City, Zone, status, date, availability and sort controls from the discovery selection contract.

Expose City-scoped visible Upcoming/Live Events, Event Type facets with stable City-wide counts, OR type filtering and asynchronous incremental search over Event Type and Zone. Derive the 72-hour Upcoming-only Happening Soon subset and the locale/time-zone-aware grouped main list; omit empty rails and groups.

## Acceptance criteria

- Search cannot widen the selected City; existing case/accent/typo/multi-word AND semantics remain.
- Facet counts ignore search and selected types; unknown types retain the neutral fallback.
- Happening Soon includes only Upcoming Events with Start Time inside the rolling 72-hour window, while its Events remain in the grouped list.
- Group headings and week boundaries use the device clock, time zone and locale week convention.
- Repository seam coverage proves all behavior and boundaries.

## Comments

- Resolved on `city-led-discovery/integration` at `fb64b1b749e0c3fa78c0d42acf20aea6eca5baa9`.
- Verification passed: `pnpm typecheck`, core lint and core suite (112 tests).

