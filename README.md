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

### Shared Event Link smoke checklist

1. Open an Event, tap **Share Event**, and copy its generated `exp://…/--/events/<id>` link.
2. With Expo Go already open, open that link and confirm its Event details sheet appears.
3. Force-quit Expo Go, open the same link, and confirm the details sheet appears after the cached or fresh Event Catalog loads.

## Design tokens

The app is styled with NativeWind from the TimeLeft-derived design tokens, in `apps/mobile/theme/`:

- `colors.ts`: the semantic colour roles. Tailwind's default palette is replaced, so only these roles exist as classes (`bg-canvas`, `text-content-secondary`, …).
- `typography.ts`: the only module that names typefaces (ADR-0010). It maps each typography variant to a font family and feeds both font loading and the `type-*` classes (`type-title-screen`, `type-body-strong`, …). To swap a typeface, edit this file and add the font asset. The fonts are Fixel Text and Newsreader, both SIL OFL; Feature Deck is commercial and is not shipped.
- `event-types.ts`: the Event Type style map (ADR-0014). Known types get their category tile and glyph; any other type gets a neutral style and a title-cased label.

Lint fails if a component or screen names a font family or a raw colour.

## Checks

One command runs typecheck, lint, the tests and the visual regression tests:

```sh
pnpm check
```

It fails on any screenshot diff or performance regression. The individual steps are `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:visual` and `pnpm bench`.

### Performance guard (ADR-0017)

`pnpm bench` runs the real Event Catalog API under Node against the pinned 1,200-Event fixture and a deterministic synthetic 10,000-Event catalog. It reports p50 and p95 for ingestion and every search/filter/sort/Status Summary keystroke. The command is part of `pnpm check`.

The guard normalizes p95 values against a fixed CPU calibration loop before comparing them with a committed baseline. That makes the failure boundary scale with the CI runner instead of asserting raw wall-clock timings. The limits retain a 3× margin over the recorded baseline to avoid noisy failures; they are a regression signal, not a substitute for device measurements.

Move queries off the JavaScript thread when a reference low-end device has more than about 5,000 Events, query p95 above 8 ms, or a step that cannot be sliced below 50 ms. Query and ingestion telemetry spans supply the device evidence for that decision.

### Visual regression (ADR-0015)

Every Storybook story in `apps/mobile/components/**/*.stories.tsx` is rendered through React Native Web and compared with its baseline in `apps/mobile/visual/__screenshots__/`. Baselines are only valid when produced inside the pinned Docker image (`apps/mobile/visual/Dockerfile`), so both checking and updating run there:

```sh
pnpm test:visual          # compare against the committed baselines
pnpm test:visual:update   # regenerate baselines after an intended UI change
```

Diffs land in `apps/mobile/test-results/`. To browse the stories locally, run `pnpm --filter mobile storybook:web`.
