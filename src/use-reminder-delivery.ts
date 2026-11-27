import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { localDay } from './hydration-log';
import { planReminderNotifications } from './reminder-notification-plan';
import {
  installReminderPresentationHandler,
  readReminderPermission,
  reconcileReminderNotifications,
  requestReminderPermission,
  subscribeToReminderDelivery,
  supportsNativeReminders,
  type ReminderPermission,
} from './reminder-notifications';
import type { ReminderSchedule } from './reminder-schedule';
import { defaultReminderSound } from './reminder-sounds';

export type HydrationGoalStatus = { day: string; reached: boolean | undefined };

export function useReminderDelivery(schedule: ReminderSchedule | undefined, goal: HydrationGoalStatus | undefined, today: string) {
  const [permission, setPermission] = useState<ReminderPermission>();
  const [error, setError] = useState<string>();
  const [refresh, setRefresh] = useState(0);
  const asking = useRef(false);
  const queue = useRef(Promise.resolve());
  const presentation = useRef({ schedule, goal });

  useLayoutEffect(() => {
    presentation.current = { schedule, goal };
  }, [schedule, goal]);

  useEffect(() => {
    if (!supportsNativeReminders) return;
    const refreshDelivery = () => setRefresh((value) => value + 1);
    const stopPresentation = installReminderPresentationHandler(() => {
      const current = presentation.current;
      const reachedToday = current.goal?.reached === true && current.goal.day === localDay(new Date());
      return current.schedule?.enabled !== false && !reachedToday;
    });
    const stopDelivery = subscribeToReminderDelivery(refreshDelivery);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshDelivery();
    });
    return () => {
      stopPresentation();
      stopDelivery();
      appState.remove();
    };
  }, []);

  useEffect(() => {
    if (!supportsNativeReminders || !schedule) return;
    let active = true;
    queue.current = queue.current.then(async () => {
      if (!active) return;
      try {
        const currentPermission = await readReminderPermission();
        if (!active) return;
        setPermission(currentPermission);
        const now = new Date();
        const enabled = schedule.enabled && currentPermission === 'ready';
        // Keep an existing queue while today's stored intake is loading.
        if (enabled && (goal?.day !== localDay(now) || goal.reached === undefined)) return;
        const plan = enabled ? planReminderNotifications(schedule, now, goal?.reached === true) : [];
        await reconcileReminderNotifications(plan, schedule.sound, () => active);
        if (active) setError(undefined);
      } catch {
        if (active) setError('Could not update device reminders.');
      }
    });
    return () => { active = false; };
  }, [schedule, goal, today, refresh]);

  async function enableDeviceNotifications() {
    if (!supportsNativeReminders || asking.current) return;
    asking.current = true;
    try {
      const result = await requestReminderPermission(schedule?.sound ?? defaultReminderSound);
      setPermission(result);
      setRefresh((value) => value + 1);
      return result;
    } catch {
      setError('Could not request notification permission.');
    } finally {
      asking.current = false;
    }
  }

  async function openNotificationSettings() {
    try {
      await Linking.openSettings();
    } catch {
      setError('Could not open device settings.');
    }
  }

  return {
    supported: supportsNativeReminders,
    permission,
    error,
    enableDeviceNotifications,
    openNotificationSettings,
    retry: () => setRefresh((value) => value + 1),
  };
}
