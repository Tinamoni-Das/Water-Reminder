import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { activityInk, activityMuted, activityRule } from './activity-header';
import { clockDraft, ReminderClockInput } from './reminder-clock-input';
import { parseReminderTime, weekdays, type Reminder } from './reminder-schedule';
import { ReminderSheet } from './reminder-sheet';

type Props = {
  reminder?: Reminder;
  initialTime?: Pick<Reminder, 'minutes' | 'days'>;
  submitLabel?: string;
  saving: boolean;
  storageError?: string;
  onClose: () => void;
  onSave: (minutes: number, days: number[]) => Promise<void>;
  onDelete?: () => Promise<void>;
};

const plum = '#56245A';

export function ReminderEditor({ reminder, initialTime = reminder, submitLabel = 'Save time', saving, storageError, onClose, onSave, onDelete }: Props) {
  const [time, setTime] = useState(() => clockDraft(initialTime?.minutes ?? 8 * 60));
  const [days, setDays] = useState(initialTime?.days ?? weekdays.map((_, day) => day));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [validation, setValidation] = useState<string>();
  const [attemptedSave, setAttemptedSave] = useState(false);
  const title = confirmingDelete ? 'Delete this reminder?' : reminder ? 'Edit reminder' : 'Add a time';
  const error = validation ?? (attemptedSave ? storageError : undefined);

  function dismiss() {
    if (saving) return;
    if (confirmingDelete) {
      setConfirmingDelete(false);
      setAttemptedSave(false);
    } else {
      onClose();
    }
  }

  function saveTime() {
    const minutes = parseReminderTime(time.hour, time.minute, time.period);
    if (minutes === undefined) {
      setValidation('Enter an hour from 1–12 and minutes from 00–59.');
      return;
    }
    if (days.length === 0) {
      setValidation('Choose at least one repeat day.');
      return;
    }
    setValidation(undefined);
    setAttemptedSave(true);
    void onSave(minutes, days);
  }

  return (
    <ReminderSheet title={title} saving={saving} onClose={dismiss}>
      {!confirmingDelete && (
        <>
          <Text style={styles.label}>Time</Text>
          <ReminderClockInput
            label="Reminder"
            value={time}
            disabled={saving}
            onChange={(value) => { setTime(value); setValidation(undefined); }}
          />
          <Text style={[styles.label, styles.daysLabel]}>Repeat days</Text>
          <View style={styles.chips}>
            {weekdays.map((day, index) => {
              const selected = days.includes(index);
              return (
                <Pressable
                  key={day}
                  accessibilityRole="checkbox"
                  accessibilityLabel={day}
                  aria-checked={selected}
                  disabled={saving}
                  onPress={() => {
                    setDays((current) => current.includes(index)
                      ? current.filter((value) => value !== index)
                      : [...current, index]);
                    setValidation(undefined);
                  }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{day.slice(0, 2)}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Pressable
        accessibilityRole="button"
        disabled={saving}
        onPress={confirmingDelete ? () => { setAttemptedSave(true); void onDelete?.(); } : saveTime}
        style={({ pressed }) => [styles.submit, confirmingDelete && styles.delete, (pressed || saving) && styles.pressed]}
      >
        <Text style={styles.submitText}>{confirmingDelete ? 'Delete reminder' : submitLabel}</Text>
      </Pressable>
      {reminder && onDelete && !confirmingDelete && (
        <Pressable
          accessibilityRole="button"
          disabled={saving}
          onPress={() => {
            setValidation(undefined);
            setAttemptedSave(false);
            setConfirmingDelete(true);
          }}
          style={styles.deleteLink}
        >
          <Text style={styles.error}>Delete reminder</Text>
        </Pressable>
      )}
    </ReminderSheet>
  );
}

const styles = StyleSheet.create({
  label: { color: activityInk, fontSize: 16, fontWeight: '700', marginBottom: 7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  chip: { minWidth: 44, minHeight: 44, paddingHorizontal: 5, justifyContent: 'center', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: activityRule },
  chipSelected: { backgroundColor: '#EAD9EE', borderColor: '#8D6292' },
  chipText: { color: activityMuted, fontSize: 14 },
  chipTextSelected: { color: activityInk, fontWeight: '700' },
  daysLabel: { marginTop: 16 },
  submit: { backgroundColor: plum, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 16, padding: 8 },
  submitText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  delete: { backgroundColor: '#8E3546' },
  deleteLink: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  error: { color: '#8E3546', fontSize: 15, marginTop: 4 },
  pressed: { opacity: 0.77 },
});
