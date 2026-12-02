import type { EventView } from '@timeleft/events-core';
import { memo } from 'react';
import { Text, View } from 'react-native';

import { useEventView } from '@/catalog/CatalogProvider';
import { eventTypeStyle } from '@/theme/event-types';

import { EventTypeTile } from './EventTypeTile';
import { formatStartTime } from './format';

/** Each row reads its Event view by index, so the list holds only indexes. */
export const EventRow = memo(function EventRow({ index }: { index: number }) {
  return <EventRowContent event={useEventView(index)} />;
});

function availability({ full, spotsLeft }: EventView): { label: string; className: string } {
  if (full) return { label: 'Full', className: 'text-status-danger' };
  if (spotsLeft === null) return { label: 'Spots unknown', className: 'text-content-secondary' };
  return { label: `${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`, className: 'text-content' };
}

function EventRowContent({ event }: { event: EventView }) {
  const spots = availability(event);
  return (
    <View className="flex-row items-center gap-sm rounded-card-row bg-surface p-sm">
      <EventTypeTile type={event.type} />
      <View className="flex-1">
        <Text numberOfLines={1} className="type-body-lg-strong text-content">
          {eventTypeStyle(event.type).label}
        </Text>
        <Text numberOfLines={1} className="type-body text-content-secondary">
          {formatStartTime(event.startTime)}
        </Text>
        <Text numberOfLines={1} className="type-body text-content-secondary">
          {event.zone}
        </Text>
      </View>
      <View className="items-end">
        <Text className={`type-body-strong ${spots.className}`}>{spots.label}</Text>
        <Text className="type-caption text-content-tertiary">
          {event.booked === null ? `${event.capacity} seats` : `${event.booked}/${event.capacity} booked`}
        </Text>
      </View>
    </View>
  );
}
