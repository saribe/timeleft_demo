import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';

import type { IdleScheduler, Lifecycle } from '@timeleft/events-core';

/** React Native adapters for ADR-0013. They are isolated from the web Storybook bundle. */
export function createReactNativeLifecycle(): Lifecycle {
  return {
    isActive: () => AppState.currentState === 'active',
    subscribe(listener) {
      const appState = AppState.addEventListener('change', (nextState) => {
        listener(nextState === 'active' ? 'active' : 'background');
      });
      let connected: boolean | undefined;
      const network = NetInfo.addEventListener((state) => {
        const nextConnected = state.isConnected === true && state.isInternetReachable !== false;
        if (connected === false && nextConnected) listener('reconnect');
        connected = nextConnected;
      });
      return () => {
        appState.remove();
        network();
      };
    },
  };
}

export const reactNativeIdleScheduler: IdleScheduler = {
  runAtIdle(callback) {
    const runtime = globalThis as typeof globalThis & {
      requestIdleCallback?: (work: () => void) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (runtime.requestIdleCallback && runtime.cancelIdleCallback) {
      const handle = runtime.requestIdleCallback(callback);
      return () => runtime.cancelIdleCallback?.(handle);
    }
    const timer = setTimeout(callback, 0);
    return () => clearTimeout(timer);
  },
  setTimeout(callback, delayMs) {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
  },
};
