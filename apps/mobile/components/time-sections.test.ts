import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { EventView } from '@timeleft/events-core';

import { groupEventIndexes } from './time-sections.ts';

const BERLIN_MONDAY_MORNING = Date.UTC(2027, 2, 1, 8);

function event(id: string, startTime: number): EventView {
  return {
    id,
    type: 'dinner',
    startTime,
    durationMs: 3 * 60 * 60_000,
    zone: 'Soho',
    city: 'London',
    country: 'United Kingdom',
    capacity: 10,
    booked: 0,
    spotsLeft: 10,
    full: false,
    status: 'upcoming',
  };
}

describe('time sections', () => {
  test('groups Event indexes by the device clock and time zone across a week edge', () => {
    const events = [
      event('today', Date.UTC(2027, 2, 1, 20)),
      event('this-week', Date.UTC(2027, 2, 7, 22, 30)),
      event('next-week', Date.UTC(2027, 2, 7, 23, 30)),
      event('in-two-weeks', Date.UTC(2027, 2, 15, 18)),
      event('april', Date.UTC(2027, 3, 1, 18)),
    ];

    const sections = groupEventIndexes(
      events.map((_, index) => index),
      (index) => events[index]!,
      { now: BERLIN_MONDAY_MORNING, timeZone: 'Europe/Berlin', locale: 'en-US' },
    );

    assert.deepEqual(
      sections.map(({ title, indexes }) => ({ title, ids: indexes.map((index) => events[index]!.id) })),
      [
        { title: 'Today', ids: ['today'] },
        { title: 'This week', ids: ['this-week'] },
        { title: 'Next week', ids: ['next-week'] },
        { title: 'In 2 weeks', ids: ['in-two-weeks'] },
        { title: 'April', ids: ['april'] },
      ],
    );
  });

  test('omits empty relative sections and keeps Events in the same month together', () => {
    const events = [
      event('next-week', Date.UTC(2027, 2, 8, 18)),
      event('april-first', Date.UTC(2027, 3, 1, 18)),
      event('april-last', Date.UTC(2027, 3, 30, 18)),
    ];

    const sections = groupEventIndexes(
      events.map((_, index) => index),
      (index) => events[index]!,
      { now: BERLIN_MONDAY_MORNING, timeZone: 'Europe/Berlin', locale: 'en-US' },
    );

    assert.deepEqual(
      sections.map(({ title, indexes }) => ({ title, ids: indexes.map((index) => events[index]!.id) })),
      [
        { title: 'Next week', ids: ['next-week'] },
        { title: 'April', ids: ['april-first', 'april-last'] },
      ],
    );
  });
});
