import { SEVERITY_WARN, type Telemetry } from './telemetry.ts';

/** Every kind of Data Quality Issue the Ingestion Pipeline repairs or drops (ADR-0006). */
export const DATA_QUALITY_ISSUE_KINDS = [
  'zone-name-repaired',
  'city-repaired',
  'event-type-normalized',
  'event-type-missing',
  'booked-above-capacity',
  'capacity-zero',
  'booked-unknown',
  'id-missing',
  'start-time-missing',
  'location-unresolvable',
  'duplicate-id',
] as const;

export type DataQualityIssueKind = (typeof DATA_QUALITY_ISSUE_KINDS)[number];

export type DataQualityIssue = {
  readonly kind: DataQualityIssueKind;
  /** Empty when the record has no id. */
  readonly eventId: string;
};

export type DataQualityIssueCounts = Readonly<Record<DataQualityIssueKind, number>>;

export const ISSUE_COUNTER = 'timeleft.data_quality.issues';

export function countIssues(issues: readonly DataQualityIssue[]): DataQualityIssueCounts {
  const counts = Object.fromEntries(DATA_QUALITY_ISSUE_KINDS.map((kind) => [kind, 0])) as Record<
    DataQualityIssueKind,
    number
  >;
  for (const { kind } of issues) counts[kind]++;
  return counts;
}

export function reportIssues(telemetry: Telemetry, issues: readonly DataQualityIssue[]) {
  const counter = telemetry.meter.createCounter(ISSUE_COUNTER, {
    description: 'Event records repaired or dropped during ingestion',
  });
  for (const { kind, eventId } of issues) {
    telemetry.logger.emit({
      severityNumber: SEVERITY_WARN,
      severityText: 'WARN',
      body: `Data Quality Issue: ${kind}`,
      attributes: { 'data_quality.kind': kind, 'event.id': eventId },
    });
    counter.add(1, { 'data_quality.kind': kind });
  }
}
