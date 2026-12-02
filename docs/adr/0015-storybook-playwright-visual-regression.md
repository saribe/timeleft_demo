# Visual regression runs on Storybook stories rendered through React Native Web

To meet ADR-0011, every component and screen state is a Storybook story. Playwright's `toHaveScreenshot` captures each story from a Storybook build rendered through React Native Web and NativeWind's web output, and compares it with baselines committed to the repo. Baselines are generated and checked only inside one pinned Linux Docker image, so font rasterization and antialiasing don't vary between machines. On-device Storybook (`@storybook/react-native`) renders the same stories for manual review, and a native smoke check is optional later work.

## Considered Options

- **react-native-owl**: real simulator pixels, but it needs a native build, which conflicts with ADR-0003, and it is barely maintained.
- **Maestro screenshot flows**: native, but slow, flaky for pixel diffs, and they need simulators in CI.

## Consequences

The baselines show web rendering, not iOS or Android pixels. That is enough to catch token, layout and typography regressions, but not platform-specific rendering bugs.
