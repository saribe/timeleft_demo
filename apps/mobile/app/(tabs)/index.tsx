import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { DiscoveryScreen } from '@/components/DiscoveryScreen';

export default function DiscoverScreen() {
  const [focusCount, setFocusCount] = useState(0);
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setFocusCount((count) => count + 1);
      return () => setFocused(false);
    }, []),
  );
  return <DiscoveryScreen focusCount={focusCount} focused={focused} />;
}
