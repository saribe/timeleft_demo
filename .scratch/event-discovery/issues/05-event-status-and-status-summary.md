# 05: Event Status, Status Summary and default visibility

**What to build:** A member sees each Event as Upcoming, Live, Past or Cancelled. Status is derived from the Start Time plus an assumed Event Duration per type (dinner 3 h, drink 2 h, brunch 2 h, run 1 h, otherwise 2 h). The server status is honoured only for cancelled (ADR-0005). Status updates as time passes, without a refresh. At the top of the screen, a Status Summary shows the total and the count per Event Status for the current Selection, ignoring the status filter. Tapping a status chip toggles that status filter. By default the list shows only Upcoming and Live Events.

**Blocked by:** 03

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Repository tests using a fake clock cover the transitions from Upcoming to Live to Past at the Event Duration boundary, and show that Cancelled overrides them.
- [ ] The Status Summary counts are asserted for the real fixture at a fixed now, and the counts ignore the status filter.
- [ ] By default only Upcoming and Live Events are listed. Toggling a status chip changes the list and keeps the summary's facet counts.
- [ ] Stories with baselines exist for the Status Summary, a Live row and a Cancelled row.
