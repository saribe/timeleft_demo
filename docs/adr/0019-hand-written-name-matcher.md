# Search uses a small hand-written name matcher instead of a search library

The name index (ADR-0017) covers only the distinct **Event Type**, **Zone**, **City** and **Country** names, 62 today. So the core matches them with a small hand-written matcher instead of MiniSearch:

1. Fold case and accents.
2. Split the query into words.
3. Match a word to a name if the word is a prefix of the name, or if it is within a Damerau-Levenshtein distance of the name or of one of the name's prefixes. The distance allowed is 1 edit for words of 4–7 characters and 2 for longer words; shorter words match by prefix only. So "dinr" matches the prefix "dinn" of "dinner", and "brooklin" matches "brooklyn".
4. Rank exact matches first, then prefix matches, then fuzzy ones.

The matcher is plain functions over plain data, so it runs inside the ingestion worklet (ADR-0016) and ships the name index as part of the Shaped Dataset. MiniSearch can't run there: Legacy Eval Mode can't use npm libraries. Dropping it also removes the core's only runtime dependency.

## Considered Options

- **MiniSearch over names on the JavaScript thread**: it works, and costs 8–12 ms on a low-end device per build. But it keeps a dependency, forces the index build onto the JavaScript thread, and its ranking is tuned for documents, not a few dozen short names.

## Consequences

The core owns fuzzy-matching quality. The tests pin the brief's cases: case, accents ("zurich", "sao paulo"), typos ("dinr", "brooklin") and multi-word AND ("paris dinner").
