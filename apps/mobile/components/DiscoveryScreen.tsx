import { FlashList } from '@shopify/flash-list';
import { DEFAULT_EVENT_STATUSES, EVENT_STATUSES, type CatalogState, type EventStatus } from '@timeleft/events-core';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useCatalog, useCatalogState, useEventQuery } from '@/catalog/CatalogProvider';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRow } from './EventRow';
import { LastUpdated } from './LastUpdated';
import { StatusSummary } from './StatusSummary';

type ReadyState = Extract<CatalogState, { status: 'ready' }>;

function EventList({ indexes, state }: { indexes: readonly number[]; state: ReadyState }) {
  const catalog = useCatalog();
  const router = useRouter();
  const keyOf = useCallback((index: number) => catalog.event(index).id, [catalog]);
  const openDetails = useCallback((id: string) => router.push({ pathname: '/events/[id]', params: { id } }), [router]);
  const renderRow = useCallback(
    ({ item }: { item: number }) => (
      <View className="px-screen-x pb-xs">
        <EventRow index={item} onPress={openDetails} />
      </View>
    ),
    [openDetails],
  );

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

function toggled(statuses: readonly EventStatus[], status: EventStatus): readonly EventStatus[] {
  return statuses.includes(status)
    ? statuses.filter((each) => each !== status)
    : EVENT_STATUSES.filter((each) => each === status || statuses.includes(each));
}

export function DiscoveryScreen({
  initialStatuses = DEFAULT_EVENT_STATUSES,
}: {
  initialStatuses?: readonly EventStatus[];
}) {
  const catalog = useCatalog();
  const state = useCatalogState();
  const [statuses, setStatuses] = useState(initialStatuses);
  const selection = useMemo(() => ({ statuses }), [statuses]);
  const answer = useEventQuery(selection);
  const toggleStatus = useCallback((status: EventStatus) => setStatuses((current) => toggled(current, status)), []);

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  if (!answer || state.status !== 'ready') return <EventListSkeleton />;
  return (
    <View className="flex-1 bg-canvas">
      <StatusSummary summary={answer.summary} selected={statuses} onToggle={toggleStatus} />
      <EventList indexes={answer.indexes} state={state} />
    </View>
  );
}
