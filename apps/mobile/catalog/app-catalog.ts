import { createEventCatalog, inlineIngestion } from '@timeleft/events-core';
import { createFetchHttpClient } from '@timeleft/events-core/fetch';

import { createFileCacheStore } from './file-cache-store';
import { createReactNativeLifecycle, reactNativeIdleScheduler } from './foreground-lifecycle';

export const EVENTS_ENDPOINT_URL = 'https://cdn.timeleft.com/frontend-tech-test/mobile-events.json';

/** The app's one Event Catalog repository, wired with the React Native adapters. */
export const appCatalog = createEventCatalog(
  {
    http: createFetchHttpClient(fetch, { bypassPlatformCache: true }),
    ingestion: inlineIngestion,
    cacheStore: createFileCacheStore(),
    clock: { now: Date.now },
    lifecycle: createReactNativeLifecycle(),
    idleScheduler: reactNativeIdleScheduler,
  },
  { endpointUrl: EVENTS_ENDPOINT_URL },
);
