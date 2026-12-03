import type { EventView } from '@timeleft/events-core';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useEventView } from '@/catalog/CatalogProvider';
import { eventTypeStyle } from '@/theme/event-types';

import { STATUS_STYLES } from './event-status-style';
import { EventTypeTile } from './EventTypeTile';
import { formatStartTime } from './format';

/** Each row reads its Event view by index, so the list holds only indexes. */
export const EventRow = memo(function EventRow({
  index,
  showCity = false,
  onPress,
}: {
  index: number;
  showCity?: boolean;
  onPress?: (id: string) => void;
}) {
  const event = useEventView(index);
  return <EventRowContent event={event} showCity={showCity} onPress={onPress ? () => onPress(event.id) : undefined} />;
});

function availability({ full, spotsLeft }: EventView): { label: string; className: string } {
  if (full) return { label: 'Full', className: 'text-status-danger' };
  if (spotsLeft === null) return { label: 'Spots unknown', className: 'text-content-secondary' };
  return { label: `${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} left`, className: 'text-content' };
}

/** Upcoming is the norm, so only the other statuses get a badge. */
function StatusBadge({ status }: { status: EventView['status'] }) {
  if (status === 'upcoming') return null;
  const { label, dotClassName, badgeClassName, badgeTextClassName } = STATUS_STYLES[status];
  return (
    <View className={`flex-row items-center gap-xxs rounded-full px-xs ${badgeClassName}`}>
      <View className={`h-xs w-xs rounded-full ${dotClassName}`} />
      <Text className={`type-caption ${badgeTextClassName}`}>{label}</Text>
    </View>
  );
}

export function EventRowContent({ event, showCity = false, onPress }: { event: EventView; showCity?: boolean; onPress?: () => void }) {
  const spots = availability(event);
  const cancelled = event.status === 'cancelled';
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `View ${eventTypeStyle(event.type).label} details` : undefined}
      className="flex-row items-center gap-sm rounded-card-row bg-surface p-sm"
      disabled={!onPress}
      onPress={onPress}>
      <EventTypeTile type={event.type} />
      <View className="flex-1">
        <View className="flex-row items-center gap-xs">
          <Text numberOfLines={1} className="type-body-lg-strong shrink text-content">
            {eventTypeStyle(event.type).label}
          </Text>
          <StatusBadge status={event.status} />
        </View>
        <Text
          numberOfLines={1}
          className={`type-body text-content-secondary ${cancelled ? 'line-through' : ''}`}>
          {formatStartTime(event.startTime)}
        </Text>
        <Text numberOfLines={1} className="type-body text-content-secondary">
          {event.zone}
        </Text>
        {showCity ? (
          <Text numberOfLines={1} className="type-body text-content-secondary">
            {event.city}
          </Text>
        ) : null}
      </View>
      {cancelled ? null : (
        <View className="items-end">
          <Text className={`type-body-strong ${spots.className}`}>{spots.label}</Text>
          <Text className="type-caption text-content-tertiary">
            {event.booked === null ? `${event.capacity} seats` : `${event.booked}/${event.capacity} booked`}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
