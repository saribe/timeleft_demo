# The cache stores the raw response, and normalization reruns on every load

The cache store persists the response body exactly as received, plus its validators and timestamps (ADR-0002). It does not persist the normalized indexes. On every cold start the body is normalized and indexed again. That costs a few milliseconds for 1200 records, and in exchange there is no persisted schema to migrate: changing a normalization rule (ADR-0006) or the search index (ADR-0009) takes effect on the next launch, with no versioning or invalidation logic.

## Considered Options

- **Persisting the normalized model or a serialized search index**: a slightly faster cold start, but it needs schema versions, migrations and invalidation whenever normalization changes. Revisit only if profiling shows cold-start normalization matters.
