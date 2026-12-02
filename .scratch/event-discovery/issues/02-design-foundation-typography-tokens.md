# 02: Design foundation: tokens, swappable typography, Event Type styles

**What to build:** Every UI element can be built from the TimeLeft-derived design tokens through NativeWind. Typography is reachable only through semantic variants (title-screen, body-strong and so on). A single mapping module ties each variant to a font family and feeds both font loading and the theme, so swapping a typeface is a one-file change (ADR-0010). The fonts are Fixel Text and Newsreader, both OFL licensed; Feature Deck is not shipped. An Event Type style map gives the known types their category tile and glyph colours, and any other type a neutral style and a title-cased label (ADR-0014).

**Blocked by:** 01

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Stories cover every typography variant, the colour roles, and the tile for each known and unknown Event Type, each with a visual regression baseline.
- [ ] A lint or test check fails if a component names a font family or a raw colour directly.
- [ ] Swapping the display font in the mapping module changes every display variant, which is demonstrated by a changed baseline in a throwaway branch or a test.
- [ ] No commercial font files are present in the repo.
