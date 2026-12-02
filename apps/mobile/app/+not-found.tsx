import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View className="flex-1 items-center justify-center gap-md bg-canvas p-md-lg">
        <Text className="type-title-subsection text-content">This screen doesn&apos;t exist.</Text>
        <Link href="/" className="py-md">
          <Text className="type-link text-content">Go to home screen!</Text>
        </Link>
      </View>
    </>
  );
}
