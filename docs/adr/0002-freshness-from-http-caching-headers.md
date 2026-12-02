# Catalog freshness follows the endpoint's HTTP caching headers

The endpoint sends `Cache-Control: public,max-age=3600`, `Age`, `Date`, a strong `ETag` and `Last-Modified`, and answers `If-None-Match` or `If-Modified-Since` with an empty `304`. So the core computes a freshness deadline from the response (`max-age` minus `Age`, anchored on `Date`), serves the cached **Event Catalog** immediately while it is stale, and schedules a conditional revalidation at the deadline. Since the full body is 426 KB uncompressed, a `304` saves nearly the whole download. When a header is missing, a configurable fallback TTL applies, and the core revalidates with whatever validators it has. A user-initiated refresh revalidates conditionally right away, ignoring the deadline, and never bypasses the validators.

## Consequences

- The cache store persists the validators and response timestamps next to the body. The freshness policy is a pure function of those headers and an injected clock, so it can be tested without a network.
- Browsers are a degraded case, set by the CDN rather than by us. CORS hides `ETag` and `Age` from scripts; `Cache-Control` and `Last-Modified` are safelisted and stay readable. The preflight returns no `Access-Control-Allow-Headers`, so a script cannot send `If-None-Match` or `If-Modified-Since` itself. The browser HTTP client adapter therefore leaves revalidation to the browser's own HTTP cache (`cache: "no-cache"`) and reports a `200` either way. React Native, Node and Deno have no CORS, so they get the full behaviour.
