import { NavigationBar } from 'expo-navigation-bar';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { DatabaseProvider } from '@/database/DatabaseProvider';
import { ImageSetupGate } from '@/components/ImageSetupGate';
import { FeedbackSettingsProvider } from '@/providers/FeedbackSettingsProvider';
import {
  ThemeProvider as AppThemeProvider,
  useThemeSettings,
} from '@/providers/ThemeProvider';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  anchor: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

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

  return (
    <DatabaseProvider>
      <AppThemeProvider>
        <FeedbackSettingsProvider>
          <ImageSetupGate>
            <RootLayoutNav />
          </ImageSetupGate>
        </FeedbackSettingsProvider>
      </AppThemeProvider>
    </DatabaseProvider>
  );
}

function RootLayoutNav() {
  const { themeId } = useThemeSettings();
  const isDark = themeId !== 'classic-light';

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      {/* Barras do sistema ocultas; no Android aparecem só ao deslizar a borda e somem sozinhas. */}
      <StatusBar hidden />
      <NavigationBar hidden />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}
