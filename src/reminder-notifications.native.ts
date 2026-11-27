import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import { reminderNotificationPrefix, type PlannedReminder } from './reminder-notification-plan';
import { reminderTones, type ReminderSound } from './reminder-sounds';

type ReminderPermission = 'ready' | 'requestable' | 'blocked';
export const supportsNativeReminders = true;

function classifyPermission(permission: Notifications.NotificationPermissionsStatus): ReminderPermission {
  if (Platform.OS === 'ios') {
    const status = permission.ios?.status;
    if (status === IosAuthorizationStatus.AUTHORIZED
      || status === IosAuthorizationStatus.PROVISIONAL
      || status === IosAuthorizationStatus.EPHEMERAL) return 'ready';
    if (status === IosAuthorizationStatus.DENIED) return 'blocked';
  } else if (permission.granted) {
    return 'ready';
  }
  return permission.canAskAgain ? 'requestable' : 'blocked';
}

async function prepareChannel(sound: ReminderSound) {
  const name = sound.enabled ? reminderTones[sound.tone].label : 'Silent';
  const channelId = `hydration-reminders-${sound.enabled ? sound.tone : 'silent'}`;
  if (Platform.OS === 'android') {
    // Android retains a channel's original sound, so each tone needs its own channel.
    await Notifications.setNotificationChannelAsync(channelId, {
      name: `Hydration reminders (${name})`,
      importance: AndroidImportance.HIGH,
      sound: sound.enabled ? reminderTones[sound.tone].filename : null,
    });
  }
  return channelId;
}

export async function readReminderPermission() {
  return classifyPermission(await Notifications.getPermissionsAsync());
}

export async function requestReminderPermission(sound: ReminderSound) {
  await prepareChannel(sound);
  const current = await readReminderPermission();
  if (current !== 'requestable') return current;
  return classifyPermission(await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true },
  }));
}

export async function reconcileReminderNotifications(plan: PlannedReminder[], sound: ReminderSound, isCurrent: () => boolean) {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const owned = pending.filter(({ identifier }) => identifier.startsWith(reminderNotificationPrefix));
  const soundKey = sound.enabled ? sound.tone : 'silent';
  const requests = plan.map((item) => ({ item, identifier: `${item.id}:sound:${soundKey}` }));
  const desired = new Set(requests.map(({ identifier }) => identifier));
  for (const { identifier } of owned) {
    if (!isCurrent()) return;
    if (!desired.has(identifier)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  const existing = new Set(owned.map(({ identifier }) => identifier));
  const additions = requests.filter(({ identifier }) => !existing.has(identifier));
  if (additions.length === 0 || !isCurrent()) return;
  const channelId = await prepareChannel(sound);
  for (const { item, identifier } of additions) {
    if (!isCurrent()) return;
    if (item.kind === 'date' && item.at <= Date.now()) continue;
    const trigger: Notifications.SchedulableNotificationTriggerInput = item.kind === 'date'
      ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, channelId }
      : {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: item.weekday,
        hour: Math.floor(item.minutes / 60),
        minute: item.minutes % 60,
        channelId,
      };
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: 'Lilac',
        body: 'Time for a drink of water',
        sound: sound.enabled ? reminderTones[sound.tone].filename : false,
        data: { reminderSoundEnabled: sound.enabled },
      },
      trigger,
    });
  }
}

export function installReminderPresentationHandler(canPresent: () => boolean) {
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const owned = request.identifier.startsWith(reminderNotificationPrefix);
      const show = !owned || canPresent();
      const playSound = !owned || request.content.data?.reminderSoundEnabled !== false;
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show && playSound, shouldSetBadge: false };
    },
  });
  return () => Notifications.setNotificationHandler(null);
}

export function subscribeToReminderDelivery(onDelivery: () => void) {
  const subscription = Notifications.addNotificationReceivedListener(({ request }) => {
    if (request.identifier.startsWith(reminderNotificationPrefix)) onDelivery();
  });
  return () => subscription.remove();
}
