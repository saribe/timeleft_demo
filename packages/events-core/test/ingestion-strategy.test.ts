import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { createWorkerThreadsIngestion } from '../src/adapters/node/index.ts';
import { inlineIngestion } from '../src/index.ts';
import { pinnedCatalogBody } from './support/fakes.ts';

function serializableDataset(dataset: Awaited<ReturnType<typeof inlineIngestion.run>>) {
  return {
    ...dataset,
    id: [...dataset.id],
    startTime: [...dataset.startTime],
    endTime: [...dataset.endTime],
    capacity: [...dataset.capacity],
    booked: [...dataset.booked],
    typeName: [...dataset.typeName],
    zoneName: [...dataset.zoneName],
    cityName: [...dataset.cityName],
    countryName: [...dataset.countryName],
    cancelled: [...dataset.cancelled],
  };
}

describe('Ingestion strategy contract', () => {
  test('worker_threads returns the same Shaped Dataset as inline ingestion for the pinned Event Catalog', async () => {
    const body = pinnedCatalogBody();
    const worker = createWorkerThreadsIngestion();

    assert.deepEqual(serializableDataset(await worker.run(body)), serializableDataset(await inlineIngestion.run(body)));
  });

  test('worker_threads preserves repaired and dropped records from anomaly payloads', async () => {
    const body = JSON.stringify([
      {
        id: 'evt_known',
        type: ' Dinner ',
        date: '2027-03-01T18:00:00Z',
        zone: { id: 1, name: 'Soho', city: { name: 'London', country: { name: 'United Kingdom' } } },
        capacity: 10,
      },
      { id: 'evt_repaired', date: '2027-03-01T19:00:00Z', zone: { id: 1 }, capacity: 0 },
      { id: 'evt_dropped', type: 'dinner', zone: { id: 1 }, capacity: 10 },
    ]);
    const worker = createWorkerThreadsIngestion();

    assert.deepEqual(serializableDataset(await worker.run(body)), serializableDataset(await inlineIngestion.run(body)));
  });

  test('the ingestion result contains columns and string tables, not Event object rows', async () => {
    const dataset = await inlineIngestion.run(pinnedCatalogBody());

    assert.equal('events' in dataset, false);
    assert.ok(dataset.id instanceof Int32Array);
    assert.ok(dataset.strings.length > 0);
  });
});
