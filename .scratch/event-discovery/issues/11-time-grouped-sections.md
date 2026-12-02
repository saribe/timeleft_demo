# 11: Group the list by relative time

**What to build:** The list is sectioned under "Today", "This week", "Next week", "In 2 weeks", then month names. Sections are computed from the device clock and time zone. When all Cities are shown, each row also shows its City.

**Blocked by:** 10

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Repository or view-model tests with a fake clock and a fixed time zone assert section boundaries, including the week edge, month names and an empty section that is omitted.
- [ ] Rows show their City only when all Cities are shown.
- [ ] Stories with baselines exist for the sectioned list in single-City and all-Cities modes.
