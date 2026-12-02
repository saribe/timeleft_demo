import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { createMemoryCityPreference, restoreCityPreference } from './city-preference.ts';

describe('City device preference port', () => {
  test('the injectable fake round-trips and clears a Country-qualified City Selection', async () => {
    const preference = createMemoryCityPreference();
    const selection = { city: 'Springfield', country: 'Canada' };

    assert.equal(await preference.getCity(), undefined);
    await preference.setCity(selection);
    assert.deepEqual(await preference.getCity(), selection);
    await preference.setCity(undefined);
    assert.equal(await preference.getCity(), undefined);
  });

  test('restores only a City Selection that remains in the refreshed Event Catalog', async () => {
    const saved = { city: 'Springfield', country: 'Canada' };
    const preference = createMemoryCityPreference(saved);
    const cities = () => [{ selection: saved, eventCount: 1, flag: '🇨🇦', showCountry: false }];

    assert.deepEqual(await restoreCityPreference(preference, { cities }), saved);
    assert.deepEqual(await restoreCityPreference(preference, { cities: () => [] }), undefined);
    assert.equal(await preference.getCity(), undefined);
  });
});
