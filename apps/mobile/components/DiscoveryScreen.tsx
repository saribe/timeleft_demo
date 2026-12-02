import { FlashList } from '@shopify/flash-list';
import { DEFAULT_EVENT_STATUSES, EVENT_STATUSES, type CatalogState, type EventStatus, type Selection } from '@timeleft/events-core';
import { useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useCatalog, useCatalogState, useEventQuery } from '@/catalog/CatalogProvider';
import { deviceCityPreference } from '@/catalog/city-preference-device';
import { restoreCityPreference, type CityPreferenceStore } from '@/catalog/city-preference';

import { CatalogError } from './CatalogError';
import { EventFilters, resetSelection } from './EventFilters';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRow } from './EventRow';
import { FindCityScreen } from './FindCityScreen';
import { LastUpdated } from './LastUpdated';
import { StatusSummary } from './StatusSummary';
import { groupEventIndexes } from './time-sections';

type ReadyState = Extract<CatalogState, { status: 'ready' }>;
type ListItem = { readonly kind: 'heading'; readonly title: string } | { readonly kind: 'event'; readonly index: number };

function EventList({ indexes, state, showCity }: { indexes: readonly number[]; state: ReadyState; showCity: boolean }) {
  const catalog = useCatalog();
  const router = useRouter();
  const items = useMemo(
    () =>
      groupEventIndexes(indexes, (index) => catalog.event(index)).flatMap(({ title, indexes: sectionIndexes }) => [
        { kind: 'heading' as const, title },
        ...sectionIndexes.map((index) => ({ kind: 'event' as const, index })),
      ]),
    [catalog, indexes],
  );
  const keyOf = useCallback(
    (item: ListItem) => (item.kind === 'heading' ? `heading-${item.title}` : catalog.event(item.index).id),
    [catalog],
  );
  const openDetails = useCallback((id: string) => router.push({ pathname: '/events/[id]', params: { id } }), [router]);
  const renderRow = useCallback(
    ({ item }: { item: ListItem }) =>
      item.kind === 'heading' ? (
        <Text accessibilityRole="header" className="type-title-section px-screen-x pb-xs pt-md text-content">
          {item.title}
        </Text>
      ) : (
        <View className="px-screen-x pb-xs">
          <EventRow index={item.index} showCity={showCity} onPress={openDetails} />
        </View>
      ),
    [openDetails, showCity],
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
      data={items}
      renderItem={renderRow}
      keyExtractor={keyOf}
      refreshing={pulled && state.revalidating}
      onRefresh={onRefresh}
      ListHeaderComponent={<LastUpdated lastUpdatedAt={state.lastUpdatedAt} revalidating={state.revalidating} offline={state.offline} />}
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
  initialCity,
  cityPreference = deviceCityPreference,
}: {
  initialStatuses?: readonly EventStatus[];
  initialSearch?: string;
  initialCity?: string;
  cityPreference?: CityPreferenceStore;
}) {
  const catalog = useCatalog();
  const state = useCatalogState();
  const [search, setSearch] = useState(initialSearch);
  const deferredSearch = useDeferredValue(search);
  const [selection, setSelection] = useState<Selection>({ statuses: initialStatuses, city: initialCity, dateWindow: 'any', sort: 'soonest' });
  const querySelection = useMemo(() => ({ ...selection, search: deferredSearch }), [deferredSearch, selection]);
  const answer = useEventQuery(querySelection);
  const [cityLoaded, setCityLoaded] = useState(false);
  const [restoredCity, setRestoredCity] = useState<{ city: string; country: string }>();
  const savedCity = useRef<{ city: string; country: string } | undefined>(undefined);
  const selectedStatuses = selection.statuses ?? DEFAULT_EVENT_STATUSES;
  const catalogVersion = state.status === 'ready' ? state.catalogVersion : undefined;
  const toggleStatus = useCallback(
    (status: EventStatus) => setSelection((current) => ({ ...current, statuses: toggled(current.statuses ?? DEFAULT_EVENT_STATUSES, status) })),
    [],
  );

  useEffect(() => {
    if (state.status !== 'ready') return;
    let active = true;
    void restoreCityPreference(cityPreference, catalog).then((city) => {
      if (active) {
        savedCity.current = city;
        setRestoredCity(city);
        setCityLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [catalog, catalogVersion, cityPreference, state.status]);

  useEffect(() => {
    const city = savedCity.current;
    if (!cityLoaded || !city || !answer || selection.city) return;
    if (answer.facets.cities.some(({ value }) => value === city.city)) {
      setSelection((current) => ({ ...current, country: city.country, city: city.city }));
    }
  }, [answer, cityLoaded, selection.city]);

  const changeSelection = useCallback(
    (next: Selection) => {
      setSelection(next);
      const nextCity =
        typeof next.city === 'object'
          ? next.city
          : next.city && next.country
            ? { city: next.city, country: next.country }
            : undefined;
      const currentCity =
        typeof selection.city === 'object'
          ? selection.city
          : selection.city && selection.country
            ? { city: selection.city, country: selection.country }
            : undefined;
      if (nextCity?.city !== currentCity?.city || nextCity?.country !== currentCity?.country) {
        void cityPreference.setCity(nextCity);
      }
    },
    [cityPreference, selection.city, selection.country],
  );
  const confirmCity = useCallback((city: { city: string; country: string }) => {
    savedCity.current = city;
    setRestoredCity(city);
    setSearch('');
    setSelection({ statuses: initialStatuses, country: city.country, city: city.city, dateWindow: 'any', sort: 'soonest' });
  }, [initialStatuses]);

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  if (!answer || state.status !== 'ready') return <EventListSkeleton />;
  if (cityLoaded && !restoredCity && !selection.city) {
    return <FindCityScreen cityPreference={cityPreference} onConfirm={confirmCity} />;
  }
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
      <StatusSummary summary={answer.summary} selected={selectedStatuses} onToggle={toggleStatus} />
      <EventFilters selection={selection} facets={answer.facets} onChange={changeSelection} />
      {answer.indexes.length === 0 ? (
        <View className="flex-1 items-center justify-center gap-sm px-screen-x">
          <Text accessibilityRole="header" className="type-title-section text-content">
            No Events match these filters
          </Text>
          <Pressable accessibilityRole="button" onPress={() => changeSelection(resetSelection())}>
            <Text className="type-link text-content">Reset filters</Text>
          </Pressable>
        </View>
      ) : (
        <EventList indexes={answer.indexes} state={state} showCity={!selection.city} />
      )}
    </View>
  );
}
