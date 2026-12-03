Type: task
Status: resolved
Blocked by: 01

# Find city selection flow

Implement Find city as the dedicated City Selection screen. It must support transient draft selection and explicit confirmation, show catalog-derived City rows with flags and conditional duplicate-name country labels, and render saved City Selection pinned above otherwise alphabetical results when appropriate.

## Acceptance criteria

- No saved selection has no pinned placeholder, no selected radio control, and disabled Confirm.
- Querying limits the pinned City to matching results and uses the City finder behavior from ticket 01.
- Leaving without Confirm preserves the persisted City Selection and discovery state.
- Confirm persists the qualified selection, clears discovery search and Event Type selections, returns discovery to the top, and starts City browsing cleanly.
- Add Find city visual stories/baselines for initial, pinned, filtered, Country-expanded, duplicate-name and disabled-confirm states.

## Comments

- Resolved on `city-led-discovery/integration` at `4155dc6d87ece3ed457c7c98740f8efa9ca0f88b`.
- Verification passed: mobile typecheck, lint, 21 mobile tests and 71 visual checks.

