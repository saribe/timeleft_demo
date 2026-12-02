import type { CityCatalogEntry, CitySelection } from '@timeleft/events-core';

/** Device-owned preference boundary; UI code depends on this rather than storage APIs. */
export type CityPreferenceStore = {
  getCity(): Promise<CitySelection | undefined>;
  setCity(city: CitySelection | undefined): Promise<void>;
};

/** A deterministic fake for stories and tests. */
export function createMemoryCityPreference(initial?: CitySelection): CityPreferenceStore {
  let city = initial;
  return {
    async getCity() {
      return city;
    },
    async setCity(next) {
      city = next;
    },
  };
}

/** Restores a saved City only while it remains selectable in the refreshed Event Catalog. */
export async function restoreCityPreference(
  preference: CityPreferenceStore,
  catalog: { cities(): readonly CityCatalogEntry[] },
): Promise<CitySelection | undefined> {
  const saved = await preference.getCity();
  if (!saved) return undefined;
  const stillAvailable = catalog.cities().some(
    ({ selection }) => selection.city === saved.city && selection.country === saved.country,
  );
  if (stillAvailable) return saved;
  await preference.setCity(undefined);
  return undefined;
}
