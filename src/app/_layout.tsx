import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { pump } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  // Resume any grading that was queued when the app was last closed.
  useEffect(() => {
    pump();
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text, fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
        }}>
        <Stack.Screen name="index" options={{ title: 'ShelfCheck' }} />
        <Stack.Screen name="type" options={{ title: 'Type titles' }} />
        <Stack.Screen name="confirm" options={{ title: 'Check the list' }} />
        <Stack.Screen name="book/[key]" options={{ title: 'Report' }} />
      </Stack>
    </>
  );
}
