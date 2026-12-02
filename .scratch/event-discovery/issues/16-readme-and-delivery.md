# 16: README and delivery package

**What to build:** A reviewer can run, understand and evaluate the submission. The README covers:
- how to run the app, its tests and the visual regression baselines in Docker;
- the decisions and trade-offs, linking the ADRs;
- what was tested and why, and what would be added with more time (ADR-0020);
- improvements with more time;
- the assumptions (Event Durations, server status ignored except cancelled, device time zone, Full rules);
- the ambiguities found in the brief, such as the Coffee example type versus the data, Live never being sent, dirty records and the browser CORS limits.

The git history is preserved, and the raw AI conversation export has a documented place in the repo.

**Blocked by:** 01–15 (all)

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] Every README section the brief requires is present and accurate against the code.
- [x] Following the README from a fresh clone runs the automated checks; Expo Go simulator validation is explicitly documented as manual and unrun here.
- [x] The location of the AI conversation export is documented.

## Comments

- 2026-12-02T19:45:00Z — README updated with executable setup/check commands,
  Docker visual-baseline instructions, ADR-linked decisions and trade-offs,
  testing rationale, assumptions, ambiguities, manual Expo Go limitations,
  improvements with more time, and the separately supplied raw AI export path.
  Status unchanged: `ready-for-agent`.
- 2026-12-02T20:10:00Z — Review fix clarified that automated checks do not
  prove Expo Go simulator behavior; those checks remain documented manual
  limitations. Status unchanged: `ready-for-agent`.
