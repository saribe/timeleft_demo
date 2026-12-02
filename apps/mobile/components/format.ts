const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

/** A Start Time as day and time in the device time zone, e.g. "Sun 26 Sept · 18:00". */
export function formatStartTime(startTime: number): string {
  return `${dayFormat.format(startTime)} · ${timeFormat.format(startTime)}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How long ago the Event Catalog was last updated, e.g. "Updated 5 min ago" or "Updated Wed 25 Nov". */
export function formatLastUpdated(lastUpdatedAt: number, now: number): string {
  const elapsed = Math.max(0, now - lastUpdatedAt);
  if (elapsed < MINUTE) return 'Updated just now';
  if (elapsed < HOUR) return `Updated ${Math.floor(elapsed / MINUTE)} min ago`;
  if (elapsed < 24 * HOUR) return `Updated ${Math.floor(elapsed / HOUR)} h ago`;
  return `Updated ${dayFormat.format(lastUpdatedAt)}`;
}
