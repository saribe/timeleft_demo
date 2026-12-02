import type { DataQualityIssue } from '../data-quality.ts';
import { foldName } from '../name-matcher.ts';
import { BOOKED_UNKNOWN, type ShapedDataset } from '../shaped-dataset.ts';

/*
 * The Ingestion Pipeline (ADR-0016). Every function is plain, takes plain
 * data and carries a 'worklet' directive so the Worklets Babel plugin can
 * compile it. Worklets capture the worklets they call by value when the module
 * loads, so each function must be declared below the functions it calls.
 */

type RawRecord = {
  id?: unknown;
  type?: unknown;
  date?: unknown;
  zone?: { id?: unknown; name?: unknown; city?: { name?: unknown; country?: { name?: unknown } | null } | null } | null;
  booked?: unknown;
  capacity?: unknown;
  status?: unknown;
};

const HOUR_MS = 3_600_000;

/** The assumed Event Duration per Event Type; the product team has to confirm them (ADR-0005). */
const EVENT_DURATION_HOURS: Readonly<Record<string, number>> = { dinner: 3, drink: 2, brunch: 2, run: 1 };
const OTHER_EVENT_DURATION_HOURS = 2;

type Interner = { strings: string[]; indexes: Map<string, number> };

function intern(interner: Interner, value: string): number {
  'worklet';
  const known = interner.indexes.get(value);
  if (known !== undefined) return known;
  const index = interner.strings.length;
  interner.strings.push(value);
  interner.indexes.set(value, index);
  return index;
}

function textOf(value: unknown): string | undefined {
  'worklet';
  return typeof value === 'string' ? value : undefined;
}

function countOf(value: unknown): number | undefined {
  'worklet';
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : undefined;
}

function nameOf(value: unknown): string | undefined {
  'worklet';
  const text = textOf(value)?.trim();
  return text ? text : undefined;
}

type ZoneNames = { zone?: string; city?: string; country?: string };

/** Zone ids are globally unique, so any record naming a zone's Location can repair another (ADR-0006). */
function zoneDirectory(records: RawRecord[]): Map<unknown, ZoneNames> {
  'worklet';
  const directory = new Map<unknown, ZoneNames>();
  for (const record of records) {
    const zone = record?.zone;
    if (zone?.id === undefined || zone.id === null) continue;
    const known = directory.get(zone.id) ?? {};
    known.zone ??= nameOf(zone.name);
    const city = nameOf(zone.city?.name);
    const country = nameOf(zone.city?.country?.name);
    if (known.city === undefined && city !== undefined && country !== undefined) {
      known.city = city;
      known.country = country;
    }
    directory.set(zone.id, known);
  }
  return directory;
}

export function ingest(body: string): ShapedDataset {
  'worklet';
  const parsed: unknown = JSON.parse(body);
  const records: RawRecord[] = Array.isArray(parsed) ? parsed : [];

  const interner: Interner = { strings: [], indexes: new Map() };
  const seenIds = new Set<string>();
  const capacityBound = records.length;
  const id = new Int32Array(capacityBound);
  const startTime = new Float64Array(capacityBound);
  const endTime = new Float64Array(capacityBound);
  const capacity = new Int32Array(capacityBound);
  const booked = new Int32Array(capacityBound);
  const typeName = new Int32Array(capacityBound);
  const zoneName = new Int32Array(capacityBound);
  const cityName = new Int32Array(capacityBound);
  const countryName = new Int32Array(capacityBound);
  const cancelled = new Uint8Array(capacityBound);
  const namePostings = new Map<number, number[]>();

  const directory = zoneDirectory(records);
  const issues: DataQualityIssue[] = [];

  let count = 0;
  for (const record of records) {
    const eventId = textOf(record?.id);
    const start = Date.parse(textOf(record?.date) ?? '');
    const known = record?.zone ? directory.get(record.zone.id) : undefined;
    const zone = nameOf(record?.zone?.name) ?? known?.zone;
    const ownCity = nameOf(record?.zone?.city?.name);
    const ownCountry = nameOf(record?.zone?.city?.country?.name);
    const cityKnown = ownCity !== undefined && ownCountry !== undefined;
    const city = cityKnown ? ownCity : known?.city;
    const country = cityKnown ? ownCountry : known?.country;
    if (eventId === undefined) {
      issues.push({ kind: 'id-missing', eventId: '' });
      continue;
    }
    if (Number.isNaN(start)) {
      issues.push({ kind: 'start-time-missing', eventId });
      continue;
    }
    if (zone === undefined || city === undefined || country === undefined) {
      issues.push({ kind: 'location-unresolvable', eventId });
      continue;
    }
    if (seenIds.has(eventId)) {
      issues.push({ kind: 'duplicate-id', eventId });
      continue;
    }
    seenIds.add(eventId);
    if (zone !== record.zone?.name) issues.push({ kind: 'zone-name-repaired', eventId });
    if (!cityKnown) issues.push({ kind: 'city-repaired', eventId });
    const rawType = textOf(record.type) ?? '';
    const type = rawType.trim().toLowerCase();
    if (!type) issues.push({ kind: 'event-type-missing', eventId });
    else if (type !== rawType) issues.push({ kind: 'event-type-normalized', eventId });
    const seats = countOf(record.capacity) ?? 0;
    const taken = countOf(record.booked);
    if (seats === 0) issues.push({ kind: 'capacity-zero', eventId });
    if (taken === undefined) issues.push({ kind: 'booked-unknown', eventId });
    else if (taken > seats) issues.push({ kind: 'booked-above-capacity', eventId });

    id[count] = intern(interner, eventId);
    const eventType = type || 'other';
    startTime[count] = start;
    endTime[count] = start + (EVENT_DURATION_HOURS[eventType] ?? OTHER_EVENT_DURATION_HOURS) * HOUR_MS;
    capacity[count] = seats;
    booked[count] = taken ?? BOOKED_UNKNOWN;
    typeName[count] = intern(interner, eventType);
    zoneName[count] = intern(interner, zone);
    cityName[count] = intern(interner, city);
    countryName[count] = intern(interner, country);
    cancelled[count] = record.status === 'cancelled' ? 1 : 0;
    for (const name of new Set([typeName[count]!, zoneName[count]!, cityName[count]!, countryName[count]!])) {
      const postings = namePostings.get(name) ?? [];
      postings.push(count);
      namePostings.set(name, postings);
    }
    count++;
  }

  const nameIndexes = [...namePostings.keys()];
  return {
    count,
    strings: interner.strings,
    id: id.slice(0, count),
    startTime: startTime.slice(0, count),
    endTime: endTime.slice(0, count),
    capacity: capacity.slice(0, count),
    booked: booked.slice(0, count),
    typeName: typeName.slice(0, count),
    zoneName: zoneName.slice(0, count),
    cityName: cityName.slice(0, count),
    countryName: countryName.slice(0, count),
    cancelled: cancelled.slice(0, count),
    nameIndex: {
      names: nameIndexes.map((index) => foldName(interner.strings[index]!)),
      postings: nameIndexes.map((index) => Int32Array.from(namePostings.get(index)!)),
    },
    dataQualityIssues: issues,
  };
}
