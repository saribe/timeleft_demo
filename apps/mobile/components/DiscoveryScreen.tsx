import { FlashList } from '@shopify/flash-list';
import { DEFAULT_EVENT_STATUSES, EVENT_STATUSES, type CatalogState, type EventStatus } from '@timeleft/events-core';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useCatalog, useCatalogState, useEventQuery } from '@/catalog/CatalogProvider';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRow } from './EventRow';
import { LastUpdated } from './LastUpdated';
import { StatusSummary } from './StatusSummary';

function renderRow({ item }: { item: number }) {
  return (
    <View className="px-screen-x pb-xs">
      <EventRow index={item} />
    </View>
  );
}

type ReadyState = Extract<CatalogState, { status: 'ready' }>;

function EventList({
  indexes,
  state,
  onClear,
}: {
  indexes: readonly number[];
  state: ReadyState;
  onClear: () => void;
}) {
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
        <>
          <LastUpdated lastUpdatedAt={state.lastUpdatedAt} revalidating={state.revalidating} offline={state.offline} />
          {indexes.length === 0 ? (
            <View className="items-center gap-sm px-screen-x py-xl">
              <Text className="text-body font-medium text-ink">No Events match this Selection</Text>
              <Pressable accessibilityRole="button" onPress={onClear}>
                <Text className="text-body font-medium text-accent">Clear filters</Text>
              </Pressable>
            </View>
          ) : null}
        </>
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
  initialSearch = '',
}: {
  initialStatuses?: readonly EventStatus[];
  initialSearch?: string;
}) {
  const catalog = useCatalog();
  const state = useCatalogState();
  const [statuses, setStatuses] = useState(initialStatuses);
  const [search, setSearch] = useState(initialSearch);
  const deferredSearch = useDeferredValue(search);
  const selection = useMemo(() => ({ statuses, search: deferredSearch }), [deferredSearch, statuses]);
  const answer = useEventQuery(selection);
  const toggleStatus = useCallback((status: EventStatus) => setStatuses((current) => toggled(current, status)), []);
  const clear = useCallback(() => {
    setSearch('');
    setStatuses(DEFAULT_EVENT_STATUSES);
  }, []);

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  if (!answer || state.status !== 'ready') return <EventListSkeleton />;
  return (
    <View className="flex-1 bg-canvas">
      <View className="flex-row items-center gap-sm px-screen-x py-sm">
        <TextInput
          accessibilityLabel="Search Events"
          className="flex-1 rounded-md bg-surface px-md py-sm text-body text-ink"
          value={search}
          onChangeText={setSearch}
          placeholder="Search Events"
        />
        {search ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')}>
            <Text className="text-body font-medium text-accent">Clear</Text>
          </Pressable>
        ) : null}
      </View>
      <StatusSummary summary={answer.summary} selected={statuses} onToggle={toggleStatus} />
      <EventList indexes={answer.indexes} state={state} onClear={clear} />
    </View>
  );
}
