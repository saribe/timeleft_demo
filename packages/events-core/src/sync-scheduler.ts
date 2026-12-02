import type { Clock, IdleScheduler, Lifecycle, LifecycleSignal } from './ports.ts';

export type ForegroundSyncScheduler = {
  start(): void;
  stop(): void;
  setDeadline(deadline: number | undefined): void;
};

/**
 * Converts lifecycle edges and cache freshness into one idle-deferred sync stream.
 * The repository owns request coalescing, so this stays a platform-neutral port adapter.
 */
export function createForegroundSyncScheduler({
  clock,
  lifecycle,
  scheduler,
  revalidate,
  minimumDelayMs,
}: {
  clock: Clock;
  lifecycle: Lifecycle;
  scheduler: IdleScheduler;
  revalidate: () => void;
  minimumDelayMs: number;
}): ForegroundSyncScheduler {
  let started = false;
  let deadline: number | undefined;
  let cancelIdle: (() => void) | undefined;
  let cancelTimer: (() => void) | undefined;
  let unsubscribe: (() => void) | undefined;

  function clearTimer() {
    cancelTimer?.();
    cancelTimer = undefined;
  }

  function armDeadline() {
    clearTimer();
    if (!started || !lifecycle.isActive() || deadline === undefined) return;
    cancelTimer = scheduler.setTimeout(() => {
      cancelTimer = undefined;
      trigger();
    }, Math.max(minimumDelayMs, deadline - clock.now()));
  }

  function trigger() {
    if (!started || !lifecycle.isActive() || cancelIdle) return;
    cancelIdle = scheduler.runAtIdle(() => {
      cancelIdle = undefined;
      if (started && lifecycle.isActive()) revalidate();
    });
  }

  function onSignal(signal: LifecycleSignal) {
    if (signal === 'background') {
      clearTimer();
      return;
    }
    if (signal === 'active') {
      armDeadline();
      trigger();
      return;
    }
    if (signal === 'reconnect') trigger();
  }

  return {
    start() {
      if (started) return;
      started = true;
      unsubscribe = lifecycle.subscribe(onSignal);
      armDeadline();
      trigger();
    },
    stop() {
      started = false;
      cancelIdle?.();
      cancelIdle = undefined;
      clearTimer();
      unsubscribe?.();
      unsubscribe = undefined;
    },
    setDeadline(nextDeadline) {
      deadline = nextDeadline;
      armDeadline();
    },
  };
}

/** A lifecycle port for repository tests and non-React-Native hosts. */
export function createManualLifecycle(initiallyActive = true): Lifecycle & {
  active(): void;
  background(): void;
  reconnect(): void;
} {
  let active = initiallyActive;
  const listeners = new Set<(signal: LifecycleSignal) => void>();
  function emit(signal: LifecycleSignal) {
    for (const listener of [...listeners]) listener(signal);
  }
  return {
    isActive: () => active,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    active() {
      active = true;
      emit('active');
    },
    background() {
      active = false;
      emit('background');
    },
    reconnect() {
      emit('reconnect');
    },
  };
}
