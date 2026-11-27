import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { localDay } from './hydration-log';
import { supportsNativeReminders } from './reminder-notifications';
import { nextEligibleReminder, restartTimerAfterDrink, restoreReminderSchedule, tomorrowStart, type ReminderSchedule } from './reminder-schedule';
import type { HydrationGoalStatus } from './use-reminder-delivery';

const storageKey = 'lilac:reminder-schedule:v1';
type ScheduleUpdate = (current: ReminderSchedule) => ReminderSchedule;

export function useReminderSchedule(goal: HydrationGoalStatus | undefined) {
  const [schedule, setSchedule] = useState<ReminderSchedule>();
  const [now, setNow] = useState(() => new Date());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [reminderDue, setReminderDue] = useState(false);
  const pending = useRef(false);
  const currentSchedule = useRef<ReminderSchedule>(undefined);
  const writeQueue = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const loaded = restoreReminderSchedule(await AsyncStorage.getItem(storageKey));
        if (active) {
          currentSchedule.current ??= loaded;
          setSchedule(currentSchedule.current);
        }
      } catch {
        if (active && !currentSchedule.current) setError("Couldn't load your reminder settings.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function armReminder() {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      if (!schedule || (AppState.currentState && AppState.currentState !== 'active')) return;
      const paused = goal?.day === localDay(current) && goal.reached === true;
      const due = supportsNativeReminders ? undefined : nextEligibleReminder(schedule, current, paused);
      const delay = Math.min(due ? due.getTime() - current.getTime() : 60_000, tomorrowStart(current).getTime() - current.getTime(), 60_000);
      timer = setTimeout(() => {
        const lateness = due ? Date.now() - due.getTime() : -1;
        if (
          due
          && schedule === currentSchedule.current
          && (!AppState.currentState || AppState.currentState === 'active')
          && lateness >= 0 && lateness < 60_000
          && nextEligibleReminder(schedule, new Date(due.getTime() - 1), paused)?.getTime() === due.getTime()
        ) setReminderDue(true);
        armReminder();
      }, delay);
    }
    armReminder();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') armReminder();
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [schedule, goal]);

  function updateSchedule(update: ScheduleUpdate, failure: string) {
    const result = writeQueue.current.then(async () => {
      try {
        const current = currentSchedule.current ?? restoreReminderSchedule(await AsyncStorage.getItem(storageKey));
        const next = update(current);
        if (next !== current) await AsyncStorage.setItem(storageKey, JSON.stringify(next));
        currentSchedule.current = next;
        setSchedule(next);
        if (next !== current) {
          setReminderDue(false);
          setNow(new Date());
          setError(undefined);
        }
        return true;
      } catch {
        setError(failure);
        return false;
      }
    });
    writeQueue.current = result.then(() => {});
    return result;
  }

  async function save(update: ScheduleUpdate) {
    if (pending.current) return false;
    pending.current = true;
    setSaving(true);
    setError(undefined);
    try {
      return await updateSchedule((current) => {
        const next = update(current);
        if (next.enabled && next.mode === 'timer' && (
          !current.enabled || current.mode !== 'timer' || next.timer !== current.timer
        )) return { ...next, timerStartedAt: Date.now() };
        return next;
      }, 'Could not save your reminder settings. Try again.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function onWaterLogged(loggedAt: Date) {
    // Use the tap timestamp only after the water entry has been saved successfully.
    void updateSchedule(
      (current) => restartTimerAfterDrink(current, loggedAt.getTime()),
      'Could not restart the hydration timer.',
    );
  }

  function retryLoad() {
    setError(undefined);
    setLoadAttempt((attempt) => attempt + 1);
  }

  return { schedule, now, saving, error, save, retryLoad, onWaterLogged, reminderDue, dismissReminder: () => setReminderDue(false) };
}
