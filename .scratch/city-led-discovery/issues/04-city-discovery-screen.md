Type: task
Status: ready-for-agent
Blocked by: 02, 03

# City discovery screen

Replace the current discovery controls with a City-scoped discovery view: selected City in the header, horizontally scrollable alphabetized multi-select Event Type pills, Happening Soon rail and complete grouped list. Remove the Status Summary and every non-Event-Type discovery filter.

## Acceptance criteria

- Header City opens Find city deliberately.
- Type selection updates rail and list with OR semantics and stable pill counts.
- The complete list keeps rail Events and shows only Upcoming and Live results.
- Empty state provides separate clear-search and clear-type actions without losing City Selection.
- Fresh normal discovery clears ephemeral refinements; detail sheet round trips preserve search, types and scroll position.
- Add discovery visual stories/baselines for all states named in the spec.

## Comments

- The City discovery implementation is included in the integration merge. An iOS simulator check confirmed that Event Type selection and scroll position survive an Event detail round trip.
- A dedicated visual story for the detail-sheet round trip remains pending.

