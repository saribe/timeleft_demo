import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_STATUSES } from '../src/index.ts';

test('names the four Event Statuses in Status Summary order', () => {
  assert.deepEqual(EVENT_STATUSES, ['upcoming', 'live', 'past', 'cancelled']);
});
