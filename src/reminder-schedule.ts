import { defaultReminderSound, restoreReminderSound, type ReminderSound } from './reminder-sounds';

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export type Reminder = {
  id: string;
  minutes: number;
  days: number[];
  enabled: boolean;
};

export type ReminderSchedule = {
  enabled: boolean;
  reminders: Reminder[];
  mode: 'scheduled' | 'timer';
  sound: ReminderSound;
  timer: TimerSettings;
  timerStartedAt: number;
};

export type TimerSettings = {
  intervalMinutes: number;
  startMinutes: number;
  endMinutes: number;
};

export const defaultReminderSchedule: ReminderSchedule = {
  enabled: false,
  mode: 'scheduled',
  sound: defaultReminderSound,
  timer: { intervalMinutes: 60, startMinutes: 8 * 60, endMinutes: 22 * 60 },
  timerStartedAt: 0,
  reminders: [
    { id: 'morning', minutes: 8 * 60, days: [0, 1, 2, 3, 4, 5, 6], enabled: true },
    { id: 'midday', minutes: 12 * 60 + 30, days: [0, 1, 2, 3, 4], enabled: true },
    { id: 'evening', minutes: 18 * 60, days: [0, 1, 2, 3, 4, 5, 6], enabled: true },
  ],
};

export function restoreReminderSchedule(stored: string | null): ReminderSchedule {
  if (stored === null) return defaultReminderSchedule;
  const saved = JSON.parse(stored) as Partial<ReminderSchedule>;
  return {
    ...defaultReminderSchedule,
    ...saved,
    timer: { ...defaultReminderSchedule.timer, ...saved.timer },
    sound: restoreReminderSound(saved.sound),
  };
}

const setupReminderId = 'setup-reminder';

export function setSetupReminder(schedule: ReminderSchedule, minutes: number, days: number[]): ReminderSchedule {
  // The defaults are suggestions. Enabling one setup time must not activate the other times.
  const entries = schedule === defaultReminderSchedule ? [] : schedule.reminders;
  const sameTime = entries.find((entry) => entry.minutes === minutes
    && entry.days.length === days.length && days.every((day) => entry.days.includes(day)));
  const reminders = entries
    .filter((entry) => entry.id !== setupReminderId && entry !== sameTime)
    .map((entry) => schedule.enabled && schedule.mode === 'scheduled' ? entry : { ...entry, enabled: false });
  return {
    ...schedule,
    enabled: true,
    mode: 'scheduled',
    reminders: [...reminders, { id: setupReminderId, minutes, days, enabled: true }],
  };
}

export function restartTimerAfterDrink(schedule: ReminderSchedule, loggedAt: number) {
  if (!schedule.enabled || schedule.mode !== 'timer' || loggedAt <= schedule.timerStartedAt) return schedule;
  return { ...schedule, timerStartedAt: loggedAt };
}

export function nextReminder(schedule: ReminderSchedule, now: Date): Date | undefined {
  if (!schedule.enabled) return undefined;
  if (schedule.mode === 'timer') return nextTimerReminder(schedule.timer, schedule.timerStartedAt, now);
  const enabled = schedule.reminders.filter((reminder) => reminder.enabled);
  if (enabled.length === 0) return undefined;

  let next: Date | undefined;
  for (let offset = 0; offset <= 7; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const weekday = (day.getDay() + 6) % 7;
    for (const reminder of enabled) {
      if (!reminder.days.includes(weekday)) continue;
      const time = new Date(day);
      time.setHours(Math.floor(reminder.minutes / 60), reminder.minutes % 60, 0, 0);
      if (time > now && (!next || time < next)) next = time;
    }
  }
  return next;
}

export function tomorrowStart(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
}

export function nextEligibleReminder(schedule: ReminderSchedule, now: Date, pauseToday: boolean) {
  return nextReminder(schedule, pauseToday ? new Date(tomorrowStart(now).getTime() - 1) : now);
}

function nextTimerReminder(timer: TimerSettings, startedAt: number, now: Date) {
  const interval = timer.intervalMinutes * 60_000;
  const earliest = startedAt + interval;
  const overnight = timer.endMinutes < timer.startMinutes;
  for (let offset = overnight ? -1 : 0; offset <= 2; offset++) {
    const start = localTime(now, offset, timer.startMinutes);
    const end = localTime(now, offset + Number(overnight), timer.endMinutes);
    // If the interval expires during quiet hours, the next window starts a new cadence.
    const first = Math.max(start, earliest);
    const elapsed = Math.max(0, Math.floor((now.getTime() - first) / interval) + 1);
    const due = first + elapsed * interval;
    if (due < end) return new Date(due);
  }
  return undefined;
}

function localTime(day: Date, offset: number, minutes: number) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset, Math.floor(minutes / 60), minutes % 60).getTime();
}

export function formatReminderTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function formatRepeatDays(days: number[]) {
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && days.every((day) => day < 5)) return 'Mon–Fri';
  if (days.length === 2 && days.includes(5) && days.includes(6)) return 'Weekends';
  return weekdays.filter((_, day) => days.includes(day)).map((day) => day.slice(0, 3)).join(', ');
}

export function parseReminderTime(hour: string, minute: string, period: 'AM' | 'PM') {
  if (!/^\d{1,2}$/.test(hour) || !/^\d{1,2}$/.test(minute)) return undefined;
  const hours = Number(hour);
  const minutes = Number(minute);
  if (hours < 1 || hours > 12 || minutes > 59) return undefined;
  return (hours % 12 + (period === 'PM' ? 12 : 0)) * 60 + minutes;
}
