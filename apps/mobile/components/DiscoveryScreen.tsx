import { FlashList } from '@shopify/flash-list';
import type { CatalogState, CitySelection, EventView, Selection } from '@timeleft/events-core';
import { SymbolView } from 'expo-symbols';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { Easing, Keyframe, ReduceMotion } from 'react-native-reanimated';

import { useCatalog, useCatalogState, useEventQuery } from '@/catalog/CatalogProvider';
import { restoreCityPreference, type CityPreferenceStore } from '@/catalog/city-preference';
import { deviceCityPreference } from '@/catalog/city-preference-device';
import { colors } from '@/theme/colors';
import { eventTypeStyle } from '@/theme/event-types';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';
import { EventRowContent } from './EventRow';
import { FindCityScreen } from './FindCityScreen';
import { LastUpdated } from './LastUpdated';
import { useToast } from './useToast';

type ReadyState = Extract<CatalogState, { status: 'ready' }>;
type ListItem = { readonly kind: 'heading'; readonly title: string } | { readonly kind: 'event'; readonly index: number };

const cardEntrance = (delay: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 28 }, { scale: 0.8 }] },
    70: { opacity: 1, transform: [{ translateY: -5 }, { scale: 1.04 }], easing: Easing.out(Easing.cubic) },
    100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.out(Easing.cubic) },
  })
    .duration(360)
    .delay(delay)
    .reduceMotion(ReduceMotion.System);

