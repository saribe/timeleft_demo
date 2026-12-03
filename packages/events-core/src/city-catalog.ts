import countryNames from 'i18n-iso-countries/langs/en.json' with { type: 'json' };

import type { ShapedDataset } from './shaped-dataset.ts';

/** A City is selected by its Country-qualified identity, never its display name alone. */
export type CitySelection = {
  readonly city: string;
  readonly country: string;
};

/** A selectable City derived from every retained Event in the Event Catalog. */
export type CityCatalogEntry = {
  readonly selection: CitySelection;
  /** Includes every retained Event, regardless of its Event Status. */
  readonly eventCount: number;
  readonly flag: string;
  /** A Country label is needed only when another Country has this City name. */
  readonly showCountry: boolean;
};

const countryCodes = new Map<string, string | undefined>();
for (const [code, names] of Object.entries(countryNames.countries)) {
  for (const name of typeof names === 'string' ? [names] : names) {
    const key = folded(name);
    countryCodes.set(key, countryCodes.has(key) && countryCodes.get(key) !== code ? undefined : code);
  }
}

function countryFlag(country: string): string {
  const code = countryCodes.get(folded(country.trim()));
  return code ? String.fromCodePoint(...Array.from(code, (letter) => 0x1f1e6 + letter.charCodeAt(0) - 65)) : '🏳️';
}

function nameAt(dataset: ShapedDataset, column: Int32Array, index: number): string {
  return dataset.strings[column[index] ?? -1] ?? '';
}

function compare(left: CityCatalogEntry, right: CityCatalogEntry): number {
  return (
    left.selection.city.localeCompare(right.selection.city) ||
    left.selection.country.localeCompare(right.selection.country)
  );
}

function folded(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
}

function sameSelection(left: CitySelection, right: CitySelection): boolean {
  return left.city === right.city && left.country === right.country;
}

/** Returns every Country-qualified City represented by retained Events in the Event Catalog. */
export function cityCatalog(dataset: ShapedDataset): readonly CityCatalogEntry[] {
  const counts = new Map<string, { selection: CitySelection; eventCount: number }>();
  const cityNames = new Map<string, number>();
  for (let index = 0; index < dataset.count; index++) {
    const city = nameAt(dataset, dataset.cityName, index);
    const country = nameAt(dataset, dataset.countryName, index);
    const key = `${country}\u0000${city}`;
    const existing = counts.get(key);
    if (existing) existing.eventCount++;
    else counts.set(key, { selection: { city, country }, eventCount: 1 });
    cityNames.set(city, (cityNames.get(city) ?? 0) + (existing ? 0 : 1));
  }
  return [...counts.values()]
    .map(({ selection, eventCount }) => ({
      selection,
      eventCount,
      flag: countryFlag(selection.country),
      showCountry: (cityNames.get(selection.city) ?? 0) > 1,
    }))
    .sort(compare);
}

/**
 * Finds Cities by case- and accent-insensitive City or Country substring.
 * A matching Country contributes all of its Cities. A matching pinned City
 * remains above the alphabetical result list.
 */
export function findCities(
  cities: readonly CityCatalogEntry[],
  search = '',
  pinned?: CitySelection,
): readonly CityCatalogEntry[] {
  const query = folded(search.trim());
  const matches = !query
    ? cities
    : cities.filter(({ selection }) => folded(selection.city).includes(query) || folded(selection.country).includes(query));
  if (!pinned) return matches;
  const pinnedIndex = matches.findIndex(({ selection }) => sameSelection(selection, pinned));
  if (pinnedIndex < 0) return matches;
  return [matches[pinnedIndex]!, ...matches.slice(0, pinnedIndex), ...matches.slice(pinnedIndex + 1)];
}
