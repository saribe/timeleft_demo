import { useRouter } from 'expo-router';

import { FindCityScreen } from '@/components/FindCityScreen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function CityScreen() {
  const router = useRouter();
  return (
    <SafeAreaProvider>
      <FindCityScreen onConfirm={() => router.back()} onCancel={() => router.back()} />
    </SafeAreaProvider>
  );
}
