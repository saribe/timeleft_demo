import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../global.css';
import { appCatalog } from '@/catalog/app-catalog';
import { CatalogProvider } from '@/catalog/CatalogProvider';
import { colors } from '@/theme/colors';
import { fontSources } from '@/theme/typography';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.content.DEFAULT,
    background: colors.canvas,
    card: colors.surface.DEFAULT,
    text: colors.content.DEFAULT,
    border: colors.line.divider,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts(fontSources());

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  useEffect(() => {
    appCatalog.start();
    return () => appCatalog.stop();
  }, []);

  return (
    <CatalogProvider catalog={appCatalog}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="events/[id]"
              options={{
                headerShown: false,
                presentation: 'transparentModal',
                animation: 'none',
                gestureEnabled: true,
              }}
            />
            <Stack.Screen name="city" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          </Stack>
        </ThemeProvider>
      </SafeAreaProvider>
    </CatalogProvider>
  );
}
