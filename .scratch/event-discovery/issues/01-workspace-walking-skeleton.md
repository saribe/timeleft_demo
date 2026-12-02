# 01: Workspace walking skeleton

**What to build:** A reviewer can clone the repo, install once, and open the Expo tabs app in Expo Go on a simulator. The discovery tab renders a placeholder that reads a value from the events core package. The skeleton includes the pnpm workspaces monorepo (ADR-0004), the platform-agnostic core with its Node test runner, and the visual regression harness: Storybook stories rendered through React Native Web, captured by Playwright, with baselines generated in a pinned Linux Docker image (ADR-0015). It also includes a single command that runs every check.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] The app starts in Expo Go for SDK 58 from a fresh clone, with no prebuild and no custom native modules (ADR-0003).
- [ ] The core package's package metadata and lint rules forbid imports from React Native, Expo, the DOM, Node or Deno (ADR-0001).
- [ ] One core test runs under Node, and one story has a committed screenshot baseline produced inside the Docker image.
- [ ] One documented command runs typecheck, lint, the core tests and the visual regression tests, and fails on a screenshot diff.
