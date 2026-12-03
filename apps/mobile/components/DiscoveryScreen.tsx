import { FlashList } from '@shopify/flash-list';
import type { CatalogState, CitySelection, Selection } from '@timeleft/events-core';
import { useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useCatalog, useCatalogState, useEventQuery } from '@/catalog/CatalogProvider';
import { restoreCityPreference, type CityPreferenceStore } from '@/catalog/city-preference';
import { deviceCityPreference } from '@/catalog/city-preference-device';
import { eventTypeStyle } from '@/theme/event-types';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRow } from './EventRow';
import { FindCityScreen } from './FindCityScreen';
import { LastUpdated } from './LastUpdated';

type ReadyState = Extract<CatalogState, { status: 'ready' }>;
type ListItem = { readonly kind: 'heading'; readonly title: string } | { readonly kind: 'event'; readonly index: number };

function EventList({
  indexes,
  happeningSoon,
  groups,
  state,
  onOpenDetails,
}: {
  indexes: readonly number[];
  happeningSoon: readonly number[];
  groups: readonly { title: string; indexes: readonly number[] }[];
  state: ReadyState;
  onOpenDetails: (id: string) => void;
}) {
  const catalog = useCatalog();
  const items = useMemo(
    () =>
      groups.flatMap(({ title, indexes: sectionIndexes }) => [
        { kind: 'heading' as const, title },
        ...sectionIndexes.map((index) => ({ kind: 'event' as const, index })),
      ]),
    [groups],
  );
  const keyOf = useCallback(
    (item: ListItem) => (item.kind === 'heading' ? `heading-${item.title}` : catalog.event(item.index).id),
    [catalog],
  );
  const renderRow = useCallback(
    ({ item }: { item: ListItem }) =>
      item.kind === 'heading' ? (
        <Text accessibilityRole="header" className="type-title-section px-screen-x pb-xs pt-md text-content">
          {item.title}
        </Text>
      ) : (
        <View className="px-screen-x pb-xs">
          <EventRow index={item.index} onPress={onOpenDetails} />
        </View>
      ),
    [onOpenDetails],
  );

  // Only a pull shows the spinner; background revalidations stay quiet.
  const [pulled, setPulled] = useState(false);
  if (pulled && !state.revalidating) setPulled(false);
  const onRefresh = useCallback(() => {
    setPulled(true);
    catalog.refresh();
  }, [catalog]);

  const header = (
    <View>
      <LastUpdated lastUpdatedAt={state.lastUpdatedAt} revalidating={state.revalidating} offline={state.offline} />
      {happeningSoon.length > 0 ? (
        <View className="pt-sm">
          <Text accessibilityRole="header" className="type-title-section px-screen-x pb-xs text-content">
            Happening Soon
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-sm px-screen-x pb-sm">
            {happeningSoon.map((index) => (
              <View key={catalog.event(index).id} style={{ width: 300 }}>
                <EventRow index={index} onPress={onOpenDetails} />
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );

  return (
    <FlashList
      data={items}
      renderItem={renderRow}
      keyExtractor={keyOf}
      refreshing={pulled && state.revalidating}
      onRefresh={onRefresh}
      ListHeaderComponent={header}
    />
  );
}

function TypePills({
  facets,
  selected,
  onToggle,
}: {
  facets: readonly { value: string; count: number }[];
  selected: readonly string[];
  onToggle: (value: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-grow-0" contentContainerClassName="items-center gap-xs px-screen-x py-xs">
      {facets.map(({ value, count }) => {
        const label = eventTypeStyle(value).label;
        const isSelected = selected.includes(value);
        return (
          <Pressable
            key={value}
            accessibilityRole="checkbox"
            accessibilityLabel={`${label}, ${count} Event${count === 1 ? '' : 's'}`}
            accessibilityState={{ checked: isSelected }}
            aria-checked={isSelected}
            onPress={() => onToggle(value)}
            className={`rounded-full border-thin px-sm py-xs ${isSelected ? 'border-line-inverse bg-surface-inverse' : 'border-line bg-surface'}`}>
            <Text className={`type-body ${isSelected ? 'text-content-inverse' : 'text-content'}`}>
              {label} · {count}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function DiscoveryScreen({
  initialSearch = '',
  initialTypes = [],
  initialCity,
  focusCount = 1,
  focused = true,
  cityPreference = deviceCityPreference,
}: {
  initialSearch?: string;
  initialTypes?: readonly string[];
  initialCity?: CitySelection;
  focusCount?: number;
  focused?: boolean;
  cityPreference?: CityPreferenceStore;
}) {
  const catalog = useCatalog();
  const state = useCatalogState();
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const deferredSearch = useDeferredValue(search);
  const [selection, setSelection] = useState<Partial<Selection>>({ types: initialTypes, city: initialCity });
  const [cityLoaded, setCityLoaded] = useState(false);
  const [restoredCity, setRestoredCity] = useState<{ city: string; country: string }>();
  const querySelection = useMemo(() => restoredCity ? { ...selection, city: restoredCity, search: deferredSearch } : undefined, [deferredSearch, selection, restoredCity]);
  const answer = useEventQuery(querySelection);
  const [choosingCity, setChoosingCity] = useState(false);
  const [listResetKey, setListResetKey] = useState(0);
  const savedCity = useRef<{ city: string; country: string } | undefined>(undefined);
  const previousFocusCount = useRef(focusCount);
  const openedDetails = useRef(false);
  const catalogVersion = state.status === 'ready' ? state.catalogVersion : undefined;
  const selectedCity = restoredCity;

  useEffect(() => {
    if (!choosingCity || !focused) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setChoosingCity(false);
      return true;
    });
    return () => subscription.remove();
  }, [choosingCity, focused]);

  const openDetails = useCallback((id: string) => {
    openedDetails.current = true;
    router.push({ pathname: '/events/[id]', params: { id } });
  }, [router]);

  useEffect(() => {
    if (focusCount === previousFocusCount.current) return;
    previousFocusCount.current = focusCount;
    if (focusCount <= 1 || openedDetails.current) {
      openedDetails.current = false;
      return;
    }
    setSearch('');
    setSelection((current) => ({ ...current, city: current.city ?? savedCity.current, types: [] }));
    setListResetKey((current) => current + 1);
  }, [focusCount]);

  useEffect(() => {
    if (state.status !== 'ready') return;
    let active = true;
    void restoreCityPreference(cityPreference, catalog).then((city) => {
      if (active) {
        if (savedCity.current && !city) {
          setSearch('');
          setSelection({});
          setChoosingCity(false);
          setListResetKey((current) => current + 1);
        }
        savedCity.current = city;
        setRestoredCity(city);
        setCityLoaded(true);
      }
    }).catch(() => {
      if (!active) return;
      savedCity.current = undefined;
      setRestoredCity(undefined);
      setCityLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [catalog, catalogVersion, cityPreference, state.status]);

  useEffect(() => {
    const city = savedCity.current;
    if (!cityLoaded || !city || selection.city) return;
    setSelection((current) => ({ ...current, city }));
  }, [cityLoaded, selection.city]);

  const confirmCity = useCallback((city: { city: string; country: string }) => {
    savedCity.current = city;
    setRestoredCity(city);
    setSearch('');
    setSelection({ city });
    setListResetKey((current) => current + 1);
    setChoosingCity(false);
  }, []);

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  if (state.status !== 'ready' || !cityLoaded) return <EventListSkeleton />;
  if (!selectedCity) {
    return <FindCityScreen cityPreference={cityPreference} onConfirm={confirmCity} />;
  }
  if (!answer) return <EventListSkeleton />;
  return (
    <View className="flex-1">
      <View
        className="flex-1 bg-canvas"
        aria-hidden={choosingCity}
        importantForAccessibility={choosingCity ? 'no-hide-descendants' : 'auto'}
        pointerEvents={choosingCity ? 'none' : 'auto'}>
        {selectedCity ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Change city from ${selectedCity.city}, ${selectedCity.country}`}
            onPress={() => setChoosingCity(true)}
            className="flex-row items-center justify-between px-screen-x pb-xs pt-sm">
            <Text className="type-title-section text-content">{selectedCity.city}</Text>
            <Text className="type-link text-content">Change city</Text>
          </Pressable>
        ) : null}
        <View className="flex-row items-center gap-sm px-screen-x py-sm">
          <TextInput
            accessibilityLabel="Search Events"
            className="flex-1 rounded-md bg-surface px-md py-sm text-body text-ink"
            value={search}
            onChangeText={setSearch}
            placeholder="Search Events"
          />
          {search && answer.indexes.length > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')}>
              <Text className="text-body font-medium text-accent">Clear</Text>
            </Pressable>
          ) : null}
        </View>
        <TypePills
          facets={answer.facets.types}
          selected={selection.types ?? []}
          onToggle={(value) =>
            setSelection((current) => ({
              ...current,
              types: current.types?.includes(value)
                ? current.types.filter((type) => type !== value)
                : [...(current.types ?? []), value],
            }))
          }
        />
        {answer.indexes.length === 0 ? (
          <View className="flex-1 items-center justify-center gap-sm px-screen-x">
            <Text accessibilityRole="header" className="type-title-section text-content">
              No Events match your search and Event Types
            </Text>
            {search ? (
              <Pressable accessibilityRole="button" onPress={() => setSearch('')}>
                <Text className="type-link text-content">Clear search</Text>
              </Pressable>
            ) : null}
            {selection.types?.length ? (
              <Pressable accessibilityRole="button" onPress={() => setSelection((current) => ({ ...current, types: [] }))}>
                <Text className="type-link text-content">Clear Event Type filters</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <EventList
            key={listResetKey}
            indexes={answer.indexes}
            happeningSoon={answer.happeningSoon}
            groups={answer.groups}
            state={state}
            onOpenDetails={openDetails}
          />
        )}
      </View>
      {choosingCity ? (
        <View className="absolute inset-0 bg-canvas" accessibilityViewIsModal>
          <FindCityScreen cityPreference={cityPreference} onConfirm={confirmCity} onCancel={() => setChoosingCity(false)} />
        </View>
      ) : null}
    </View>
  );
}
