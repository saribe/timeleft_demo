# Event Status is derived from the start time, not taken from the server

The server's `status` field cannot be trusted. It is missing for 7 of the 1200 records, contradicts the date for 20 of them, and never says `live`, although the brief's **Status Summary** names Live. So the core derives Upcoming, Live and Past from the Event's start time, an assumed **Event Duration** per **Event Type**, and the injected clock. It honours the server only for `cancelled`, which can't be inferred from time. Derivation happens at query time, so an Event moves from Upcoming to Live to Past without a refetch.

## Consequences

The Status Summary and status filters can disagree with the raw server field. The README must say so, and must list the durations as an assumption the product team has to confirm.
