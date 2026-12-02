import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

import {
  consoleTelemetry,
  createEventCatalog,
  inlineIngestion,
  type CatalogState,
  type Telemetry,
  type TelemetryAttributes,
  type TelemetryLogRecord,
} from '../src/index.ts';
import { ENDPOINT_URL, fakeClock, ok, scriptedHttp } from './support/fakes.ts';
import type { Attributes, Logger, LogRecord, Meter } from './support/opentelemetry-shape.d.ts';

describe('Telemetry port', () => {
  test('an OpenTelemetry Logger and Meter satisfy the port, and the core emits records OpenTelemetry accepts', () => {
    // Checked by `tsc`: each line fails to compile if the port stops being a structural subset.
    const asPort = (logger: Logger, meter: Meter): Telemetry => ({ logger, meter });
    const recordFits: (record: TelemetryLogRecord) => LogRecord = (record) => record;
    const attributesFit: (attributes: TelemetryAttributes) => Attributes = (attributes) => attributes;

    assert.equal(typeof asPort, 'function');
    assert.equal(typeof recordFits, 'function');
    assert.equal(typeof attributesFit, 'function');
  });

  test('the core depends on no @opentelemetry package', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const declared = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies });
    assert.deepEqual(
      declared.filter((name) => name.startsWith('@opentelemetry/')),
      [],
    );

    const sources = readdirSync(new URL('../src', import.meta.url), { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.ts'))
      .filter((path) =>
        /(from|import)\s*\(?\s*['"]@opentelemetry\//.test(readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')),
      );
    assert.deepEqual(sources, []);
  });

  test('by default each Data Quality Issue is logged to the console as a warning', async () => {
    const warnings: unknown[][] = [];
    const console = { warn: (...data: unknown[]) => void warnings.push(data), log: () => {} };
    const body = JSON.stringify([
      { id: 'evt_1', type: 'dinner', date: null, zone: null, booked: 0, capacity: 10 },
      {
        id: 'evt_2',
        type: 'dinner',
        date: '2027-03-01T18:00:00Z',
        zone: { id: 27, name: 'Soho', city: { id: 11, name: 'London', country: { id: 7, name: 'United Kingdom' } } },
        booked: 0,
        capacity: 10,
      },
    ]);
    const { client } = scriptedHttp(ok(body));
    const catalog = createEventCatalog(
      {
        http: client,
        ingestion: inlineIngestion,
        clock: fakeClock(Date.UTC(2024, 0, 1)).clock,
        telemetry: consoleTelemetry(console),
      },
      { endpointUrl: ENDPOINT_URL },
    );

    await new Promise<void>((resolve) => {
      catalog.subscribe(() => (catalog.getState() as CatalogState).status === 'ready' && resolve());
      catalog.start();
    });

    assert.deepEqual(warnings, [
      [
        '[events-core] Data Quality Issue: start-time-missing',
        { 'data_quality.kind': 'start-time-missing', 'event.id': 'evt_1' },
      ],
    ]);
  });
});
