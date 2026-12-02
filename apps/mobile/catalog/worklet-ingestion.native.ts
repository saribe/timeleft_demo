import { ingest, type IngestionStrategy } from '@timeleft/events-core';
import { createWorkletRuntime, runOnRuntimeAsync } from 'react-native-worklets';

/** Expo Go SDK 58 uses the bundled Worklets 0.13 Legacy Eval runtime. */
const ingestionRuntime = createWorkletRuntime({ name: 'event-ingestion' });

export const appIngestion: IngestionStrategy = {
  run(body) {
    return runOnRuntimeAsync(ingestionRuntime, ingest, body);
  },
};
