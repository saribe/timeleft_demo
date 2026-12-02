import type { EventStatus } from '@timeleft/events-core';

type StatusStyle = { label: string; dotClassName: string; badgeClassName: string; badgeTextClassName: string };

export const STATUS_STYLES: Record<EventStatus, StatusStyle> = {
  upcoming: {
    label: 'Upcoming',
    dotClassName: 'bg-status-info',
    badgeClassName: 'bg-status-info-bg',
    badgeTextClassName: 'text-content',
  },
  live: {
    label: 'Live',
    dotClassName: 'bg-status-success',
    badgeClassName: 'bg-status-success-bg',
    badgeTextClassName: 'text-content',
  },
  past: {
    label: 'Past',
    dotClassName: 'bg-content-tertiary',
    badgeClassName: 'bg-surface-muted',
    badgeTextClassName: 'text-content-secondary',
  },
  cancelled: {
    label: 'Cancelled',
    dotClassName: 'bg-status-danger',
    badgeClassName: 'bg-status-danger-bg',
    badgeTextClassName: 'text-status-danger-strong',
  },
};
