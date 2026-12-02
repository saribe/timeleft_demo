# Event Type is an open vocabulary with a styled fallback

The brief's example uses `Coffee`, the data has dinner, drink, run and brunch, and the design tokens style dinner, drinks, coffee and walk. So **Event Type** is an open set taken from the data, not a closed enum.

- Known types map to a category style: dinner to orange; drink to the `drinks` green; brunch to the `coffee` purple; run to the `walk` yellow.
- Any other type gets a neutral style and a title-cased label.
- A record whose type is empty or null is kept as `other` and reported as a **Data Quality Issue**.

A new type from the server shows up correctly without a release.

## Consequences

Type filters are built from the types present in the loaded catalog, not from a hard-coded list. The style map is the only place a type name appears in UI code.
