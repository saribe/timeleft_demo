# 04: Repair or drop bad records and report Data Quality Issues

**What to build:** Bad records never break the screen, and every repair or drop is visible to developers. Ingestion repairs a zone name or City from the zone id, and trims and lowercases the Event Type, with an empty type becoming `other`. An Event whose Booked exceeds its Capacity, or whose Capacity is 0, counts as Full, and a null Booked means availability is unknown. Records with no Start Time or an unresolvable Location are dropped, and for duplicate ids the first record wins (ADR-0006). Each case is reported as a Data Quality Issue through the OpenTelemetry-shaped telemetry port, which has a console logger by default and a recording fake in tests (ADR-0007). The repository state exposes the Data Quality Issue counts.

**Blocked by:** 03

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] Hand-written anomaly fixtures, one per case, plus the real fixture: 1192 Events kept and 8 dropped, with the documented repairs asserted through the repository seam.
- [x] The recording telemetry fake receives one log record per Data Quality Issue, with its kind and Event id as attributes, plus counter increments.
- [x] Rows show unknown availability distinctly from a number, and the story has a baseline.
- [x] The telemetry port declares only a structural subset of the OpenTelemetry API. The core has no dependency on @opentelemetry packages.

## Comments

**2026-12-02 (agent):** Implemented. Ingestion (`src/ingestion/ingest.ts`) first builds a directory of zone id to Zone, City and Country names, then repairs an empty Zone name or a missing City (with its Country) from it. It trims and lowercases the Event Type (empty or null becomes `other`). It drops records with no id, no parseable Start Time, an unresolvable Location, or a duplicate id (the first kept record wins). Capacity 0 now means Spots Left 0 and Full even when Booked is unknown. Every repair or drop is a `DataQualityIssue { kind, eventId }` on the Shaped Dataset (plain data, so it can cross a worker boundary). The repository reports each one through the telemetry port as a WARN log record with `data_quality.kind` and `event.id` attributes plus a `timeleft.data_quality.issues` counter increment, and the `ready` state carries `dataQualityIssues` counts for all 11 kinds (`DATA_QUALITY_ISSUE_KINDS`). The telemetry port (`src/telemetry.ts`) is a logger with `emit` and a meter with `createCounter`; it is optional in `EventCatalogPorts` and defaults to `consoleTelemetry()` (warnings to the console, no-op meter). Spans are left for ticket 14. Tests: `test/data-quality.test.ts` has one hand-written payload per case plus the pinned fixture (1192 kept; counts match the endpoint notes: 2 zone-name and 2 City repairs, 4 normalized and 2 missing types, 4 over capacity, 3 Capacity 0, 3 unknown Booked, 3 + 4 + 1 drops). `test/telemetry.test.ts` checks under `tsc` that a copied OpenTelemetry `Logger`/`Meter` shape (`test/support/opentelemetry-shape.d.ts`) satisfies the port, and checks that the package declares and imports no `@opentelemetry/*`. Unknown availability on rows ("Spots unknown", "N seats") and its `discovery-event-row--booked-unknown` baseline came with ticket 03, so no new UI was needed. `pnpm check` passes. Note: the ticket 03 tests in `event-catalog.test.ts` use the default console telemetry, so the test output now shows the fixture's warnings. Injecting `recordingTelemetry()` there was left out to avoid conflicts with tickets 05 and 06.
