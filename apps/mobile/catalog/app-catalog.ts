import { createEventCatalog, type Clock } from '@timeleft/events-core';
import { createFetchHttpClient } from '@timeleft/events-core/fetch';

import { createFileCacheStore } from './file-cache-store';
import { createReactNativeLifecycle, reactNativeIdleScheduler } from './foreground-lifecycle';
import { appIngestion } from './worklet-ingestion';

export const EVENTS_ENDPOINT_URL = 'https://cdn.timeleft.com/frontend-tech-test/mobile-events.json';

const systemClock: Clock = {
  now: Date.now,
  setTimeout(callback, delayMs) {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
  },
};

/** The app's one Event Catalog repository, wired with the React Native adapters. */
export const appCatalog = createEventCatalog(
  {
    http: createFetchHttpClient(fetch, { bypassPlatformCache: true }),
    ingestion: appIngestion,
    cacheStore: createFileCacheStore(),
    clock: systemClock,
    lifecycle: createReactNativeLifecycle(),
    idleScheduler: reactNativeIdleScheduler,
  },
  { endpointUrl: EVENTS_ENDPOINT_URL },
);
