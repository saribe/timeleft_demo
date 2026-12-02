# One pnpm workspaces monorepo: `apps/mobile` and `packages/events-core`

The repo is a pnpm workspaces monorepo. `apps/mobile` is the Expo tabs template. `packages/events-core` is the platform-agnostic core from ADR-0001. Making the core a real package with its own `package.json`, build and tests enforces the no-React-Native-imports boundary mechanically, instead of leaving it to convention inside one app. It also lets the core's tests run under plain Node.

## Considered Options

- **A single Expo app with a `src/core` folder**: simpler Metro setup, but nothing stops the core from importing React Native.
- **npm, Yarn or Bun workspaces**: all are supported by Expo. pnpm was picked for its strict dependency isolation, which catches undeclared imports in the core.
