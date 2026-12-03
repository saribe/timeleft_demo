Type: task
Status: ready-for-agent
Blocked by: 01, 03, 04

# Discovery prerequisite routing and Shared Event Links

Wire navigation so normal discovery requires a valid persisted City Selection and opens Find city otherwise. Support changing selection through the discovery header while preserving cancellation safety and confirmed reset behavior. Preserve direct Shared Event Link routing as the sole prerequisite exception.

## Acceptance criteria

- Saved valid selection opens normal discovery directly across app restart.
- Missing or catalog-invalid selection clears and opens Find city; normal browsing never broadens to all Cities.
- A Shared Event Link opens its Event directly without a City Selection.
- Leaving a Shared Event Link with no saved selection requires Find city before normal discovery.
- Detail return behavior remains intact.

## Comments

- Routing changes are included in the integration merge. A browser navigation check for the Shared Event Link passed before the optional browser navigation suite was dropped.
- Native warm and cold Shared Event Link smoke checks remain pending.

