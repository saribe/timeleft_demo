export const EVENT_STATUSES = ['upcoming', 'live', 'past', 'cancelled'] as const;

export type EventStatus = (typeof EVENT_STATUSES)[number];