function EventList({
  events,
  happeningSoon,
  groups,
  state,
  topContent,
  emptyContent,
  onOpenDetails,
}: {
  events: ReadonlyMap<number, EventView>;
  happeningSoon: readonly number[];
  groups: readonly { title: string; indexes: readonly number[] }[];
  state: ReadyState;
  topContent: ReactNode;
  emptyContent: ReactNode;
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
    (item: ListItem) => (item.kind === 'heading' ? `heading-${item.title}` : events.get(item.index)!.id),
    [events],
  );
  // Only stagger the first viewport; later virtualized rows must appear immediately.
  const renderRow = useCallback(
    ({ item, index }: { item: ListItem; index: number }) =>
      item.kind === 'heading' ? (
        <Text accessibilityRole="header" className="type-title-section px-screen-x pb-xs pt-md text-content">
          {item.title}
        </Text>
      ) : (
        <Animated.View
          entering={index < 5 ? cardEntrance((index - 1) * 70) : undefined}
          className="px-screen-x pb-xs">
          <EventRowContent event={events.get(item.index)!} onPress={() => onOpenDetails(events.get(item.index)!.id)} />
        </Animated.View>
      ),
    [events, onOpenDetails],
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
      {topContent}
      {happeningSoon.length > 0 ? (
        <View className="pt-sm">
          <Text accessibilityRole="header" className="type-title-section px-screen-x pb-xs text-content">
            Happening Soon
          </Text>
          <Text className="type-body-lg px-screen-x pb-md text-content-secondary">Book your spot before it&apos;s too late 🔥</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-sm px-screen-x pb-sm">
            {happeningSoon.map((index, rowIndex) => {
              const event = events.get(index)!;
              return (
                <Animated.View
                  key={event.id}
                  entering={rowIndex < 4 ? cardEntrance(rowIndex * 70) : undefined}
                  style={{ width: 300 }}>
                  <EventRowContent event={event} onPress={() => onOpenDetails(event.id)} />
                </Animated.View>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
      <View className="gap-xs px-screen-x pb-xs pt-md">
        <Text accessibilityRole="header" className="type-title-section text-content">Filtered events</Text>
        <Text className="type-body-lg text-content-tertiary">This week</Text>
      </View>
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
      ListEmptyComponent={emptyContent}
      ListFooterComponent={<LastUpdated lastUpdatedAt={state.lastUpdatedAt} revalidating={state.revalidating} offline={state.offline} />}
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
  const orderedFacets = facets
    .map((facet) => ({
      ...facet,
      label: { brunch: 'Coffee', drink: 'Drinks', run: 'Walk' }[facet.value.toLowerCase()] ?? eventTypeStyle(facet.value).label,
    }))
    .sort((left, right) => left.label.localeCompare(right.label));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-grow-0" contentContainerClassName="items-center gap-xs px-screen-x py-xs">
      {orderedFacets.map(({ value, count, label }) => {
        const isSelected = selected.includes(value);
        return (
          <Pressable
            key={value}
            accessibilityRole="checkbox"
            accessibilityLabel={`${eventTypeStyle(value).label}, ${count} Event${count === 1 ? '' : 's'}`}
            accessibilityState={{ checked: isSelected }}
            aria-checked={isSelected}
            onPress={() => onToggle(value)}
            className={`rounded-full border-thin px-md py-xs ${isSelected ? 'border-line-inverse bg-surface-inverse' : 'border-line bg-surface-muted'}`}>
            <Text className={`type-body-lg-strong ${isSelected ? 'text-content-inverse' : 'text-content'}`}>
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
  const [searchOpen, setSearchOpen] = useState(Boolean(initialSearch));
  const { showToast, toast } = useToast();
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
    let active = true;
    void restoreCityPreference(cityPreference, catalog).then((city) => {
      if (!active) return;
      savedCity.current = city;
      setRestoredCity(city);
      setSearch('');
      setSelection((current) => ({ ...current, city: city ?? undefined, types: [] }));
      setListResetKey((current) => current + 1);
    });
    return () => { active = false; };
  }, [catalog, cityPreference, focusCount]);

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
  const topContent = (
    <>
      <View className="flex-row items-center justify-between px-screen-x pb-sm pt-0">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Change city from ${selectedCity.city}, ${selectedCity.country}`}
          onPress={() => setChoosingCity(true)}
          className="flex-row items-center gap-xs">
          <Text className="type-title-screen text-content">{selectedCity.city}</Text>
          <SymbolView name={{ ios: 'mappin.circle', android: 'location_on', web: 'location_on' }} tintColor={colors.content.DEFAULT} size={26} />
        </Pressable>
        <View className="flex-row items-center gap-xs">
          <Pressable accessibilityRole="button" accessibilityLabel="Search events" onPress={() => setSearchOpen((open) => !open)} className="h-3xl w-3xl items-center justify-center rounded-full bg-surface shadow-sm">
            <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} tintColor={colors.content.DEFAULT} size={22} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Notifications" onPress={() => showToast()} className="h-3xl w-3xl items-center justify-center rounded-full bg-surface shadow-sm">
            <SymbolView name={{ ios: 'bell', android: 'notifications_none', web: 'notifications_none' }} tintColor={colors.content.DEFAULT} size={22} />
          </Pressable>
        </View>
      </View>
      {searchOpen ? (
        <View className="flex-row items-center gap-sm px-screen-x pb-xs">
          <TextInput accessibilityLabel="Search Events" className="flex-1 rounded-input bg-surface px-md py-sm type-body text-content" value={search} onChangeText={setSearch} placeholder="Search events" />
          {search ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')}><Text className="type-body-strong text-content-secondary">Clear</Text></Pressable> : null}
        </View>
      ) : null}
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
    </>
  );
  const emptyContent = (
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
  );
  return (
    <SafeAreaView edges={['top']} className="flex-1">
      <View
        className="flex-1 bg-canvas"
        aria-hidden={choosingCity}
        importantForAccessibility={choosingCity ? 'no-hide-descendants' : 'auto'}
        pointerEvents={choosingCity ? 'none' : 'auto'}>
        <EventList
          key={listResetKey}
          events={answer.events}
          happeningSoon={answer.happeningSoon}
          groups={answer.groups}
          state={state}
          topContent={topContent}
          emptyContent={emptyContent}
          onOpenDetails={openDetails}
        />
      </View>
      <Modal visible={choosingCity} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setChoosingCity(false)}>
        {choosingCity ? <FindCityScreen cityPreference={cityPreference} onConfirm={confirmCity} onCancel={() => setChoosingCity(false)} /> : null}
      </Modal>
      {toast}
    </SafeAreaView>
  );
}
