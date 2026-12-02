# Telemetry is an injected port shaped like the OpenTelemetry API

The core reports **Data Quality Issues**, sync outcomes and timings through an injected telemetry port. The port is a structural subset of the OpenTelemetry JS API: a logger that emits records with a severity and attributes, a counter, and a span around a unit of work. The core declares this subset itself and does not depend on `@opentelemetry/api`. For now the default adapter is a simple logger. A real OpenTelemetry SDK can be dropped in later without changing the core, because objects from `@opentelemetry/api` already satisfy the subset. Tests inject a recording fake and assert on what was reported.

## Considered Options

- **Depending on `@opentelemetry/api` directly**: it is platform-agnostic, but it adds a dependency and a global-registry style that injection already covers.
- **Ad-hoc callbacks such as `onIssue`**: simpler, but they would need replacing as soon as real observability arrives.
