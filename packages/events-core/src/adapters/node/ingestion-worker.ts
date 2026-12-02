import { parentPort, workerData } from 'node:worker_threads';

import { ingest } from '../../ingestion/ingest.ts';

if (!parentPort) throw new Error('The ingestion worker requires a parent port');

try {
  parentPort.postMessage({ dataset: ingest(workerData as string) });
} catch (error) {
  parentPort.postMessage({ error: error instanceof Error ? error.message : String(error) });
}
