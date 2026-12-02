import type { EventView } from '@timeleft/events-core';

const london = { city: 'London', country: 'United Kingdom' };
const paris = { city: 'Paris', country: 'France' };

export const openDinner: EventView = {
  id: 'evt_113',
  type: 'dinner',
  startTime: Date.UTC(2027, 8, 26, 18, 0),
  zone: 'Soho',
  ...london,
  capacity: 60,
  booked: 16,
  spotsLeft: 44,
  full: false,
};

export const fullDrink: EventView = {
  id: 'evt_87',
  type: 'drink',
  startTime: Date.UTC(2027, 8, 27, 19, 30),
  zone: 'Shoreditch',
  ...london,
  capacity: 12,
  booked: 12,
  spotsLeft: 0,
  full: true,
};

export const unknownTypeEvent: EventView = {
  id: 'evt_900',
  type: 'wine tasting',
  startTime: Date.UTC(2027, 8, 28, 20, 0),
  zone: 'Le Marais',
  ...paris,
  capacity: 20,
  booked: 5,
  spotsLeft: 15,
  full: false,
};

export const unknownBookedRun: EventView = {
  id: 'evt_559',
  type: 'run',
  startTime: Date.UTC(2027, 8, 29, 8, 0),
  zone: 'Montmartre',
  ...paris,
  capacity: 15,
  booked: null,
  spotsLeft: null,
  full: false,
};

export const browseEvents: readonly EventView[] = [
  openDinner,
  fullDrink,
  unknownTypeEvent,
  unknownBookedRun,
  { id: 'evt_201', type: 'brunch', startTime: Date.UTC(2027, 8, 30, 11, 0), zone: 'Le Marais', ...paris, capacity: 8, booked: 7, spotsLeft: 1, full: false },
  { id: 'evt_202', type: 'dinner', startTime: Date.UTC(2027, 9, 1, 19, 0), zone: 'Saint-Germain', ...paris, capacity: 30, booked: 12, spotsLeft: 18, full: false },
  { id: 'evt_203', type: 'other', startTime: Date.UTC(2027, 9, 2, 18, 30), zone: 'Camden', ...london, capacity: 10, booked: 3, spotsLeft: 7, full: false },
  { id: 'evt_204', type: 'drink', startTime: Date.UTC(2027, 9, 3, 20, 0), zone: 'Soho', ...london, capacity: 0, booked: 0, spotsLeft: 0, full: true },
  { id: 'evt_205', type: 'run', startTime: Date.UTC(2027, 9, 4, 7, 30), zone: 'Hackney', ...london, capacity: 25, booked: 9, spotsLeft: 16, full: false },
  { id: 'evt_206', type: 'dinner', startTime: Date.UTC(2027, 9, 5, 19, 30), zone: 'Bastille', ...paris, capacity: 6, booked: 2, spotsLeft: 4, full: false },
];
