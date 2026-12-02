import { inlineIngestion } from '@timeleft/events-core';

/** Type-check and non-native fallback; Metro resolves `.native` on devices. */
export const appIngestion = inlineIngestion;
