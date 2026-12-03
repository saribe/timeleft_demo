import type { EventView } from '@timeleft/events-core';
import * as Linking from 'expo-linking';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, Share, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';

import { colors } from '@/theme/colors';
import { eventTypeStyle } from '@/theme/event-types';

import { STATUS_STYLES } from './event-status-style';
import { formatStartTime } from './format';
import { useToast } from './useToast';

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
    <View className="min-w-0 flex-1 gap-xxs rounded-card-row bg-surface px-md py-sm">
      <Text className="type-caption text-content-tertiary">{label}</Text>
      <Text className="type-body-lg text-content">{value}</Text>
    </View>
  );
}

/** The edge-to-edge detail panel; data comes from the Event Catalog repository's public lookup API. */
export function EventDetails({ event, now, onClose }: { event: EventView; now: number; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const [isClosing, setIsClosing] = useState(false);
  const backdropOpacity = useSharedValue(0);
  const panelOffset = useSharedValue(height * 0.75 + 1);
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdropOpacity.value }));
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: panelOffset.value }] }));
  const status = STATUS_STYLES[event.status].label;
  const style = eventTypeStyle(event.type);
  const booked = event.booked === null ? 'Booked unknown' : `${event.booked} of ${event.capacity} booked`;
  const { showToast, toast } = useToast();
  const share = () => {
    void Share.share({ message: shareMessage(event) }).catch(() => {
      // A member can dismiss the platform share sheet without changing the Event details.
    });
  };

  useEffect(() => {
    backdropOpacity.value = withTiming(1, { duration: 120, easing: Easing.out(Easing.quad) });
    panelOffset.value = withDelay(120, withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) }));
  }, [backdropOpacity, height, panelOffset]);

  const close = () => {
    if (isClosing) return;
    setIsClosing(true);
    panelOffset.value = withTiming(height * 0.75 + 1, { duration: 280, easing: Easing.in(Easing.cubic) }, (finished) => {
      if (!finished) return;
      backdropOpacity.value = withTiming(0, { duration: 120, easing: Easing.in(Easing.quad) }, (dismissed) => {
        if (dismissed) runOnJS(onClose)();
      });
    });
  };

  return (
    <View className="flex-1 justify-end">
      <Animated.View pointerEvents="none" className="absolute inset-0 bg-overlay" style={backdropStyle} />
      <Pressable accessibilityRole="button" accessibilityLabel="Close Event details" disabled={isClosing} onPress={close} className="absolute inset-0" />
      <Animated.View className="h-[75%] w-full overflow-hidden rounded-t-[32px] bg-canvas" style={panelStyle}>
        <SafeAreaView edges={['top', 'bottom']} className="flex-1 px-screen-x pb-screen-x">
          <View className="items-center py-sm">
            <View className="h-1 w-10 rounded-full bg-line-strong" />
          </View>
          <ScrollView className="flex-1" contentContainerClassName="gap-md pb-[80px]">
            <View className="items-center gap-md px-sm">
              <View className="h-[188px] w-[188px] items-center justify-center rounded-[42px] bg-surface">
                <View className={`${style.tileClassName} h-[112px] w-[112px] items-center justify-center rounded-[32px]`}>
                  <SymbolView name={style.glyph} tintColor={style.glyphColor} size={56} />
                </View>
              </View>
              <Text accessibilityRole="header" className="type-title-section text-center text-content">Timeleft {style.label}</Text>
              <Text className="type-body-lg text-center text-content-secondary">Meet new people over {style.label.toLowerCase()} in {event.city}.</Text>
            </View>
            <View className="gap-xs">
              <View className="flex-row gap-xs">
                <Detail label="Start time" value={`${formatStartTime(event.startTime)} · ${relativeStart(event.startTime, now)}`} />
                <Detail label="Duration" value={duration(event.durationMs)} />
              </View>
              <Detail label="Location" value={`${event.zone}, ${event.city}, ${event.country}`} />
              <View className="flex-row gap-xs">
                <Detail label="Availability" value={availability(event)} />
                <Detail label="Booked" value={booked} />
              </View>
              <Detail label="Event status" value={status} />
            </View>
          </ScrollView>
          <View className="flex-row items-center gap-sm pt-sm">
            <Pressable accessibilityRole="button" accessibilityLabel="Share Event" className="h-[52px] w-[52px] items-center justify-center rounded-full border border-line-divider bg-surface" onPress={share}>
              <SymbolView name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }} tintColor={colors.content.DEFAULT} size={22} />
            </Pressable>
            <Pressable accessibilityRole="button" className="h-[52px] flex-1 items-center justify-center rounded-full bg-surface-inverse px-md" onPress={() => showToast()}>
              <Text className="type-body-strong text-content-inverse">Book a {style.label}</Text>
            </Pressable>
          </View>
          {toast}
        </SafeAreaView>
      </Animated.View>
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
