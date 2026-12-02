# 07: Background sync while the app is in the foreground

**What to build:** The list stays current without the member asking. The sync scheduler (ADR-0013) revalidates on cold start, when the app returns to active, on network reconnect and at the freshness deadline while the app is active. Each trigger is deferred to idle, and concurrent triggers coalesce into one in-flight request. The deadline timer is cleared in the background and re-checked on resume. Pull to refresh skips the idle deferral. Lifecycle signals arrive through a port, with AppState and NetInfo adapters on React Native and a manual adapter in tests.

**Blocked by:** 06

**Status:** ready-for-agent

Spec: `.scratch/event-discovery/spec.md`

- [x] Repository tests drive the manual lifecycle signals and the fake clock. They cover deadline-triggered revalidation, resume after the deadline, reconnect, coalescing of simultaneous triggers, and no timer firing in the background.
- [x] No revalidation runs during a simulated interaction until idle.
- [x] In Expo Go, backgrounding the app past the deadline and resuming triggers exactly one conditional request.

## Comments

- 2026-12-02 (agent): Added the foreground-only scheduler, manual lifecycle and fake-clock repository coverage, plus AppState/NetInfo React Native adapters. Automatic syncs defer to idle, deadlines are cleared in the background and retried with a 30-second floor when stale on arrival; pull to refresh remains immediate.
