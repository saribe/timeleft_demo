Type: task
Status: resolved

# Country-qualified City Selection, catalog and persistence

Build the core City Selection domain at the Event Catalog repository seam. Derive selectable Country-qualified Cities from all retained Events, including City Event Counts across every Event Status; support duplicate City names, flags and conditional country disambiguation data. Add the City finder’s case/accent-insensitive City-or-Country prefix/substring matching and Country expansion.

Persist and restore a qualified City Selection through the existing preference boundary. Clear invalid saved selections after catalog refresh; it must never degrade to all-Cities. Cover the behavior using real retained-catalog fixtures, fake clock and fixed time zone.

## Acceptance criteria

- City identity contains Country plus City, and only catalog-backed Cities are selectable.
- Counts include retained Past and Cancelled Events.
- Finding searches City and Country names, de-duplicates City/Country matches, and supports the pinned-selection ordering contract.
- Preferences round-trip an exact qualified selection and clear when absent from a refreshed catalog.

## Comments

- Resolved on `city-led-discovery/integration` at `07571edf47517737420c8ae796ccbe445cb433d7`.
- Verification passed: `pnpm typecheck`, `pnpm lint`, `pnpm test`.

