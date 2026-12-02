import { EVENT_STATUSES, type EventStatus, type StatusSummary as Summary } from '@timeleft/events-core';
import { Pressable, Text, View } from 'react-native';

import { STATUS_STYLES } from './event-status-style';

const countFormat = new Intl.NumberFormat();

/** The Status Summary: its chips count the Selection whatever the status filter, and toggle that filter. */
export function StatusSummary({
  summary,
  selected,
  onToggle,
}: {
  summary: Summary;
  selected: readonly EventStatus[];
  onToggle: (status: EventStatus) => void;
}) {
  return (
    <View className="gap-xs px-screen-x pb-xs pt-sm">
      <Text accessibilityRole="header" className="type-title-group text-content-secondary">
        {countFormat.format(summary.total)} {summary.total === 1 ? 'event' : 'events'}
      </Text>
      <View className="flex-row gap-xs">
        {EVENT_STATUSES.map((status) => (
          <StatusChip
            key={status}
            status={status}
            count={summary[status]}
            selected={selected.includes(status)}
            onPress={() => onToggle(status)}
          />
        ))}
      </View>
    </View>
  );
}

function StatusChip({
  status,
  count,
  selected,
  onPress,
}: {
  status: EventStatus;
  count: number;
  selected: boolean;
  onPress: () => void;
}) {
  const { label, dotClassName } = STATUS_STYLES[status];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, ${count} ${count === 1 ? 'event' : 'events'}`}
      onPress={onPress}
      className={`h-badge flex-1 justify-center rounded-sm border-thin px-xs ${
        selected ? 'border-line-inverse bg-surface-inverse' : 'border-line bg-surface'
      }`}>
      <View className="flex-row items-center gap-xxs">
        <View className={`h-xs w-xs rounded-full ${dotClassName}`} />
        <Text
          numberOfLines={1}
          className={`type-body-lg-strong shrink ${selected ? 'text-content-inverse' : 'text-content'}`}>
          {countFormat.format(count)}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        className={`type-caption ${selected ? 'text-content-inverse' : 'text-content-secondary'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
