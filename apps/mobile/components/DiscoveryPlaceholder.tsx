import { EVENT_STATUSES, type EventStatus } from '@timeleft/events-core';
import { StyleSheet, Text, View } from 'react-native';

const STATUS_LABELS: Record<EventStatus, string> = {
  upcoming: 'Upcoming',
  live: 'Live',
  past: 'Past',
  cancelled: 'Cancelled',
};

export function DiscoveryPlaceholder() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Discover Events</Text>
      <Text style={styles.body}>Coming soon. Event Statuses from the events core:</Text>
      <Text testID="event-statuses" style={styles.statuses}>
        {EVENT_STATUSES.map((status) => STATUS_LABELS[status]).join(' · ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111111',
  },
  body: {
    fontSize: 15,
    color: '#444444',
    textAlign: 'center',
  },
  statuses: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111111',
  },
});
