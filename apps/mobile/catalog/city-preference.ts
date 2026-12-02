/** Device-owned preference boundary; UI code depends on this rather than storage APIs. */
export type CityPreferenceStore = {
  getCity(): Promise<string | undefined>;
  setCity(city: string | undefined): Promise<void>;
};

/** A deterministic fake for stories and tests. */
export function createMemoryCityPreference(initial?: string): CityPreferenceStore {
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
