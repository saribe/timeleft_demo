# 04: Repair or drop bad records and report Data Quality Issues

**What to build:** Bad records never break the screen, and every repair or drop is visible to developers. Ingestion repairs a zone name or City from the zone id, and trims and lowercases the Event Type, with an empty type becoming `other`. An Event whose Booked exceeds its Capacity, or whose Capacity is 0, counts as Full, and a null Booked means availability is unknown. Records with no Start Time or an unresolvable Location are dropped, and for duplicate ids the first record wins (ADR-0006). Each case is reported as a Data Quality Issue through the OpenTelemetry-shaped telemetry port, which has a console logger by default and a recording fake in tests (ADR-0007). The repository state exposes the Data Quality Issue counts.

**Blocked by:** 03

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Hand-written anomaly fixtures, one per case, plus the real fixture: 1192 Events kept and 8 dropped, with the documented repairs asserted through the repository seam.
- [ ] The recording telemetry fake receives one log record per Data Quality Issue, with its kind and Event id as attributes, plus counter increments.
- [ ] Rows show unknown availability distinctly from a number, and the story has a baseline.
- [ ] The telemetry port declares only a structural subset of the OpenTelemetry API. The core has no dependency on @opentelemetry packages.
