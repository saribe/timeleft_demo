# Bad Event records are repaired when possible and dropped otherwise, never fatal

The **Event Catalog** is deliberately dirty, so normalization works per record and never rejects the whole payload. It handles records as follows:
- Missing zone names and cities are repaired from the zone id, since zone ids are globally unique in the data.
- The Event Type is trimmed and lowercased.
- An Event with Booked above Capacity, or with Capacity 0, counts as **Full**.
- A null Booked means availability is unknown.
- A record with no start time, or with a **Location** that can't be resolved, is dropped, because it can't be placed, filtered or shown.
- When two records share an id, the first one wins, because a **Shared Event Link** must identify exactly one Event.

Each repair or drop is reported as a **Data Quality Issue** through the telemetry port (ADR-0007).

## Considered Options

- **Strict schema validation that rejects the whole payload**: one bad record would blank the screen for every user.
- **Keeping undated or unlocatable records under "Unknown"**: they would pollute filters, search and the Status Summary.
