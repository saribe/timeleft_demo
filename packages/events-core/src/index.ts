export { DEFAULT_EVENT_STATUSES, EVENT_STATUSES, type EventStatus } from './event-status.ts';
export { createEventCatalog, type CatalogState, type EventCatalog } from './event-catalog.ts';
export type { EventView } from './event-view.ts';
export { inlineIngestion } from './ingestion/inline.ts';
export type { QueryResult, Selection, StatusSummary } from './query.ts';
export type {
  Clock,
  EventCatalogConfig,
  EventCatalogPorts,
  HttpClient,
  HttpHeaders,
  HttpRequest,
  HttpResponse,
  IngestionStrategy,
} from './ports.ts';
export type { ShapedDataset } from './shaped-dataset.ts';
