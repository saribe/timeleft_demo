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

One command runs the automated typecheck, lint, unit tests, portability suites,
visual regression tests and benchmark:

```sh
pnpm check
```

It fails on any screenshot diff or performance regression. The individual
automated steps are `pnpm typecheck`, `pnpm lint`, `pnpm test`,
`pnpm test:deno`, `pnpm test:browser`, `pnpm test:visual` and `pnpm bench`.

### Performance guard (ADR-0017)

The benchmark is a repeatable performance check, not a correctness test: it measures how long the real Event Catalog API takes to ingest and query representative catalogs. `pnpm bench` runs it under Node against the pinned 1,200-Event fixture and a deterministic synthetic 10,000-Event catalog. It reports p50 (typical) and p95 (slower-tail) timings for ingestion and City-scoped discovery queries, including populated lists, Event Type and Zone searches, and empty results. The command is part of `pnpm check`.

The guard normalizes p95 values against a fixed CPU calibration loop before comparing them with a committed baseline. That makes the failure boundary scale with the CI runner instead of asserting raw wall-clock timings. The limits retain a 3× margin over the recorded baseline to avoid noisy failures; they are a regression signal, not a substitute for device measurements.

Move queries off the JavaScript thread when a reference low-end device has more than about 5,000 Events, query p95 above 8 ms, or a step that cannot be sliced below 50 ms. Query and ingestion telemetry spans supply the device evidence for that decision.

### Visual regression (ADR-0015)

Every Storybook story in `apps/mobile/components/**/*.stories.tsx` is rendered through React Native Web and compared with its baseline in the [committed VRT screenshots](apps/mobile/visual/__screenshots__/). Baselines are only valid when produced inside the pinned Docker image (`apps/mobile/visual/Dockerfile`), so both checking and updating run there:

```sh
pnpm test:visual          # compare against the committed baselines
pnpm test:visual:update   # regenerate baselines after an intended UI change
```

Diffs land in `apps/mobile/test-results/`. To browse the stories locally, run `pnpm --filter mobile storybook:web`.

## Behavior, assumptions and trade-offs

The Event Catalog core owns fetching, caching, ingestion, querying and
freshness. Ports are injected so it runs unchanged in the Expo app, Node,
browser tests and Deno tests (ADR-[0001](docs/adr/0001-platform-agnostic-core-with-injected-ports.md)).
The cache keeps the raw response and HTTP metadata, then rebuilds the shaped
dataset on load (ADR-[0008](docs/adr/0008-cache-raw-body-renormalize-on-load.md)).

- Discovery requires a Country-qualified City and shows its Upcoming and Live
  Events. Event Type selections and search refine that City; direct Event
  lookup and the City catalog do not require a Selection.
- Status is derived from the device clock, Start Time and the assumed duration;
  only `cancelled` is honored from the server
  (ADR-[0005](docs/adr/0005-event-status-derived-from-time.md)).
- Durations are dinner 3 hours, drink 2 hours, brunch 2 hours, run 1 hour and
  2 hours for every other type. Start Times use the device time zone.
- Capacity 0 or Booked greater than Capacity means Full. A null Booked value
  remains unknown. Duplicate ids keep the first record; records without a
  Start Time or resolvable Location are dropped. Repairable zone/city names and
  empty types are reported as Data Quality Issues
  (ADR-[0006](docs/adr/0006-repair-then-drop-event-records.md)).
- Discovery search matches Event Type and Zone names, folds case and accents,
  tolerates the documented small typos, and ANDs multi-word queries
  (ADR-[0019](docs/adr/0019-hand-written-name-matcher.md)).
- Ingestion runs off the JavaScript thread using the Expo Go-compatible
  Worklets adapter. Queries remain on-thread over the shaped dataset but use
  an asynchronous worker-ready port (ADRs
  [0016](docs/adr/0016-off-thread-ingestion-to-columnar-dataset.md) and
  [0017](docs/adr/0017-interactive-queries-on-js-thread-worker-ready.md)).
- Sync is foreground-only: cold start, resume, reconnect and an active
  freshness deadline can revalidate; background timers are cleared
  (ADR-[0013](docs/adr/0013-foreground-only-sync-triggers.md)).
- Freshness follows `max-age`, `Age`, `Date`, `ETag` and `Last-Modified`, with
  a fallback TTL when headers are absent (ADR-[0002](docs/adr/0002-freshness-from-http-caching-headers.md)).
