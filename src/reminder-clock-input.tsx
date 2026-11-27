import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { activityInk, activityMuted, activityRule } from './activity-header';

const periods = ['AM', 'PM'] as const;
export type ClockDraft = { hour: string; minute: string; period: (typeof periods)[number] };

export function clockDraft(minutes: number): ClockDraft {
  return {
    hour: String(Math.floor(minutes / 60) % 12 || 12),
    minute: String(minutes % 60).padStart(2, '0'),
    period: minutes < 720 ? 'AM' : 'PM',
  };
}

type Props = {
  label: string;
  value: ClockDraft;
  disabled: boolean;
  onChange: (value: ClockDraft) => void;
};

export function ReminderClockInput({ label, value, disabled, onChange }: Props) {
  return (
    <View style={styles.clock}>
      <TextInput
        accessibilityLabel={`${label} hour`}
        editable={!disabled}
        inputMode="numeric"
        selectTextOnFocus
        maxLength={2}
        value={value.hour}
        onChangeText={(hour) => onChange({ ...value, hour })}
        style={styles.input}
      />
      <Text accessible={false} style={styles.colon}>:</Text>
      <TextInput
        accessibilityLabel={`${label} minutes`}
        editable={!disabled}
        inputMode="numeric"
        selectTextOnFocus
        maxLength={2}
        value={value.minute}
        onChangeText={(minute) => onChange({ ...value, minute })}
        style={styles.input}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel={`${label} period`} style={styles.periods}>
        {periods.map((period) => (
          <Pressable
            key={period}
            accessibilityRole="radio"
            aria-checked={value.period === period}
            disabled={disabled}
            onPress={() => onChange({ ...value, period })}
            style={[styles.chip, value.period === period && styles.selected]}
          >
            <Text style={[styles.chipText, value.period === period && styles.selectedText]}>{period}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clock: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  input: { color: activityInk, backgroundColor: '#FFF', borderWidth: 1, borderColor: activityRule, fontSize: 23, width: 56, minHeight: 48, padding: 5, textAlign: 'center', borderRadius: 10 },
  colon: { color: activityInk, fontSize: 23, fontWeight: '700' },
  periods: { flexDirection: 'row', gap: 4 },
  chip: { minWidth: 44, minHeight: 44, paddingHorizontal: 5, justifyContent: 'center', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: activityRule },
  selected: { backgroundColor: '#EAD9EE', borderColor: '#8D6292' },
  chipText: { color: activityMuted, fontSize: 14 },
  selectedText: { color: activityInk, fontWeight: '700' },
});
