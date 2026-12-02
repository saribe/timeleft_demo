import { ingest } from '../../ingestion/ingest.ts';

type Scope = {
  onmessage: ((event: { readonly data: { readonly body: string } }) => void) | null;
  postMessage(message: unknown): void;
};

const scope = globalThis as unknown as Scope;

scope.onmessage = ({ data }) => {
  try {
    scope.postMessage({ dataset: ingest(data.body) });
  } catch (error) {
    scope.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
