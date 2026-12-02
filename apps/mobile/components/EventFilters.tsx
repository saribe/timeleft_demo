import type { DateWindow, EventSort, QueryFacets, Selection } from '@timeleft/events-core';
import { Pressable, ScrollView, Text, View } from 'react-native';

const DATE_WINDOWS: readonly { value: DateWindow; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'this-week', label: 'This week' },
  { value: 'this-month', label: 'This month' },
  { value: 'any', label: 'Any time' },
];
const SORTS: readonly { value: EventSort; label: string }[] = [
  { value: 'soonest', label: 'Soonest' },
  { value: 'spots-left', label: 'Most Spots Left' },
  { value: 'popular', label: 'Most popular' },
];

export function activeFilterCount(selection: Selection): number {
  const hasStatusFilter =
    selection.statuses !== undefined &&
    (selection.statuses.length !== 2 || !selection.statuses.includes('upcoming') || !selection.statuses.includes('live'));
  return [
    selection.country,
    selection.city,
    selection.zones?.length,
    selection.types?.length,
    hasStatusFilter,
    selection.dateWindow && selection.dateWindow !== 'any',
    selection.spotsLeftOnly,
    selection.sort && selection.sort !== 'soonest',
  ].filter(Boolean).length;
}

export function resetSelection(): Selection {
  return { statuses: undefined, dateWindow: 'any', sort: 'soonest' };
}

export function EventFilters({
  selection,
  facets,
  onChange,
}: {
  selection: Selection;
  facets: QueryFacets;
  onChange: (selection: Selection) => void;
}) {
  const count = activeFilterCount(selection);
  const toggle = (key: 'zones' | 'types', value: string) => {
    const current = selection[key] ?? [];
    onChange({ ...selection, [key]: current.includes(value) ? current.filter((item) => item !== value) : [...current, value] });
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-xs px-screen-x py-xs">
      <Chip label={selection.country ?? 'All countries'} onPress={() => cycle('country', facets.countries, selection, onChange)} />
      <Chip label={typeof selection.city === 'string' ? selection.city : selection.city?.city ?? 'All cities'} onPress={() => cycleCity(facets, selection, onChange)} />
      <Chip label={`Filters${count ? ` (${count})` : ''}`} selected={count > 0} onPress={() => onChange(resetSelection())} />
      <Chip label={selection.sort === 'spots-left' ? 'Most Spots Left' : selection.sort === 'popular' ? 'Most popular' : 'Soonest'} onPress={() => cycleSort(selection, onChange)} />
      <SheetSection title="Zones" options={facets.zones} selected={selection.zones ?? []} onToggle={(value) => toggle('zones', value)} />
      <SheetSection title="Types" options={facets.types} selected={selection.types ?? []} onToggle={(value) => toggle('types', value)} />
      <SheetSection
        title="Date"
        options={DATE_WINDOWS.map(({ value, label }) => ({ value, count: 0, label }))}
        selected={[selection.dateWindow ?? 'any']}
        onToggle={(value) => onChange({ ...selection, dateWindow: value as DateWindow })}
      />
      <Chip
        label="Spots Left"
        selected={selection.spotsLeftOnly}
        onPress={() => onChange({ ...selection, spotsLeftOnly: !selection.spotsLeftOnly })}
      />
    </ScrollView>
  );
}

function cycle(key: 'country', options: QueryFacets['countries'], selection: Selection, onChange: (selection: Selection) => void) {
  const current = selection[key];
  const next = options[(options.findIndex(({ value }) => value === current) + 1) % (options.length + 1)]?.value;
  onChange({ ...selection, country: next, city: undefined, zones: undefined });
}

function cycleCity(facets: QueryFacets, selection: Selection, onChange: (selection: Selection) => void) {
  const options = facets.cities;
  const next = options[(options.findIndex(({ value }) => value === selection.city) + 1) % (options.length + 1)]?.value;
  onChange({ ...selection, city: next, zones: undefined });
}

function cycleSort(selection: Selection, onChange: (selection: Selection) => void) {
  const current = selection.sort ?? 'soonest';
  const next = SORTS[(SORTS.findIndex(({ value }) => value === current) + 1) % SORTS.length]!.value;
  onChange({ ...selection, sort: next });
}

function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} className={`rounded-full border-thin px-sm py-xs ${selected ? 'border-line-inverse bg-surface-inverse' : 'border-line bg-surface'}`}>
      <Text className={`type-body ${selected ? 'text-content-inverse' : 'text-content'}`}>{label}</Text>
    </Pressable>
  );
}

function SheetSection({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: readonly { value: string; count: number; label?: string }[];
  selected: readonly string[];
  onToggle: (value: string) => void;
}) {
  return (
    <View className="flex-row items-center gap-xxs">
      <Text className="type-caption text-content-secondary">{title}</Text>
      {options.map(({ value, count, label }) => (
        <Chip key={value} label={`${label ?? value}${count ? ` · ${count}` : ''}`} selected={selected.includes(value)} onPress={() => onToggle(value)} />
      ))}
    </View>
  );
}