- Telemetry is an injected OpenTelemetry-shaped port with a console default;
  the core has no OpenTelemetry SDK dependency
  (ADR-[0007](docs/adr/0007-otel-shaped-telemetry-port.md)).

The UI uses semantic NativeWind tokens and free Fixel Text/Newsreader fonts;
the commercial Feature Deck font is not included
(ADR-[0010](docs/adr/0010-free-fonts-behind-semantic-typography.md)). Event
Types are an open vocabulary: known types receive a style and unknown types
receive a neutral fallback (ADR-[0014](docs/adr/0014-open-event-type-vocabulary.md)).

## Testing rationale

Testing was prioritized around the shared Event Catalog behavior and visible
UI states, where a regression would affect many screens or users. Behavior is
tested at two seams
(ADR-[0020](docs/adr/0020-two-test-seams.md)):

1. The Event Catalog public API is tested with real payload fixtures and fake
   ports. This covers state transitions, cache/304 behavior, validators,
  City-scoped query results, repairs/drops, Event lookup and
   telemetry.
2. Storybook stories cover loading, empty, error, stale offline cache, Full,
   Cancelled, unknown availability, unknown Event Type and unavailable Shared
   Event Links. Playwright compares their Docker-generated snapshots
   (ADR-[0011](docs/adr/0011-visual-regression-tests-required.md)).

The adapter contract suites cover filesystem, memory, browser and worker
implementations where their runners can execute them. Deno and browser are
portability proofs, not additional shipped app targets
(ADR-[0021](docs/adr/0021-supported-platforms-scope.md)).

With more time, add focused component tests for navigation and scroll
restoration, and verify the Expo Go flows on iOS and Android devices. The
automated suites do not replace those manual checks.

## Development process

Work began by capturing the brief and assumptions in `.scratch/` specs, then
refining them through a plain-language grill session. The resulting decisions
were recorded as scoped issues and implementation tickets, which were worked
through in dependency order. Each feature was implemented against its issue,
with relevant ADRs recording durable architecture choices; tests and this
README were updated as part of delivery. The issue notes live under
`.scratch/event-discovery/` and `.scratch/city-led-discovery/`.

## Ambiguities and limitations

- The brief's `Coffee` example does not appear in the current data. Event Type
  is therefore open-ended with a neutral fallback; product should confirm the
  canonical vocabulary.
- The brief names Live, but the server never sends Live consistently and
  sometimes omits or contradicts status. Live is derived locally from time
  and Event Duration.
- The current payload is dirty: it contains missing/contradictory status,
  missing location data and duplicate ids. The repair/drop policy preserves
  usable records and reports each issue, but product may want server-side
  data-quality ownership.
- Browser JavaScript cannot read the CDN's `ETag` and `Age` because of CORS,
  and its preflight does not allow conditional request headers. The browser
  adapter delegates revalidation to the browser cache with `cache: "no-cache"`;
  native and Node clients can send validators.
- Device time zone, Event Durations and Full rules are assumptions requiring
  product confirmation.
- Expo Go does not provide OS background fetch, native worker modules or
  Worklets Bundle Mode. React Native Web is a visual-test surface only;
  universal links, booking, authentication, payments, localization and dark
  mode are out of scope.

The automated checks above do not run Expo Go or simulator/manual validation.
Those remain manual limitations: verify the Expo Go smoke checklist, scrolling
on a low-end simulator, the warm/cold Shared Event Link flow, foreground
reconnect/refresh and native visual differences. The details CTA is
intentionally disabled as “Booking coming soon”.

## Improvements with more time

Following ADR-[0020](docs/adr/0020-two-test-seams.md), add deterministic
component tests around navigation state and list scroll restoration, then run
the Expo Go smoke checklist on both iOS and Android. Measure ingestion, query
latency and memory on a reference low-end device, move queries off-thread if
ADR-[0017](docs/adr/0017-interactive-queries-on-js-thread-worker-ready.md)'s
thresholds are reached, and add a native visual/smoke lane if a dev build is
available. Product follow-ups are confirming Event Durations and type/status
contracts, deciding whether browser delivery is needed, and replacing the
console telemetry adapter with a real OpenTelemetry exporter.

## Delivery artifacts

The full raw AI conversation export required by the challenge is supplied
separately with the delivery package at
`docs/ai-conversation-export/conversation.jsonl`. That path is documented by
[`docs/ai-conversation-export/README.md`](docs/ai-conversation-export/README.md);
the private transcript itself is intentionally not committed to this public
repository. Git history is preserved.
