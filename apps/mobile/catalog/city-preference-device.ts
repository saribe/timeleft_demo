import { Directory, File, Paths } from 'expo-file-system';

import type { CitySelection } from '@timeleft/events-core';

import type { CityPreferenceStore } from './city-preference';

/** Expo Go-safe file adapter. A missing or corrupt preference means no City Selection. */
export function createDeviceCityPreference(
  directory = new Directory(Paths.document, 'event-discovery'),
): CityPreferenceStore {
  const preference = new File(directory, 'selected-city.txt');
  return {
    async getCity() {
      try {
        if (!preference.exists) return undefined;
        const value: unknown = JSON.parse(await preference.text());
        if (
          typeof value === 'object' &&
          value !== null &&
          typeof (value as CitySelection).city === 'string' &&
          typeof (value as CitySelection).country === 'string' &&
          (value as CitySelection).city.trim() &&
          (value as CitySelection).country.trim()
        ) {
          return value as CitySelection;
        }
        return undefined;
      } catch {
        return undefined;
      }
    },
    async setCity(city) {
      if (!city) {
        if (preference.exists) preference.delete();
        return;
      }
      directory.create({ intermediates: true, idempotent: true });
      const temporary = new File(directory, 'selected-city.txt.tmp');
      temporary.create({ overwrite: true });
      await temporary.write(JSON.stringify(city));
      await temporary.move(preference, { overwrite: true });
    },
  };
}

export const deviceCityPreference = createDeviceCityPreference();
