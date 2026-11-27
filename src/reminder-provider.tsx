import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { localDay } from './hydration-log';
import { useReminderDelivery, type HydrationGoalStatus } from './use-reminder-delivery';
import { useReminderSchedule } from './use-reminder-schedule';

type ReminderSettings = ReturnType<typeof useReminderSchedule> & {
  setGoalStatus: (status: HydrationGoalStatus) => void;
  pausedToday: boolean;
  delivery: ReturnType<typeof useReminderDelivery>;
};

const ReminderContext = createContext<ReminderSettings | null>(null);

export function ReminderProvider({ children }: PropsWithChildren) {
  const [goal, setGoalStatus] = useState<HydrationGoalStatus>();
  const reminders = useReminderSchedule(goal);
  const today = localDay(reminders.now);
  const pausedToday = goal?.day === today && goal.reached === true;
  const delivery = useReminderDelivery(reminders.schedule, goal, today);
  const { top } = useSafeAreaInsets();

  return (
    <ReminderContext.Provider value={{ ...reminders, setGoalStatus, pausedToday, delivery }}>
      {children}
      {!delivery.supported && !pausedToday && reminders.reminderDue && (
        <View style={[styles.banner, { top: top + 8 }]}>
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.message}>Time for a drink of water</Text>
          <Pressable accessibilityRole="button" onPress={reminders.dismissReminder} style={styles.dismiss}>
            <Text style={styles.dismissText}>Dismiss</Text>
          </Pressable>
        </View>
      )}
    </ReminderContext.Provider>
  );
}

export function useReminderSettings() {
  const reminders = useContext(ReminderContext);
  if (!reminders) throw new Error('ReminderProvider is required.');
  return reminders;
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute', zIndex: 10, elevation: 6, left: 16, right: 16, maxWidth: 500, alignSelf: 'center',
    backgroundColor: '#56245A', borderRadius: 14, paddingHorizontal: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  message: { color: '#FFF', flexShrink: 1, fontSize: 16, fontWeight: '600' },
  dismiss: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 5 },
  dismissText: { color: '#FFF', fontSize: 14 },
});
