const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

/** A Start Time as day and time in the device time zone, e.g. "Sun 26 Sept · 18:00". */
export function formatStartTime(startTime: number): string {
  return `${dayFormat.format(startTime)} · ${timeFormat.format(startTime)}`;
}
