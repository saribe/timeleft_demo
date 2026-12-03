# City-led event discovery

Status: ready-for-agent

## Problem Statement

Members need to choose where they want to discover Events before browsing. The current discovery controls mix Country, City and unrelated filters into one view, making it hard to find a destination and obscuring the most relevant Events. Members need a dedicated City Selection flow and a simpler City-scoped discovery screen that highlights imminent Events, supports search and Event Type refinement, and remains correct when Cities share a name.

## Solution

Discovery starts with a mandatory Find city screen when no City Selection is saved. It lists every City represented by retained catalog Events, lets members search City and Country names, and commits one City Selection only after confirmation. The saved selection is identified by Country and City, persists across restarts, and can be changed from the discovery header.

The City discovery screen shows the selected City, a multi-select row of data-driven Event Type pills with counts, a retained text search, a Happening Soon rail for Upcoming Events in the next 72 hours, and a complete time-grouped list of Upcoming and Live Events. All other current discovery filters and the Status Summary are removed.

## User Stories

1. As a member with no saved City Selection, I want Find city to open before discovery, so that I must choose where to browse.
2. As a member with a saved City Selection, I want discovery to open directly for that City, so that I can resume browsing quickly.
3. As a member, I want to see one selectable row per City with its City Event Count, so that I can judge the catalog available at a destination.
4. As a member, I want a City Event Count to include every retained catalog Event regardless of Event Status, so that the count means Events in that City rather than events currently visible.
5. As a member, I want my saved City pinned above the alphabetical City list when Find city opens without a query, so that I can recognize my current destination.
6. As a member with no saved City Selection, I want no reserved pinned-row space, selected radio control, or enabled Confirm action, so that the first-use state is clear.
7. As a member, I want Cities other than the pinned City sorted alphabetically, so that I can scan the full list predictably.
8. As a member, I want to search City names without regard to case or accents, so that spelling style does not prevent a result.
9. As a member, I want to search Country names without regard to case or accents, so that I can find every City in a Country without a Country picker.
10. As a member, I want City search to match prefixes and substrings of City and Country names, so that a partial query such as `Port` can find Portugal and its Cities.
11. As a member, I want a Country match to expand to every matching Country's Cities, so that a Country query is useful despite City-only selection.
12. As a member, I want duplicate results removed when a City and its Country both match, so that each City appears once.
13. As a member, I want the pinned City to remain above results only when it matches my query, so that search results are honest.
14. As a member, I want each City row to show its Country flag, so that similarly named destinations are easier to tell apart.
15. As a member, I want a Country name shown only when duplicate City names require disambiguation, so that the list remains compact by default.
16. As a member, I want only Cities with at least one retained catalog Event to be selectable, so that I do not choose an empty destination.
17. As a member, I want to make a draft City Selection and confirm it explicitly, so that an accidental tap does not change discovery.
18. As a member changing Cities, I want leaving Find city without Confirm to preserve my previous City Selection and discovery state, so that cancellation is safe.
19. As a member, I want confirming a City to clear the discovery search and Event Type selections and return the list to its top, so that City-specific browsing starts cleanly.
20. As a member, I want the confirmed City Selection remembered across app restarts, so that I do not need to select it every time.
21. As a member whose saved City no longer exists in the refreshed catalog, I want it cleared and Find city required again, so that discovery never silently broadens to all Cities.
22. As a member, I want to open Find city from the City name in the discovery header, so that I can change destination deliberately.
23. As a member, I want discovery to show a horizontal Happening Soon rail, so that Events beginning in the next 72 hours are easy to notice.
24. As a member, I want Happening Soon to contain only Upcoming Events whose Start Time is within the next rolling 72 hours, so that the label has a precise meaning.
25. As a member, I want the complete main list to retain those imminent Events as well as other visible Events, so that the rail promotes Events without making the list incomplete.
26. As a member, I want the main list to show Upcoming and Live Events grouped by Today, This week, Next week, In 2 weeks, and then month names, so that I can plan around time.
27. As a member, I want section boundaries calculated using my device time zone and locale-defined week start, so that labels match my calendar.
28. As a member, I want empty Happening Soon and timeframe sections omitted, so that the screen contains only useful content.
29. As a member, I want Event Type pills only for Event Types that have visible discovery Events in my selected City, so that no pill represents an unavailable option.
30. As a member, I want Event Type pills alphabetized, horizontally scrollable, and able to select multiple types, so that an open-ended Event Type vocabulary stays easy to browse.
31. As a member, I want selecting multiple Event Types to use OR semantics, so that selecting Drinks and Dinner shows either type.
32. As a member, I want each Event Type pill to display its stable City-wide visible-discovery count, so that counts do not shift because I select another type or enter search text.
33. As a member, I want Event Type filtering to update both Happening Soon and the complete grouped list, so that every part of the screen reflects my selection.
34. As a member, I want Event Type selections to reset on a fresh entry to discovery, so that temporary browse choices do not become a durable preference.
35. As a member opening an Event detail sheet and returning, I want my search text, Event Type selections, and scroll position preserved, so that inspecting an Event does not interrupt browsing.
36. As a member, I want the retained discovery search to match Event Type and Zone only within my selected City, so that it refines Events rather than changing destination.
37. As a member, I want discovery search to retain its existing case-, accent-, and typo-tolerant matching and multi-word AND behavior, so that it remains quick and forgiving.
38. As a member with no matching Events after search and Event Type filtering, I want one empty state with separate actions to clear search and Event Type filters, so that I can recover without losing my City Selection.
39. As a member opening a Shared Event Link with no saved City Selection, I want that Event to open directly, so that sharing works for new members.
40. As a member leaving a Shared Event Link without a saved City Selection, I want Find city to be required before normal discovery, so that City-scoped browsing remains mandatory.

