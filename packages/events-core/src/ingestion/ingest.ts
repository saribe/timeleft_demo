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
  zone?: { name?: unknown; city?: { name?: unknown; country?: { name?: unknown } | null } | null } | null;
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

  let count = 0;
  for (const record of records) {
    const eventId = textOf(record?.id);
    const start = Date.parse(textOf(record?.date) ?? '');
    const zone = textOf(record?.zone?.name);
    const city = textOf(record?.zone?.city?.name);
    const country = textOf(record?.zone?.city?.country?.name);
    if (eventId === undefined || seenIds.has(eventId) || Number.isNaN(start)) continue;
    if (zone === undefined || city === undefined || country === undefined) continue;
    seenIds.add(eventId);

    id[count] = intern(interner, eventId);
    const type = (textOf(record.type) ?? '').trim().toLowerCase() || 'other';
    startTime[count] = start;
    endTime[count] = start + (EVENT_DURATION_HOURS[type] ?? OTHER_EVENT_DURATION_HOURS) * HOUR_MS;
    capacity[count] = countOf(record.capacity) ?? 0;
    booked[count] = countOf(record.booked) ?? BOOKED_UNKNOWN;
    typeName[count] = intern(interner, type);
    zoneName[count] = intern(interner, zone);
    cityName[count] = intern(interner, city);
    countryName[count] = intern(interner, country);
    cancelled[count] = record.status === 'cancelled' ? 1 : 0;
    count++;
  }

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
  };
}
