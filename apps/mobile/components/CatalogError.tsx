import { Pressable, Text, View } from 'react-native';

export function CatalogError({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-md bg-canvas p-lg">
      <Text className="type-title-screen-sm text-center text-content">Couldn’t load Events</Text>
      <Text className="type-body text-center text-content-secondary">
        Check your connection and try again.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        className="h-button-md items-center justify-center rounded-full bg-surface-inverse px-lg">
        <Text className="type-body-strong text-content-inverse">Try again</Text>
      </Pressable>
    </View>
  );
}
