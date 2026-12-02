import { EVENT_STATUSES, type EventStatus } from '@timeleft/events-core';
import { Text, View } from 'react-native';

const STATUS_LABELS: Record<EventStatus, string> = {
  upcoming: 'Upcoming',
  live: 'Live',
  past: 'Past',
  cancelled: 'Cancelled',
};

export function DiscoveryPlaceholder() {
  return (
    <View className="flex-1 items-center justify-center gap-sm bg-canvas p-lg">
      <Text className="type-title-screen text-content">Discover Events</Text>
      <Text className="type-body text-center text-content-secondary">
        Coming soon. Event Statuses from the events core:
      </Text>
      <Text testID="event-statuses" className="type-body-strong text-content">
        {EVENT_STATUSES.map((status) => STATUS_LABELS[status]).join(' · ')}
      </Text>
    </View>
  );
}
