# Background sync runs only while the app is in the foreground

Expo Go cannot run OS background tasks (ADR-0003). So the sync scheduler, an injected port, revalidates the **Event Catalog** at these moments:

- on cold start;
- when the app returns to `active`;
- on network reconnect, through NetInfo;
- on a timer set to the freshness deadline from ADR-0002, while the app stays active.

Each trigger is deferred to idle, so it never competes with an interaction. The timer is cleared in the background, and the deadline is re-checked on resume. A user-initiated refresh skips the idle deferral.

## Considered Options

- **`expo-background-task` or background fetch**: kept as a later dev-build adapter. The OS decides when it runs, so it can't promise freshness on open, and foreground revalidation is still needed.
