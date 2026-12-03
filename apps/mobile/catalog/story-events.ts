import type { EventView } from '@timeleft/events-core';

const london = { city: 'London', country: 'United Kingdom' };
const paris = { city: 'Paris', country: 'France' };

export const openDinner: EventView = {
  id: 'evt_113',
  type: 'dinner',
  startTime: Date.UTC(2027, 8, 26, 18, 0),
  durationMs: 3 * 60 * 60_000,
  zone: 'Soho',
  ...london,
  capacity: 60,
  booked: 16,
  spotsLeft: 44,
  full: false,
  status: 'upcoming',
};

export const fullDrink: EventView = {
  id: 'evt_87',
  type: 'drink',
  startTime: Date.UTC(2027, 8, 27, 19, 30),
  durationMs: 2 * 60 * 60_000,
  zone: 'Shoreditch',
  ...london,
  capacity: 12,
  booked: 12,
  spotsLeft: 0,
  full: true,
  status: 'upcoming',
};

export const unknownTypeEvent: EventView = {
  id: 'evt_900',
  type: 'wine tasting',
  startTime: Date.UTC(2027, 8, 28, 20, 0),
  durationMs: 2 * 60 * 60_000,
  zone: 'Le Marais',
  ...paris,
  capacity: 20,
  booked: 5,
  spotsLeft: 15,
  full: false,
  status: 'upcoming',
};

export const unknownBookedRun: EventView = {
  id: 'evt_559',
  type: 'run',
  startTime: Date.UTC(2027, 8, 29, 8, 0),
  durationMs: 60 * 60_000,
  zone: 'Montmartre',
  ...paris,
  capacity: 15,
  booked: null,
  spotsLeft: null,
  full: false,
  status: 'upcoming',
};

export const liveDinner: EventView = {
  id: 'evt_251',
  type: 'dinner',
  startTime: Date.UTC(2027, 8, 25, 20, 0),
  durationMs: 3 * 60 * 60_000,
  zone: 'Covent Garden',
  ...london,
  capacity: 8,
  booked: 6,
  spotsLeft: 2,
  full: false,
  status: 'live',
};

export const cancelledBrunch: EventView = {
  id: 'evt_588',
  type: 'brunch',
  startTime: Date.UTC(2027, 8, 26, 11, 0),
  durationMs: 2 * 60 * 60_000,
  zone: 'Bastille',
  ...paris,
  capacity: 10,
  booked: 4,
  spotsLeft: 6,
  full: false,
  status: 'cancelled',
};

export const pastRun: EventView = {
  id: 'evt_329',
  type: 'run',
  startTime: Date.UTC(2027, 8, 24, 7, 0),
  durationMs: 60 * 60_000,
  zone: 'Hackney',
  ...london,
  capacity: 20,
  booked: 14,
  spotsLeft: 6,
  full: false,
  status: 'past',
};

const happeningSoonOther: EventView = {
  id: 'evt_207',
  type: 'other',
  startTime: Date.now() + 24 * 60 * 60_000,
  durationMs: 2 * 60 * 60_000,
  zone: 'Soho',
  ...london,
  capacity: 10,
  booked: 3,
  spotsLeft: 7,
  full: false,
  status: 'upcoming',
};

export const browseEvents: readonly EventView[] = [
  pastRun,
  liveDinner,
  openDinner,
  cancelledBrunch,
  fullDrink,
  unknownTypeEvent,
  unknownBookedRun,
  { id: 'evt_201', type: 'brunch', startTime: Date.UTC(2027, 8, 30, 11, 0), durationMs: 2 * 60 * 60_000, zone: 'Le Marais', ...paris, capacity: 8, booked: 7, spotsLeft: 1, full: false, status: 'upcoming' },
  { id: 'evt_202', type: 'dinner', startTime: Date.UTC(2027, 9, 1, 19, 0), durationMs: 3 * 60 * 60_000, zone: 'Saint-Germain', ...paris, capacity: 30, booked: 12, spotsLeft: 18, full: false, status: 'upcoming' },
  { id: 'evt_203', type: 'other', startTime: Date.UTC(2027, 9, 2, 18, 30), durationMs: 2 * 60 * 60_000, zone: 'Camden', ...london, capacity: 10, booked: 3, spotsLeft: 7, full: false, status: 'upcoming' },
  { id: 'evt_204', type: 'drink', startTime: Date.UTC(2027, 9, 3, 20, 0), durationMs: 2 * 60 * 60_000, zone: 'Soho', ...london, capacity: 0, booked: 0, spotsLeft: 0, full: true, status: 'upcoming' },
  { id: 'evt_205', type: 'run', startTime: Date.UTC(2027, 9, 4, 7, 30), durationMs: 60 * 60_000, zone: 'Hackney', ...london, capacity: 25, booked: 9, spotsLeft: 16, full: false, status: 'upcoming' },
  { id: 'evt_206', type: 'dinner', startTime: Date.UTC(2027, 9, 5, 19, 30), durationMs: 3 * 60 * 60_000, zone: 'Bastille', ...paris, capacity: 6, booked: 2, spotsLeft: 4, full: false, status: 'upcoming' },
  happeningSoonOther,
];
