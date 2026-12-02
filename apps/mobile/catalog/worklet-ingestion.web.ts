import { inlineIngestion } from '@timeleft/events-core';

/**
 * Storybook's React Native Web renderer must not import react-native-worklets:
 * its runtime APIs deliberately throw on web. Product browsers use the core's
 * Web Worker adapter; app stories retain an inline, deterministic fallback.
 */
export const appIngestion = inlineIngestion;
