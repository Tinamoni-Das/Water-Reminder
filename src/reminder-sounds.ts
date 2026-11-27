export const reminderTones = {
  chime: { label: 'Chime', filename: 'lilac_chime.wav' },
  droplet: { label: 'Droplet', filename: 'lilac_droplet.wav' },
  softBell: { label: 'Soft bell', filename: 'lilac_soft_bell.wav' },
} as const;

export type ReminderTone = keyof typeof reminderTones;
export type ReminderSound = { enabled: boolean; tone: ReminderTone };

export const defaultReminderSound: ReminderSound = { enabled: true, tone: 'chime' };

export function restoreReminderSound(saved?: Partial<ReminderSound>): ReminderSound {
  const enabled = typeof saved?.enabled === 'boolean' ? saved.enabled : defaultReminderSound.enabled;
  const tone = saved?.tone;
  return {
    enabled,
    tone: tone && Object.prototype.hasOwnProperty.call(reminderTones, tone) ? tone : defaultReminderSound.tone,
  };
}
