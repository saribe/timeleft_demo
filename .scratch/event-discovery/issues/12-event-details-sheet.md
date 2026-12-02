# 12: Event details as a form sheet

**What to build:** Tapping an Event opens its details in a bottom form sheet, using an Expo Router route addressed only by Event id. The details show the Event Type, the Start Time in the member's time zone with a relative hint, the assumed Event Duration, the full Location, Booked out of Capacity, Spots Left or Full or unknown availability, and the Event Status. The sheet ends with a disabled "Booking coming soon" call to action. Closing it returns to the list with its scroll position and filters intact.

**Blocked by:** 05

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] The route renders from an Event id alone, using the repository's lookup.
- [ ] The list's scroll position and Selection survive opening and closing details, checked on a simulator and through component tests against a fake repository.
- [x] Stories with baselines exist for details in the Upcoming, Live, Past, Cancelled, Full and unknown-availability states.

## Comments

### 2026-12-02

Implemented the Event details form-sheet route, repository lookup, disabled booking CTA, and committed Storybook visual baselines. `pnpm check` passed. Status remains `ready-for-agent`; simulator validation and a component-level navigation/scroll-retention test remain open.
