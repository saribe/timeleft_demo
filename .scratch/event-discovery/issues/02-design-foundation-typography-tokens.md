# 02: Design foundation: tokens, swappable typography, Event Type styles

**What to build:** Every UI element can be built from the TimeLeft-derived design tokens through NativeWind. Typography is reachable only through semantic variants (title-screen, body-strong and so on). A single mapping module ties each variant to a font family and feeds both font loading and the theme, so swapping a typeface is a one-file change (ADR-0010). The fonts are Fixel Text and Newsreader, both OFL licensed; Feature Deck is not shipped. An Event Type style map gives the known types their category tile and glyph colours, and any other type a neutral style and a title-cased label (ADR-0014).

**Blocked by:** 01

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] Stories cover every typography variant, the colour roles, and the tile for each known and unknown Event Type, each with a visual regression baseline.
- [x] A lint or test check fails if a component names a font family or a raw colour directly.
- [x] Swapping the display font in the mapping module changes every display variant, which is demonstrated by a changed baseline in a throwaway branch or a test.
- [x] No commercial font files are present in the repo.

## Comments

**2026-12-02 (agent):** Implemented. NativeWind 4.2 (Tailwind 3.4) is wired for Metro (`babel.config.js`, `metro.config.js`, `global.css`) and for Storybook (`jsxImportSource: 'nativewind'` plus the Tailwind PostCSS plugin). In `apps/mobile/theme/`, `colors.ts` holds the semantic colour roles and `typography.ts` is the one mapping module: it names the typefaces, provides the font sources for `useFonts` (in the root layout and the Storybook decorator), and defines the 18 variants that the Tailwind config turns into `type-*` classes. Tailwind's default colours, font families, sizes, weights, line heights and tracking are replaced, so only semantic roles and `type-*` variants exist. `event-types.ts` is the Event Type style map: dinner, drink, brunch and run get the dinner, drinks, coffee and walk tiles with SF Symbol or Material Symbol glyphs; any other type gets the neutral tile and a title-cased label (`EventTypeTile`). Stories with baselines: every typography variant (one story each, plus all variants), five colour-role groups, and tiles for each known type, an unknown type ("wine tasting") and `other`. The local ESLint rules `design-tokens/no-raw-colors` and `design-tokens/no-font-family` run on `app/` and `components/`, and their RuleTester suite runs in `pnpm test`. Swap demo: pointing the display typeface in `typography.ts` at Fixel Text (that one file) made `pnpm test:visual` fail on exactly the six display variants, the all-variants story and the placeholder that uses `title-screen`, while the 25 other baselines passed. The edit was then reverted. Fonts in the repo: Fixel Text Regular, Medium and SemiBold with `OFL.txt` (from macpaw/fixel `514fd02`); Newsreader comes from `@expo-google-fonts/newsreader`. The template's Themed, Colors, useColorScheme and SpaceMono are removed. `expo export --platform ios` bundles, and `expo-doctor` passes 20/20. Not done: a manual launch in Expo Go on a simulator. Storybook needs a small Vite plugin so that SymbolView's web glyph font resolves to a URL.
