import { useAudioPlayer } from 'expo-audio';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { activityInk, activityMuted, activityRule } from './activity-header';
import { ReminderSheet } from './reminder-sheet';
import { reminderTones, type ReminderSound, type ReminderTone } from './reminder-sounds';

const plum = '#56245A';
const tracks: Record<ReminderTone, number> = {
  chime: require('../assets/reminder-sounds/lilac_chime.wav'),
  droplet: require('../assets/reminder-sounds/lilac_droplet.wav'),
  softBell: require('../assets/reminder-sounds/lilac_soft_bell.wav'),
};
const tones = Object.keys(reminderTones) as ReminderTone[];

type Props = {
  sound: ReminderSound;
  saving: boolean;
  storageError?: string;
  onChange: (sound: ReminderSound) => Promise<boolean>;
};

export function ReminderSoundSettings({ sound, saving, storageError, onChange }: Props) {
  const [pickingTone, setPickingTone] = useState(false);
  const label = reminderTones[sound.tone].label;

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>Sound</Text>
      <View style={styles.row}>
        <Text style={styles.label}>Sound</Text>
        <Switch
          accessibilityLabel="Reminder sound"
          disabled={saving}
          value={sound.enabled}
          thumbColor="#FFF"
          trackColor={{ false: '#C9BAC8', true: plum }}
          onValueChange={(enabled) => void onChange({ ...sound, enabled })}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tone, ${label}`}
        disabled={saving}
        onPress={() => setPickingTone(true)}
        style={styles.row}
      >
        <Text style={styles.label}>Tone</Text>
        <Text style={styles.value}>{label}</Text>
        <Text accessible={false} style={styles.chevron}>›</Text>
      </Pressable>
      <SoundPreview key={sound.tone} tone={sound.tone} />
      {pickingTone && (
        <ReminderSheet title="Reminder tone" saving={saving} onClose={() => { if (!saving) setPickingTone(false); }}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Reminder tone">
            {tones.map((tone) => {
              const selected = tone === sound.tone;
              return (
                <Pressable
                  key={tone}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  disabled={saving}
                  onPress={async () => {
                    if (selected || await onChange({ ...sound, tone })) setPickingTone(false);
                  }}
                  style={[styles.row, selected && styles.selected]}
                >
                  <Text style={styles.label}>{reminderTones[tone].label}</Text>
                  {selected && <Text accessible={false} style={styles.check}>✓</Text>}
                </Pressable>
              );
            })}
          </View>
          {storageError && <Text accessibilityRole="alert" style={styles.error}>{storageError}</Text>}
        </ReminderSheet>
      )}
    </View>
  );
}

function SoundPreview({ tone }: { tone: ReminderTone }) {
  const player = useAudioPlayer(tracks[tone]);
  const [error, setError] = useState(false);

  async function testSound() {
    setError(false);
    try {
      if (player.currentTime > 0) await player.seekTo(0);
      player.play();
    } catch {
      setError(true);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={`Plays the ${reminderTones[tone].label} tone`}
        onPress={() => void testSound()}
        style={({ pressed }) => [styles.test, pressed && styles.pressed]}
      >
        <Text style={styles.testLabel}>Test Sound</Text>
      </Pressable>
      {error && <Text accessibilityRole="alert" style={styles.error}>Could not play this tone. Try again.</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 21 },
  heading: { color: activityInk, fontSize: 20, fontWeight: '700', paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: activityRule },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: activityRule },
  label: { color: activityInk, fontSize: 17, fontWeight: '600', flex: 1 },
  value: { color: activityMuted, fontSize: 16 },
  chevron: { color: plum, fontSize: 25 },
  selected: { backgroundColor: '#EDDEEF', borderRadius: 9, paddingHorizontal: 10 },
  check: { color: plum, fontSize: 17 },
  test: { minHeight: 45, alignItems: 'center', justifyContent: 'center', marginTop: 14, padding: 8, borderWidth: 1, borderColor: plum, borderRadius: 11 },
  testLabel: { color: plum, fontSize: 17, fontWeight: '700' },
  pressed: { backgroundColor: '#EDDEEF' },
  error: { color: '#8E3546', fontSize: 14, marginTop: 8 },
});
