import type { PlannedReminder } from './reminder-notification-plan';
import type { ReminderSound } from './reminder-sounds';

export type ReminderPermission = 'ready' | 'requestable' | 'blocked';
export const supportsNativeReminders: boolean = false;

export async function readReminderPermission(): Promise<ReminderPermission> { return 'ready'; }
export async function requestReminderPermission(_sound: ReminderSound): Promise<ReminderPermission> { return 'ready'; }
export async function reconcileReminderNotifications(_plan: PlannedReminder[], _sound: ReminderSound, _isCurrent: () => boolean) {}
export function installReminderPresentationHandler(_canPresent: () => boolean) { return () => {}; }
export function subscribeToReminderDelivery(_onDelivery: () => void) { return () => {}; }
