import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function ChatScreen() {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas px-screen-x pt-0">
      <Text accessibilityRole="header" className="type-title-screen text-content">Chat</Text>
      <View className="flex-1 items-center justify-center">
        <Text accessibilityRole="header" className="type-title-section text-content-secondary">Not implemented</Text>
      </View>
    </SafeAreaView>
  );
}
