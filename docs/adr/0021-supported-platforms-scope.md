# The app ships on iOS and Android through Expo Go; web and Deno only prove portability

Platform support is scoped as follows:

- **iOS and Android, through Expo Go,** are the only shipping targets of the app (ADR-0003).
- **React Native Web is a test surface only.** It exists so the visual regression tests can render the Storybook stories (ADR-0015). It gets no web-specific polish, and reviewers are not asked to use it. The browser adapters, including the Web Worker ingestion strategy, are still built and pass their contract suites (ADR-0020), so the core is proven to work in browsers.
- **Deno** support for the core is proven by running the core's test suite under Deno with the inline ingestion strategy. There is no full set of Deno adapters yet.

## Considered Options

- **Polishing the web build as a third deliverable**: it would add layout and input work outside the brief.
- **A full Deno adapter set**: `Worker` and fs adapters with no consumer yet. The ports make them straightforward to add when another app needs them.
