import type { IngestionStrategy } from '../../ports.ts';
import type { ShapedDataset } from '../../shaped-dataset.ts';

type WorkerMessage = { readonly body: string };
type WorkerReply = { readonly dataset?: ShapedDataset; readonly error?: string };

/** The small structural subset shared by browser Worker implementations. */
export type IngestionWebWorker = {
  postMessage(message: WorkerMessage): void;
  terminate(): void;
  onmessage: ((event: { readonly data: WorkerReply }) => void) | null;
  onerror: ((event: unknown) => void) | null;
};

/**
 * Adapts a browser Web Worker that hosts the shared pipeline. The factory makes
 * this module safe to import in Node and React Native Web test environments.
 */
export function createWebWorkerIngestion(createWorker: () => IngestionWebWorker): IngestionStrategy {
  return {
    run(body) {
      return new Promise((resolve, reject) => {
        const worker = createWorker();
        worker.onmessage = ({ data }) => {
          worker.terminate();
          if (data.error !== undefined) reject(new Error(data.error));
          else if (data.dataset !== undefined) resolve(data.dataset);
          else reject(new Error('The ingestion web worker returned no dataset'));
        };
        worker.onerror = (error) => {
          worker.terminate();
          reject(error);
        };
        worker.postMessage({ body });
      });
    },
  };
}