## Implementation Decisions

- City Selection is mandatory for normal discovery. There is no all-Cities mode, Country picker, automatic geolocation, or inferred default in this scope.
- A City Selection is a Country-qualified City identity, not a City display-name string. The persisted preference stores enough information to restore the exact City even when City names duplicate across Countries.
- The City list is derived from the retained Event Catalog. Each City Event Count is calculated from all retained Events, including Past and Cancelled Events.
- Find city has a transient draft selection. Persistence and navigation to discovery occur only after Confirm; cancelling leaves the stored selection unchanged.
- City finding uses case- and accent-insensitive prefix-or-substring matching over City and Country names. A Country name match contributes all Cities in that Country. The result has no duplicates, remains alphabetized after a matching pinned City, and does not use the Event name matcher or typo tolerance.
- Duplicate City names are disambiguated by Country name. Country flag is shown on every City row, but Country name is conditional.
- A missing or invalid persisted City Selection is cleared rather than treated as all Cities. Normal discovery then routes to Find city.
- City confirmation clears ephemeral discovery search and Event Type selections, starts at the top, then persists the qualified City Selection. A fresh discovery entry also resets those ephemeral refinements; Event detail navigation preserves them.
- The existing query engine remains the source of Event selection and time-aware Event Status. It is simplified to City Selection, Event Type multi-select, and search; Zone, Event Status, date, availability, sort, Country, and City filter controls are removed from the discovery interface and selection contract.
- Normal discovery displays Upcoming and Live Events. Happening Soon is a derived, rolling 72-hour subset containing Upcoming Events only. Its Events also remain in the complete grouped list.
- Relative-time grouping remains based on the device clock, time zone, and locale week convention. Existing group headings and omission of empty groups remain in effect.
- The type facet is scoped to the selected City’s visible discovery Events. Its counts ignore the current search text and Event Type selections. It remains data-driven and preserves the neutral fallback for unknown Event Types.
- Discovery text search remains asynchronous and incremental, but searches Event Type and Zone names only after City Selection.
- The Status Summary is removed rather than retained as a non-interactive control.
- Shared Event Links remain direct Event routes and are the sole exception to the prerequisite City Selection. On exit to regular discovery without a saved selection, the member must choose a City.
- Future use of geolocation is explicitly deferred. It may later propose a City Selection but must not alter the current persistence, confirmation, or no-selection behavior without a separate decision.

## Testing Decisions

- Test behavior through the existing Event Catalog repository seam with its real retained-catalog fixtures, fake clock, and fixed time zone. Do not test internal indexes, component state, or sorting helpers directly.
- Extend repository coverage for Country-qualified City Selection, duplicate City names, City Event Counts across Event Statuses, City-only availability, City and Country finding expansion, case/accent-insensitive prefix and substring matching, and invalid persisted City removal.
- Extend repository coverage for City-scoped Event Type facets and stable counts, OR type selection, City-scoped type/Zone search, Happening Soon's rolling 72-hour Upcoming-only boundary, duplication between the rail and grouped list, locale week edges, and omission of empty sections.
- Test City persistence through the existing city-preference boundary: a qualified City is written, restored, rejected when absent after refresh, and never degrades to all-Cities.
- Continue testing search through the Event Catalog repository seam with the existing case, accent, typo, and multi-word cases, while adding proof that discovery search cannot widen the selected City.
- Update visual-regression stories and committed baselines for Find city: no saved City, saved City pinned, filtered City results, Country-expanded results, duplicate City names, and a disabled Confirm action.
- Update visual-regression stories and committed baselines for discovery: Happening Soon with its grouped-list duplicate, no imminent Events, multi-selected Event Type pills and counts, filtered sections, no results with each recovery action, changed City, and preserved detail-sheet round trip.
- The catalog fixture already used by the repository and visual test harness remains the primary data source. No synthetic replacement catalog is required except focused edge-case fixtures.

## Out of Scope

- Geolocation, location permission prompts, and automatic City Selection.
- A Country browsing level or all-Cities browsing mode.
- Any filters other than Event Type on normal discovery, including Zone, Event Status, date, availability, and sorting controls.
- Booking, payments, Event catalog writes, and changes to Event details beyond preserving the existing return path.
- Changing the Shared Event Link format or its direct Event lookup behavior.
- Localizing City names, Country labels, or interface copy beyond existing device formatting.

## Further Notes

- Find city replaces the current Country-and-City discovery filter controls; it is not another filter sheet.
- Country remains part of the domain model and City identity even though it is not a navigation level.
- The existing Event Catalog is the source of City membership and counts. A separate authoritative City directory is not introduced.
- The City Selection requirement applies only to normal discovery. Shared Event Links retain their direct-open behavior.
