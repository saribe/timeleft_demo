import type { CityCatalogEntry, CitySelection } from '@timeleft/events-core';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useCatalog, useCatalogState } from '@/catalog/CatalogProvider';
import { restoreCityPreference, type CityPreferenceStore } from '@/catalog/city-preference';
import { deviceCityPreference } from '@/catalog/city-preference-device';

import { CatalogError } from './CatalogError';
import { EventListSkeleton } from './EventListSkeleton';

function sameCity(left: CitySelection | undefined, right: CitySelection | undefined): boolean {
  return left?.city === right?.city && left?.country === right?.country;
}

function CityRow({
  entry,
  selected,
  onSelect,
}: {
  entry: CityCatalogEntry;
  selected: boolean;
  onSelect: (selection: CitySelection) => void;
}) {
  const { selection } = entry;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${selection.city}, ${selection.country}`}
      className="flex-row items-center gap-sm border-b-thin border-line px-screen-x py-md"
      onPress={() => onSelect(selection)}
    >
      <View className={`h-md w-md items-center justify-center rounded-full border-thin ${selected ? 'border-accent' : 'border-line'}`}>
        {selected ? <View className="h-xs w-xs rounded-full bg-accent" /> : null}
      </View>
      <Text className="text-title-card text-content">{entry.flag}</Text>
      <View className="flex-1">
        <Text className="type-body font-medium text-content">{selection.city}</Text>
        {entry.showCountry ? <Text className="type-caption text-content-secondary">{selection.country}</Text> : null}
      </View>
      <Text className="type-caption text-content-secondary">{entry.eventCount} Events</Text>
    </Pressable>
  );
}

/** A transient City Selection draft; it becomes persistent only on confirmation. */
export function FindCityScreen({
  cityPreference = deviceCityPreference,
  initialSearch = '',
  onConfirm,
}: {
  cityPreference?: CityPreferenceStore;
  initialSearch?: string;
  onConfirm?: (selection: CitySelection) => void;
}) {
  const catalog = useCatalog();
  const state = useCatalogState();
  const [search, setSearch] = useState(initialSearch);
  const [savedCity, setSavedCity] = useState<CitySelection>();
  const [draft, setDraft] = useState<CitySelection>();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (state.status !== 'ready') return;
    let active = true;
    void restoreCityPreference(cityPreference, catalog).then((selection) => {
      if (!active) return;
      setSavedCity(selection);
      setDraft(selection);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [catalog, cityPreference, state.status]);

  const cities = catalog.findCities(search, savedCity);
  const selectedCityIsVisible = cities.some((entry) => sameCity(draft, entry.selection));
  const confirm = async () => {
    if (!draft || !selectedCityIsVisible) return;
    await cityPreference.setCity(draft);
    onConfirm?.(draft);
  };

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  if (state.status !== 'ready' || !loaded) return <EventListSkeleton />;

  return (
    <View className="flex-1 bg-canvas">
      <View className="gap-sm px-screen-x py-md">
        <Text accessibilityRole="header" className="type-title-section text-content">
          Find city
        </Text>
        <TextInput
          accessibilityLabel="Find city"
          className="rounded-md bg-surface px-md py-sm text-body text-ink"
          value={search}
          onChangeText={setSearch}
          placeholder="Search cities and Countries"
        />
      </View>
      <ScrollView accessibilityRole="radiogroup" className="flex-1">
        {cities.map((entry) => (
          <CityRow key={`${entry.selection.country}\u0000${entry.selection.city}`} entry={entry} selected={sameCity(draft, entry.selection)} onSelect={setDraft} />
        ))}
      </ScrollView>
      <View className="border-t-thin border-line px-screen-x py-md">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !selectedCityIsVisible }}
          disabled={!selectedCityIsVisible}
          className={`items-center rounded-md px-md py-sm ${selectedCityIsVisible ? 'bg-accent' : 'bg-surface'}`}
          onPress={() => void confirm()}
        >
          <Text className={`type-body font-medium ${selectedCityIsVisible ? 'text-content-inverse' : 'text-content-secondary'}`}>Confirm</Text>
        </Pressable>
      </View>
    </View>
  );
}
