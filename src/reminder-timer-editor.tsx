import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { activityInk, activityRule } from './activity-header';
import { clockDraft, ReminderClockInput } from './reminder-clock-input';
import { parseReminderTime, type TimerSettings } from './reminder-schedule';
import { ReminderSheet } from './reminder-sheet';

export type TimerField = 'interval' | 'hours';

type Props = {
  field: TimerField;
  timer: TimerSettings;
  saving: boolean;
  storageError?: string;
  onClose: () => void;
  onSave: (settings: TimerSettings) => Promise<void>;
};

export function ReminderTimerEditor({ field, timer, saving, storageError, onClose, onSave }: Props) {
  const [interval, setInterval] = useState(String(timer.intervalMinutes));
  const [start, setStart] = useState(() => clockDraft(timer.startMinutes));
  const [end, setEnd] = useState(() => clockDraft(timer.endMinutes));
  const [validation, setValidation] = useState<string>();
  const [attemptedSave, setAttemptedSave] = useState(false);
  const error = validation ?? (attemptedSave ? storageError : undefined);
  const editingInterval = field === 'interval';

  function save() {
    let next: TimerSettings;
    if (editingInterval) {
      const intervalMinutes = Number(interval);
      if (!/^\d+$/.test(interval) || intervalMinutes < 1 || intervalMinutes > 1440) {
        setValidation('Enter a whole number from 1 to 1,440 minutes.');
        return;
      }
      next = { ...timer, intervalMinutes };
    } else {
      const startMinutes = parseReminderTime(start.hour, start.minute, start.period);
      const endMinutes = parseReminderTime(end.hour, end.minute, end.period);
      if (startMinutes === undefined || endMinutes === undefined) {
        setValidation('Enter valid start and end times.');
        return;
      }
      if (startMinutes === endMinutes) {
        setValidation('Choose different start and end times.');
        return;
      }
      next = { ...timer, startMinutes, endMinutes };
    }
    setValidation(undefined);
    setAttemptedSave(true);
    void onSave(next);
  }

  return (
    <ReminderSheet title={editingInterval ? 'Repeat every' : 'Active hours'} saving={saving} onClose={() => { if (!saving) onClose(); }}>
      {editingInterval ? (
        <View style={styles.intervalRow}>
          <TextInput
            accessibilityLabel="Repeat interval in minutes"
            editable={!saving}
            inputMode="numeric"
            selectTextOnFocus
            maxLength={4}
            value={interval}
            onChangeText={(value) => { setInterval(value); setValidation(undefined); }}
            style={styles.input}
          />
          <Text style={styles.label}>minutes</Text>
        </View>
      ) : (
        <View style={styles.hours}>
          <Text style={styles.label}>Start</Text>
          <ReminderClockInput
            label="Start"
            value={start}
            disabled={saving}
            onChange={(value) => { setStart(value); setValidation(undefined); }}
          />
          <Text style={styles.label}>End</Text>
          <ReminderClockInput
            label="End"
            value={end}
            disabled={saving}
            onChange={(value) => { setEnd(value); setValidation(undefined); }}
          />
        </View>
      )}
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Pressable
        accessibilityRole="button"
        disabled={saving}
        onPress={save}
        style={({ pressed }) => [styles.save, (pressed || saving) && styles.pressed]}
      >
        <Text style={styles.saveText}>Save</Text>
      </Pressable>
    </ReminderSheet>
  );
}

const styles = StyleSheet.create({
  label: { color: activityInk, fontSize: 16, fontWeight: '600' },
  hours: { gap: 8 },
  intervalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { minHeight: 48, minWidth: 77, paddingHorizontal: 10, backgroundColor: '#FFF', color: activityInk, fontSize: 21, borderWidth: 1, borderColor: activityRule, borderRadius: 10 },
  error: { color: '#8E3546', fontSize: 15, marginTop: 8 },
  save: { minHeight: 48, padding: 8, justifyContent: 'center', alignItems: 'center', marginTop: 16, backgroundColor: '#56245A', borderRadius: 12 },
  saveText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.77 },
});
