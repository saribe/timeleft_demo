import { FlashList } from '@shopify/flash-list';
import type { CatalogState } from '@timeleft/events-core';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { useCatalog, useCatalogState, useEventIndexes } from '@/catalog/CatalogProvider';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRow } from './EventRow';
import { LastUpdated } from './LastUpdated';

function renderRow({ item }: { item: number }) {
  return (
    <View className="px-screen-x pb-xs">
      <EventRow index={item} />
    </View>
  );
}

type ReadyState = Extract<CatalogState, { status: 'ready' }>;

function EventList({ indexes, state }: { indexes: readonly number[]; state: ReadyState }) {
  const catalog = useCatalog();
  const keyOf = useCallback((index: number) => catalog.event(index).id, [catalog]);

  // Only a pull shows the spinner; background revalidations stay quiet.
  const [pulled, setPulled] = useState(false);
  if (pulled && !state.revalidating) setPulled(false);
  const onRefresh = useCallback(() => {
    setPulled(true);
    catalog.refresh();
  }, [catalog]);

  return (
    <FlashList
      data={indexes}
      renderItem={renderRow}
      keyExtractor={keyOf}
      refreshing={pulled && state.revalidating}
      onRefresh={onRefresh}
      ListHeaderComponent={
        <LastUpdated lastUpdatedAt={state.lastUpdatedAt} revalidating={state.revalidating} offline={state.offline} />
      }
    />
  );
}

export function DiscoveryScreen() {
  const catalog = useCatalog();
  const state = useCatalogState();
  const indexes = useEventIndexes();

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  return (
    <View className="flex-1 bg-canvas">
      {indexes && state.status === 'ready' ? <EventList indexes={indexes} state={state} /> : <EventListSkeleton />}
    </View>
  );
}
