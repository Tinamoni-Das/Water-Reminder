import { Tabs } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { activityInk, activitySand } from '../activity-header';
import { HydrationProvider, useHydrationData } from '../hydration-provider';
import { ReminderProvider } from '../reminder-provider';

export default function RootLayout() {
  return (
    <ReminderProvider>
      <HydrationProvider>
        <StatusBar style="dark" />
        <LaunchNavigator />
      </HydrationProvider>
    </ReminderProvider>
  );
}

function LaunchNavigator() {
  const { preferences, preferencesError, retryPreferences } = useHydrationData();
  if (!preferences) {
    return (
      <View style={styles.loading}>
        {preferencesError ? (
          <Pressable accessibilityRole="button" onPress={retryPreferences} style={styles.retry}>
            <Text style={styles.retryText}>Could not load Lilac. Tap to retry.</Text>
          </Pressable>
        ) : <ActivityIndicator accessibilityLabel="Loading Lilac" color={activityInk} />}
      </View>
    );
  }

  const complete = preferences.setupComplete === true;
  return (
    <Tabs backBehavior="initialRoute" screenOptions={{ headerShown: false }} tabBar={() => null}>
      <Tabs.Protected guard={complete} redirectTo="/setup">
        <Tabs.Screen name="index" />
        <Tabs.Screen name="activity" />
        <Tabs.Screen name="reminders" />
        <Tabs.Screen name="settings" />
      </Tabs.Protected>
      <Tabs.Protected guard={!complete} redirectTo="/">
        <Tabs.Screen name="setup" />
      </Tabs.Protected>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: activitySand },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
  retryText: { color: activityInk, fontSize: 16 },
});
