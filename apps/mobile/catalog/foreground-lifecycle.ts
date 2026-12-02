import type { IdleScheduler, Lifecycle } from '@timeleft/events-core';

/** Fallback used by TypeScript; Metro selects the platform-specific lifecycle adapter at runtime. */
export function createReactNativeLifecycle(): Lifecycle {
  return {
    isActive: () => true,
    subscribe: () => () => {},
  };
}

export const reactNativeIdleScheduler: IdleScheduler = {
  runAtIdle(callback) {
    const timer = setTimeout(callback, 0);
    return () => clearTimeout(timer);
  },
  setTimeout(callback, delayMs) {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
  },
};
