import type { CityCatalogEntry, CitySelection } from '@timeleft/events-core';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={`${selection.city}, ${selection.country}, ${entry.eventCount} Event${entry.eventCount === 1 ? '' : 's'}`}
      className="flex-row items-center gap-sm border-b-thin border-line-subtle px-md py-md"
      onPress={() => onSelect(selection)}
    >
      <View className={`h-md w-md items-center justify-center rounded-full border-medium ${selected ? 'border-line-strong' : 'border-line'}`}>
        {selected ? <View className="h-xs w-xs rounded-full bg-surface-inverse" /> : null}
      </View>
      <Text className="type-title-body">{entry.flag}</Text>
      <View className="flex-1">
        <Text className="type-body-lg-strong text-content">{selection.city}</Text>
        {entry.showCountry ? <Text className="type-caption text-content-secondary">{selection.country}</Text> : null}
      </View>
      <Text className="type-body text-content-tertiary">{entry.eventCount} events</Text>
    </Pressable>
  );
}

/** A transient City Selection draft; it becomes persistent only on confirmation. */
export function FindCityScreen({
  cityPreference = deviceCityPreference,
  initialSearch = '',
  onConfirm,
  onCancel,
}: {
  cityPreference?: CityPreferenceStore;
  initialSearch?: string;
  onConfirm?: (selection: CitySelection) => void;
  onCancel?: () => void;
}) {
  const catalog = useCatalog();
  const insets = useSafeAreaInsets();
  const state = useCatalogState();
  const [search, setSearch] = useState(initialSearch);
  const [savedCity, setSavedCity] = useState<CitySelection>();
  const [draft, setDraft] = useState<CitySelection>();
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (state.status !== 'ready') return;
    let active = true;
    void restoreCityPreference(cityPreference, catalog).then((selection) => {
      if (!active) return;
      setSavedCity(selection);
      setDraft(selection);
      setLoaded(true);
    }).catch(() => {
      if (!active) return;
      setSaveError(true);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [catalog, cityPreference, state.status]);

  const cities = catalog.findCities(search, savedCity);
  const selectedCityIsVisible = cities.some((entry) => sameCity(draft, entry.selection));
  const confirm = async () => {
    if (!draft || !selectedCityIsVisible || saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      await cityPreference.setCity(draft);
      onConfirm?.(draft);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  if (state.status === 'error') return <CatalogError onRetry={catalog.refresh} />;
  if (state.status !== 'ready' || !loaded) return <EventListSkeleton />;

  return (
    <View style={{ paddingTop: insets.top }} className="flex-1 bg-canvas">
      <View className="px-screen-x pb-md pt-0">
        <View className="mb-xs flex-row items-center justify-between">
          {savedCity && onCancel ? <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={onCancel} className="h-xl w-xl items-center justify-center"><Text className="type-title-subsection text-content">‹</Text></Pressable> : <View className="h-xl" />}
          <View className="h-xl" />
        </View>
        <Text accessibilityRole="header" className="type-display-sm text-content">Meet people{'\n'}around the world</Text>
        <Text className="type-body-lg text-content-tertiary">50 countries. 197 cities.</Text>
        <TextInput
          accessibilityLabel="Find city"
          className="mt-xl rounded-input border-thin border-line-subtle bg-surface px-lg py-md type-body-lg text-content"
          value={search}
          onChangeText={setSearch}
          placeholder="⌕  Your city"
        />
      </View>
      <ScrollView accessibilityRole="radiogroup" className="mx-screen-x mb-md flex-1 rounded-xl border-thin border-line-subtle bg-surface px-md">
        {cities.map((entry) => (
          <CityRow key={`${entry.selection.country}\u0000${entry.selection.city}`} entry={entry} selected={sameCity(draft, entry.selection)} onSelect={setDraft} />
        ))}
      </ScrollView>
      <View className="border-t-thin border-line-subtle bg-canvas px-screen-x pb-md pt-sm">
        {saveError ? <Text accessibilityRole="alert" className="type-caption text-content-danger">Could not save your city. Please try again.</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !selectedCityIsVisible || saving }}
          disabled={!selectedCityIsVisible || saving}
          className={`items-center rounded-full px-md py-md ${selectedCityIsVisible ? 'bg-surface-inverse' : 'bg-content-tertiary'}`}
          onPress={() => void confirm()}
        >
          <Text className="type-body-lg-strong text-content-inverse">Confirm</Text>
        </Pressable>
      </View>
    </View>
  );
}
