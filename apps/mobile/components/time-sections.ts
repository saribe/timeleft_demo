import type { EventView } from '@timeleft/events-core';

export type TimeSection = { readonly title: string; readonly indexes: readonly number[] };

type Options = {
  readonly now?: number;
  readonly timeZone?: string;
  readonly locale?: string;
};

const DAY = 24 * 60 * 60_000;

function calendarDay(time: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(time);
  const value = (type: 'year' | 'month' | 'day') => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(value('year'), value('month') - 1, value('day')) / DAY;
}

function weekStart(day: number): number {
  const weekday = new Date(day * DAY).getUTCDay();
  return day - ((weekday + 6) % 7);
}

function monthKey(time: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit' }).format(time);
}

/** Groups list indexes relative to the current date in the device time zone. */
export function groupEventIndexes(
  indexes: readonly number[],
  eventAt: (index: number) => EventView,
  { now = Date.now(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone, locale }: Options = {},
): readonly TimeSection[] {
  const today = calendarDay(now, timeZone);
  const thisWeek = weekStart(today);
  const sections = new Map<string, { title: string; indexes: number[] }>();
  const monthFormat = new Intl.DateTimeFormat(locale, { timeZone, month: 'long' });

  for (const index of indexes) {
    const event = eventAt(index);
    const eventDay = calendarDay(event.startTime, timeZone);
    const weeksAway = (weekStart(eventDay) - thisWeek) / 7;
    const title =
      eventDay === today
        ? 'Today'
        : weeksAway === 0
          ? 'This week'
          : weeksAway === 1
            ? 'Next week'
            : weeksAway === 2
              ? 'In 2 weeks'
              : monthFormat.format(event.startTime);
    const key = title === 'Today' || title === 'This week' || title === 'Next week' || title === 'In 2 weeks' ? title : monthKey(event.startTime, timeZone);
    const section = sections.get(key);
    if (section) section.indexes.push(index);
    else sections.set(key, { title, indexes: [index] });
  }

  return [...sections.values()];
}
