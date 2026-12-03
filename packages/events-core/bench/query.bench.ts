import { readFileSync } from 'node:fs';

import { createEventCatalog, createMemoryCacheStore, inlineIngestion, type Clock, type Selection } from '../src/index.ts';

const FIXTURE = new URL('../test/fixtures/mobile-events-2026-11-25.json', import.meta.url);
const NOW = Date.UTC(2026, 11, 2, 15);
const MIN_BATCH_MS = 4;
const SAMPLES = 9;

type Statistic = { readonly name: string; readonly n: number; readonly p50: number; readonly p95: number; readonly max: number };
type Baseline = Readonly<Record<string, number>>;
type RawEvent = {
  readonly id: string;
  readonly date: string;
  readonly type?: string;
  readonly zone: unknown;
  readonly booked?: number;
  readonly capacity?: number;
  readonly status?: string;
};

const KEYSTROKES = [
  '', 'd', 'di', 'din', 'dinn', 'dinner', 'dr', 'dri', 'drink',
  'r', 'ri', 'riv', 'rive', 's', 'so', 'soh', 'soho', 'dinr', 'not found',
];

const SELECTIONS: readonly Selection[] = [
  { city: { city: 'Paris', country: 'France' } },
  { city: { city: 'Paris', country: 'France' }, types: ['dinner'] },
  { city: { city: 'London', country: 'United Kingdom' } },
  { city: { city: 'London', country: 'United Kingdom' }, types: ['drink', 'dinner'] },
];

function percentile(values: readonly number[], percentileValue: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(percentileValue * sorted.length))] ?? 0;
}

function statistics(name: string, samples: readonly number[]): Statistic {
  return {
    name,
    n: samples.length,
    p50: Number(percentile(samples, 0.5).toFixed(3)),
    p95: Number(percentile(samples, 0.95).toFixed(3)),
    max: Number(Math.max(...samples).toFixed(3)),
  };
}

async function sample(operation: () => void | Promise<void>, units = 1): Promise<number> {
  let repetitions = 1;
  for (;;) {
    const startedAt = performance.now();
    for (let index = 0; index < repetitions; index++) await operation();
    const elapsed = performance.now() - startedAt;
    if (elapsed >= MIN_BATCH_MS || repetitions >= 4_096) return elapsed / repetitions / units;
    repetitions *= elapsed <= 0 ? 8 : Math.min(8, Math.ceil(MIN_BATCH_MS / elapsed) + 1);
  }
}

async function samples(operation: () => void | Promise<void>, units = 1): Promise<readonly number[]> {
  const result: number[] = [];
  for (let index = 0; index < SAMPLES; index++) result.push(await sample(operation, units));
  return result;
}

function fixedClock(): Clock {
  return { now: () => NOW, setTimeout: () => () => {} };
}

async function catalogFor(body: string) {
  const catalog = createEventCatalog(
    {
      http: { request: async () => ({ status: 200, headers: {}, body }) },
      cacheStore: createMemoryCacheStore(),
      clock: fixedClock(),
      ingestion: inlineIngestion,
      telemetry: {
        logger: { emit() {} },
        meter: { createCounter: () => ({ add() {} }) },
        tracer: { startSpan: () => ({ end() {} }) },
      },
    },
    { endpointUrl: 'https://benchmark.invalid/events.json' },
  );
  const ready = new Promise<void>((resolve) => {
    catalog.subscribe(() => catalog.getState().status === 'ready' && resolve());
  });
  catalog.start();
  await ready;
  return catalog;
}

function synthesize(raw: readonly RawEvent[], count: number): string {
  const usable = raw.filter((event): event is RawEvent & { readonly zone: object } => Boolean(event?.zone && event.date));
  const events = Array.from({ length: count }, (_, index) => {
    const source = usable[index % usable.length]!;
    const shiftMs = ((index * 7_919) % 1_000) * 6 * 60 * 60 * 1_000;
    return {
      ...source,
      id: `evt_s${index}`,
      date: new Date(Date.parse(source.date) + shiftMs).toISOString().replace('.000', ''),
    };
  });
  return JSON.stringify(events);
}

function calibrate(): void {
  let accumulator = 0;
  for (let index = 0; index < 50_000; index++) accumulator = (accumulator + index * 17) % 1_000_003;
  if (accumulator === -1) throw new Error('Unreachable calibration guard');
}

async function runWorkload(label: string, body: string): Promise<readonly Statistic[]> {
  const ingestion = await samples(async () => {
    const catalog = await catalogFor(body);
    catalog.stop();
  });
  const catalog = await catalogFor(body);
  for (const selection of SELECTIONS) for (const keystroke of KEYSTROKES) await catalog.query({ ...selection, search: keystroke });
  const query: number[] = [];
  let populated = 0;
  for (let iteration = 0; iteration < 3; iteration++) {
    for (const selection of SELECTIONS) {
      for (const keystroke of KEYSTROKES) {
        const startedAt = performance.now();
        const result = await catalog.query({ ...selection, search: keystroke });
        query.push(performance.now() - startedAt);
        if (result.indexes.length > 0) populated++;
      }
    }
  }
  catalog.stop();
  if (populated < query.length / 4) throw new Error(`${label} benchmark has too few populated query results`);
  return [
    statistics(`${label} ingestion`, ingestion),
    statistics(`${label} city discovery query`, query),
  ];
}

function assertRegression(stats: readonly Statistic[], calibration: Statistic, baseline: Baseline) {
  for (const stat of stats) {
    const allowedRatio = baseline[stat.name];
    if (allowedRatio === undefined) throw new Error(`No calibrated boundary for ${stat.name}`);
    const ratio = stat.p95 / calibration.p95;
    if (ratio > allowedRatio) {
      throw new Error(
        `${stat.name} p95 ${stat.p95}ms exceeded its runner-scaled boundary ` +
          `(${allowedRatio.toFixed(2)}× calibration; observed ${ratio.toFixed(2)}×).`,
      );
    }
  }
}

const fixture = readFileSync(FIXTURE, 'utf8');
const synthetic = synthesize(JSON.parse(fixture) as RawEvent[], 10_000);
const calibration = statistics('runner calibration', await samples(calibrate));
const results = [...(await runWorkload('pinned-1200', fixture)), ...(await runWorkload('synthetic-10k', synthetic))];
const baseline = JSON.parse(readFileSync(new URL('./query.baseline.json', import.meta.url), 'utf8')) as Baseline;

console.log(JSON.stringify(calibration));
for (const result of results) console.log(JSON.stringify(result));
assertRegression(results, calibration, baseline);
