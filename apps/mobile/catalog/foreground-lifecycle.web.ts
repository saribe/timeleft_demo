import type { IdleScheduler, Lifecycle } from '@timeleft/events-core';

/** Browser test-surface equivalent of the React Native foreground lifecycle adapter. */
export function createReactNativeLifecycle(): Lifecycle {
  return {
    isActive: () => document.visibilityState === 'visible',
    subscribe(listener) {
      const visibility = () => listener(document.visibilityState === 'visible' ? 'active' : 'background');
      const reconnect = () => listener('reconnect');
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('online', reconnect);
      return () => {
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('online', reconnect);
      };
    },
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
