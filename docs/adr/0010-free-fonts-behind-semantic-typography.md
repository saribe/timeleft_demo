# Free fonts only, reached through semantic typography variants

TimeLeft's serif display face, Feature Deck, is a commercial Commercial Type font, so the repo must not ship it. The sans text face, Fixel Text, is SIL OFL and is bundled. The default display stand-in is Newsreader (OFL, from `@expo-google-fonts/newsreader`, Regular and Medium), a free editorial serif. Visual similarity is nice to have, not a requirement. Components never name a font family. They use semantic typography variants (`title-screen`, `body-strong`, …) from the design tokens. A single module maps each variant's family role to concrete font files, and both `expo-font` loading and the NativeWind theme read from it. So swapping a typeface is a one-file change plus the asset.

## Consequences

Because React Native does not synthesize weights for custom fonts, each weight is its own family name, and only that mapping module knows them.
