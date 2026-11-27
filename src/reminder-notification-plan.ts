import { nextEligibleReminder, nextReminder, type ReminderSchedule } from './reminder-schedule';

export const reminderNotificationPrefix = 'lilac-hydration-v1:';
export const reminderQueueLimit = 60;

export type PlannedReminder =
  | { id: string; at: number; kind: 'date' }
  | { id: string; at: number; kind: 'weekly'; weekday: number; minutes: number };

function dateReminder(at: number): PlannedReminder {
  return { id: `${reminderNotificationPrefix}date:${at}`, at, kind: 'date' };
}

export function planReminderNotifications(schedule: ReminderSchedule, now: Date, pauseToday: boolean, limit = reminderQueueLimit) {
  if (!schedule.enabled || limit <= 0) return [];
  if (schedule.mode === 'timer') {
    const result: PlannedReminder[] = [];
    let next = nextEligibleReminder(schedule, now, pauseToday);
    while (next && result.length < limit) {
      result.push(dateReminder(next.getTime()));
      next = nextReminder(schedule, next);
    }
    return result;
  }

  const repeating = new Map<string, PlannedReminder>();
  const deferred = new Map<string, PlannedReminder>();
  for (const reminder of schedule.reminders) {
    if (!reminder.enabled) continue;
    for (const day of reminder.days) {
      const weekday = (day + 1) % 7;
      const offset = (weekday - now.getDay() + 7) % 7;
      const hour = Math.floor(reminder.minutes / 60);
      const minute = reminder.minutes % 60;
      const occurrence = (days: number) =>
        new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, minute).getTime();
      const first = occurrence(offset);
      if (pauseToday && offset === 0) {
        // A weekly trigger would still fire today. Keep future weeks with one-shot
        // triggers until the next reconciliation can restore the recurring trigger.
        for (let week = 1; week <= 4; week++) {
          const request = dateReminder(occurrence(week * 7));
          deferred.set(request.id, request);
        }
      } else {
        const id = `${reminderNotificationPrefix}weekly:${weekday}:${reminder.minutes}`;
        repeating.set(id, { id, at: first > now.getTime() ? first : occurrence(offset + 7), kind: 'weekly', weekday: weekday + 1, minutes: reminder.minutes });
      }
    }
  }
  return [...repeating.values(), ...deferred.values()].sort((a, b) => a.at - b.at).slice(0, limit);
}
