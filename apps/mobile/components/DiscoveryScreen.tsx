import { FlashList } from '@shopify/flash-list';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useCatalog, useCatalogState, useEventIndexes } from '@/catalog/CatalogProvider';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRow } from './EventRow';

function renderRow({ item }: { item: number }) {
  return (
    <View className="px-screen-x pb-xs">
      <EventRow index={item} />
    </View>
  );
}

function EventList({ indexes }: { indexes: readonly number[] }) {
  const catalog = useCatalog();
  const keyOf = useCallback((index: number) => catalog.event(index).id, [catalog]);
  return (
    <FlashList
      data={indexes}
      renderItem={renderRow}
      keyExtractor={keyOf}
      ListHeaderComponent={<View className="h-xs" />}
    />
  );
}

export function DiscoveryScreen() {
  const catalog = useCatalog();
  const state = useCatalogState();
  const indexes = useEventIndexes();

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  return (
    <View className="flex-1 bg-canvas">{indexes ? <EventList indexes={indexes} /> : <EventListSkeleton />}</View>
  );
}
