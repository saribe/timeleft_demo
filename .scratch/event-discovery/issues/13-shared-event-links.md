# 13: Share an Event and open a Shared Event Link

**What to build:** A member shares an Event from its details through the native share sheet. The shared text names the Event Type, date and City, and includes a Shared Event Link built with Linking.createURL, which is the app scheme in builds and an exp:// link in Expo Go (ADR-0018). Opening a link goes straight to that Event's details, including on a cold start, where details wait for the cached or fresh dataset. An unknown id forces one revalidation, then shows "This event is no longer available" with a way to browse. That covers Events dropped as Data Quality Issues and Events removed from the catalog. A link opens its Event whatever its Event Status.

**Blocked by:** 06, 12

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Repository tests show that lookup of an unknown id triggers exactly one revalidation, then resolves to not found. They also show that a duplicate id resolves to the first record.
- [ ] In Expo Go, an exp:// link opens the details on both a warm and a cold start, following a documented smoke checklist.
- [ ] A story with a baseline exists for the no-longer-available state.

## Comments

- Implemented Shared Event Links: native share text uses `Linking.createURL`, missing ids cause one repository revalidation before the unavailable browse path, and direct lookup continues to include Past and Cancelled Events. Added the Expo Go warm/cold-start smoke checklist and refreshed Event Details visual baselines.
- Accepted locally: `pnpm check` passes. The native Expo Go checklist is documented but was not run in a simulator during this change.
