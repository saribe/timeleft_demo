import { Directory, File, Paths } from 'expo-file-system';

import type { CityPreferenceStore } from './city-preference';

/** Expo Go-safe file adapter. A missing or corrupt preference simply means all Cities. */
export function createDeviceCityPreference(
  directory = new Directory(Paths.document, 'event-discovery'),
): CityPreferenceStore {
  const preference = new File(directory, 'selected-city.txt');
  return {
    async getCity() {
      try {
        if (!preference.exists) return undefined;
        return (await preference.text()).trim() || undefined;
      } catch {
        return undefined;
      }
    },
    async setCity(city) {
      try {
        if (!city) {
          if (preference.exists) preference.delete();
          return;
        }
        directory.create({ intermediates: true, idempotent: true });
        preference.create({ overwrite: true });
        await preference.write(city);
      } catch {
        // Preferences are a convenience and must never block discovery.
      }
    },
  };
}

export const deviceCityPreference = createDeviceCityPreference();
