import { router, useLocalSearchParams } from 'expo-router';
import { Image, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActivityHeader, activitySand } from '../activity-header';
import { ActivityToday } from '../activity-today';
import { ActivityWeek } from '../activity-week';
import { AppTabs } from '../app-tabs';
import { useHydrationData } from '../hydration-provider';

export default function ActivityRoute() {
  const params = useLocalSearchParams<{ view?: string }>();
  const view = params.view === 'week' ? 'week' : 'today';
  const { day, total, goalMl, preferences, unit, entries, error, correctEntry } = useHydrationData();
  const header = <ActivityHeader view={view} onChange={(nextView) => router.setParams({ view: nextView })} />;
  return (
    <SafeAreaView style={styles.screen}>
      <Image
        accessible={false}
        pointerEvents="none"
        source={require('../../assets/activity/shoreline.png')}
        resizeMode="stretch"
        style={styles.shoreline}
      />
      {view === 'week'
        ? <ActivityWeek today={day} todayTotal={total} goals={preferences?.goals} unit={unit} header={header} />
        : <ActivityToday key={day} total={total} goalMl={goalMl} unit={unit} entries={entries} error={error} onCorrectEntry={correctEntry} header={header} />}
      <AppTabs selected="activity" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: activitySand },
  shoreline: { position: 'absolute', top: 0, width: '100%', height: 127 },
});
