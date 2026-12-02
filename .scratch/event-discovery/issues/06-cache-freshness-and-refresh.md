# 06: Instant load from cache, HTTP-driven freshness and pull to refresh

**What to build:** After the first launch, the list appears instantly from the local cache, even offline. The cache store port persists the raw body plus validators and timestamps (ADR-0008, ADR-0012). It has an expo-file-system adapter on React Native, an in-memory adapter for tests and an fs adapter on Node. A freshness policy computes the deadline from max-age minus Age, anchored on Date, with a fallback TTL. Revalidation is conditional, sending If-None-Match or If-Modified-Since, and a 304 skips re-ingestion (ADR-0002). Pull to refresh revalidates immediately but still conditionally. A subtle "last updated" indication shows how current the data is. The React Native HTTP adapter disables the platform HTTP cache so that 304 responses reach the core.

**Blocked by:** 03

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [ ] Repository tests cover a cold start with no cache, a warm start from the cache, a 304 path that triggers no re-ingestion, a 200 with a new body, missing headers falling back to the TTL, and an offline start with a stale cache. All of them use a fake clock.
- [ ] The validators sent on revalidation are asserted through the scripted HTTP fake.
- [ ] A shared cache store contract suite passes against the in-memory and fs adapters.
- [ ] In Expo Go the app starts offline from the cache, and pull to refresh returns 304 without re-rendering the list. Stories with baselines exist for the refreshing and last-updated states.
