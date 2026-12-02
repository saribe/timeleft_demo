import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { formatLastUpdated } from './format';

function useMinuteClock(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** A subtle line saying how current the shown Event Catalog is. */
export function LastUpdated({
  lastUpdatedAt,
  revalidating,
  offline,
}: {
  lastUpdatedAt: number;
  revalidating: boolean;
  offline: boolean;
}) {
  const now = useMinuteClock();
  return (
    <View className="flex-row items-center justify-center gap-xxs px-screen-x py-xs">
      {offline && !revalidating ? <Text className="type-caption text-content-accent">Offline ·</Text> : null}
      <Text className="type-caption text-content-tertiary">
        {revalidating ? 'Checking for updates…' : formatLastUpdated(lastUpdatedAt, now)}
      </Text>
    </View>
  );
}
