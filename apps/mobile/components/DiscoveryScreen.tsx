import { FlashList } from '@shopify/flash-list';
import { DEFAULT_EVENT_STATUSES, EVENT_STATUSES, type EventStatus } from '@timeleft/events-core';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useCatalog, useCatalogState, useEventQuery } from '@/catalog/CatalogProvider';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRow } from './EventRow';
import { StatusSummary } from './StatusSummary';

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
  return <FlashList data={indexes} renderItem={renderRow} keyExtractor={keyOf} />;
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
  if (!answer) return <EventListSkeleton />;
  return (
    <View className="flex-1 bg-canvas">
      <StatusSummary summary={answer.summary} selected={statuses} onToggle={toggleStatus} />
      <EventList indexes={answer.indexes} />
    </View>
  );
}
