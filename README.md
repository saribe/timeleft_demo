# TimeLeft: Event discovery

A pnpm workspaces monorepo (ADR-0004):

- `apps/mobile`: the Expo app (SDK 58, Expo Go compatible, ADR-0003).
- `packages/events-core`: the platform-agnostic events core (ADR-0001). Its lint rules forbid imports from React Native, Expo, React, the DOM, Node and Deno.

## Prerequisites

- Node 24 or newer
- pnpm 10 (`npm install -g pnpm@10.21.0`)
- Docker, for the visual regression tests
- Expo Go on an iOS simulator or Android emulator

## Run the app

```sh
pnpm install
pnpm --filter mobile start
```

Then press `i` (iOS simulator) or `a` (Android emulator) to open the app in Expo Go.

## Checks

One command runs typecheck, lint, the core tests and the visual regression tests:

```sh
pnpm check
```

It fails on any screenshot diff. The individual steps are `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm test:visual`.

### Visual regression (ADR-0015)

Every Storybook story in `apps/mobile/components/**/*.stories.tsx` is rendered through React Native Web and compared with its baseline in `apps/mobile/visual/__screenshots__/`. Baselines are only valid when produced inside the pinned Docker image (`apps/mobile/visual/Dockerfile`), so both checking and updating run there:

```sh
pnpm test:visual          # compare against the committed baselines
pnpm test:visual:update   # regenerate baselines after an intended UI change
```

Diffs land in `apps/mobile/test-results/`. To browse the stories locally, run `pnpm --filter mobile storybook:web`.
