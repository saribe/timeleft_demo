import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { createMemoryCityPreference } from './city-preference.ts';

describe('City device preference port', () => {
  test('the injectable fake remembers and clears the selected City across reads', async () => {
    const preference = createMemoryCityPreference();

    assert.equal(await preference.getCity(), undefined);
    await preference.setCity('London');
    assert.equal(await preference.getCity(), 'London');
    await preference.setCity(undefined);
    assert.equal(await preference.getCity(), undefined);
  });
});
