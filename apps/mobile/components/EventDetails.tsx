import type { EventView } from '@timeleft/events-core';
import * as Linking from 'expo-linking';
import { SymbolView } from 'expo-symbols';
import { Pressable, Share, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { eventTypeStyle } from '@/theme/event-types';

import { STATUS_STYLES } from './event-status-style';
import { formatStartTime } from './format';

function relativeStart(startTime: number, now: number): string {
  const hours = Math.round((startTime - now) / (60 * 60_000));
  if (hours === 0) return 'starting now';
  if (hours > 0 && hours < 24) return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const days = Math.round(hours / 24);
  if (days === 0) return 'today';
  if (days > 0) return `in ${days} ${days === 1 ? 'day' : 'days'}`;
  return `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ago`;
}

function duration(durationMs: number): string {
  const hours = durationMs / (60 * 60_000);
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

function availability(event: EventView): string {
  if (event.full) return 'Full';
  if (event.spotsLeft === null) return 'Spots unknown';
  return `${event.spotsLeft} ${event.spotsLeft === 1 ? 'spot' : 'spots'} left`;
}

function shareMessage(event: EventView): string {
  const eventType = eventTypeStyle(event.type).label;
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(event.startTime);
  const url = Linking.createURL(`events/${encodeURIComponent(event.id)}`);
  return `${eventType} on ${date} in ${event.city}: ${url}`;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-xxs border-b border-line-subtle py-sm">
      <Text className="type-caption text-content-tertiary">{label}</Text>
      <Text className="type-body-lg text-content">{value}</Text>
    </View>
  );
}

/** The form-sheet content; data always comes from the Event Catalog repository's public lookup API. */
export function EventDetails({ event, now, onClose }: { event: EventView; now: number; onClose: () => void }) {
  const status = STATUS_STYLES[event.status].label;
  const style = eventTypeStyle(event.type);
  const booked = event.booked === null ? 'Booked unknown' : `${event.booked} of ${event.capacity} booked`;
  const share = () => {
    void Share.share({ message: shareMessage(event) }).catch(() => {
      // A member can dismiss the platform share sheet without changing the Event details.
    });
  };

  return (
    <View className="flex-1 justify-between bg-canvas px-screen-x pb-xl pt-lg">
      <View className="gap-sm">
        <Pressable accessibilityRole="button" accessibilityLabel="Close Event details" onPress={onClose} className="self-end p-xs">
          <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={colors.content.DEFAULT} size={24} />
        </Pressable>
        <Text className="type-caption text-content-secondary">{style.label}</Text>
        <Text className="type-title-screen text-content">{style.label}</Text>
        <Detail label="Start Time" value={`${formatStartTime(event.startTime)} · ${relativeStart(event.startTime, now)}`} />
        <Detail label="Event Duration" value={duration(event.durationMs)} />
        <Detail label="Location" value={`${event.zone}, ${event.city}, ${event.country}`} />
        <Detail label="Availability" value={`${booked} · ${availability(event)}`} />
        <Detail label="Event Status" value={status} />
      </View>
      <View className="gap-sm">
        <Pressable accessibilityRole="button" className="items-center rounded-full border border-line-divider py-md" onPress={share}>
          <Text className="type-body-strong text-content">Share Event</Text>
        </Pressable>
        <Pressable
          disabled
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          className="items-center rounded-full bg-surface-inverse py-md opacity-disabled">
          <Text className="type-body-strong text-content-inverse">Booking coming soon</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function EventUnavailable({ onBrowse }: { onBrowse: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-md bg-canvas px-screen-x">
      <Text className="type-title-section text-content">This event is no longer available</Text>
      <Text className="type-body text-center text-content-secondary">
        It may have been removed from the Event Catalog.
      </Text>
      <Pressable accessibilityRole="button" className="rounded-full bg-surface-inverse px-lg py-sm" onPress={onBrowse}>
        <Text className="type-body-strong text-content-inverse">Browse Events</Text>
      </Pressable>
    </View>
  );
}
