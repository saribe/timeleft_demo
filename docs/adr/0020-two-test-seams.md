# Behaviour is tested at two seams: the repository API and Storybook stories

Behavioural tests target only two seams:

1. **The Event Catalog repository's public API.** Tests run under Node with fake ports: scripted HTTP, in-memory cache store, fake clock and scheduler, and recording telemetry. They use the inline ingestion strategy and real payload fixtures.
2. **The UI through Storybook stories,** rendered with a fake repository and checked by Playwright screenshot comparison (ADR-0015).

The freshness policy, the Ingestion Pipeline, the query engine and the name matcher are tested through the first seam, not module by module. Their internals can then be reshaped, for example moved into a worker, without rewriting tests. Each port also has a shared contract suite run against every adapter that the runner can execute. Those suites check substitutability, not product behaviour.

## Considered Options

- **Unit tests per core module**: faster to localize failures, but they pin internal boundaries that ADR-0016 and ADR-0017 expect to move.
- **End-to-end tests on a simulator** (Maestro or Detox): highest fidelity, but slow and flaky, and they need native tooling. A short manual Expo Go smoke checklist covers the native-only risks.
