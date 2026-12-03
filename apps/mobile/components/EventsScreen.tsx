import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/theme/colors';

import { useToast } from './useToast';

export function EventsScreen() {
  const { showToast, toast } = useToast();
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas px-screen-x pt-0">
      <Text accessibilityRole="header" className="type-title-screen text-content">Events</Text>
      <View className="flex-1 items-center justify-center gap-md">
        <SymbolView name={{ ios: 'calendar', android: 'event_note', web: 'event_note' }} tintColor={colors.content.placeholder} size={64} />
        <Text accessibilityRole="header" className="type-title-section text-content-tertiary">No upcoming event</Text>
        <Text className="type-body-lg text-center text-content-tertiary">Reserve an event to meet people</Text>
        <Pressable accessibilityRole="button" className="mt-sm rounded-full bg-surface-inverse px-xl py-md" onPress={() => showToast()}>
          <Text className="type-body-lg-strong text-content-inverse">Book my spot</Text>
        </Pressable>
      </View>
      {toast}
    </SafeAreaView>
  );
}
