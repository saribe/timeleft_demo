Type: task
Status: ready-for-agent
Blocked by: 05

# City-led discovery integration and regression proof

Run the complete repository, application and visual-regression suites against the integrated City-led discovery flow. Repair integration defects and update committed visual baselines that are intentionally changed by the finished flow.

## Acceptance criteria

- All repository tests, relevant UI tests and visual regression stories pass.
- Visual coverage includes Find city and discovery states required by the spec, including changed City and detail-sheet round trip.
- No removed discovery control or Status Summary remains reachable through normal discovery.
- Document the exact verification commands and results in this ticket’s comments.

## Comments

- `pnpm check` passed on the resolved integration merge, including 85 visual checks and the City-scoped benchmark.
- `pnpm --dir .worktrees/city-led-discovery-integration/apps/mobile exec expo start --offline --port 8089` launched the integration app in Expo Go on iOS. The user confirmed that Event Type selection and scroll position survive an Event detail round trip.
- The dedicated detail-sheet round-trip visual story and native warm/cold Shared Event Link smoke checks remain pending.

