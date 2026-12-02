import type { IngestionStrategy } from '../ports.ts';
import { ingest } from './ingest.ts';

/** Runs the Ingestion Pipeline on the calling thread: for tests and as a fallback (ADR-0016). */
export const inlineIngestion: IngestionStrategy = {
  run: async (body) => ingest(body),
};
