# 10: Filter by Location, Zone, type, status, date and availability, and sort

**What to build:** A member narrows the list. They pick a Country and then a City, which defaults to all Cities and is remembered on the device. Within that City they can pick Zones (multi-select), and they can pick Event Types (from the data), Event Statuses, a date window (Today, This week, This month, Any) and a "Spots Left" toggle. They sort by soonest (the default), most Spots Left or most popular (Booked divided by Capacity, with unknown last). Filter options come only from Events present in the data. The active filter count is shown, and one action resets everything. Queries pre-filter by the Country and City groups.

**Blocked by:** 05

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Repository tests cover each filter, the combinations, each sort with its tie-break on Start Time, the facet option counts and a reset, all with a fake clock.
- [ ] The chosen City persists across app restarts.
- [ ] The Status Summary reflects the current Selection.
- [ ] Stories with baselines exist for the filter sheet, the chips, the active-count badge and the empty result with reset.
