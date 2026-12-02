# Search is an in-memory MiniSearch index inside the core

The brief wants search over Event Type, Zone and City that ignores exact spelling, capitalisation and accents. The core builds an in-memory MiniSearch index over Event Type, **Zone**, **City** and **Country** names. A custom term processor folds case and strips diacritics, so "zurich" finds Zürich and "sao" finds São Paulo. Queries use prefix and fuzzy matching. MiniSearch has no dependencies and runs on every target platform, so search stays inside the platform-agnostic core (ADR-0001) and can be tested under Node.

## Considered Options

- **A hand-rolled trigram index**: no dependency, but we would own fuzzy ranking.
- **SQLite FTS**: needs a native module per platform, cannot run in a plain browser or Deno core, and its tokenizers do not fold accents everywhere.
