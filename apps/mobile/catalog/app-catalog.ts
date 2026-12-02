import { createEventCatalog, inlineIngestion } from '@timeleft/events-core';
import { createFetchHttpClient } from '@timeleft/events-core/fetch';

export const EVENTS_ENDPOINT_URL = 'https://cdn.timeleft.com/frontend-tech-test/mobile-events.json';

/** The app's one Event Catalog repository, wired with the React Native adapters. */
export const appCatalog = createEventCatalog(
  { http: createFetchHttpClient(fetch), ingestion: inlineIngestion },
  { endpointUrl: EVENTS_ENDPOINT_URL },
);
