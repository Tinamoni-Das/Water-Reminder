import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { EntryCorrection } from './hydration-log';
import { parseWaterAmount, waterAmountError, waterAmountInput, type WaterUnit } from './hydration-preferences';

type EntryActionsProps = {
  amountMl: number;
  unit: WaterUnit;
  details: string;
  onCorrect: (correction: EntryCorrection) => Promise<void>;
  onClose: () => void;
};

const titles = { menu: 'Water entry', edit: 'Edit water entry', delete: 'Delete water entry?' };

export function EntryActions({ amountMl, unit, details, onCorrect, onClose }: EntryActionsProps) {
  const { bottom } = useSafeAreaInsets();
  const [action, setAction] = useState<keyof typeof titles>('menu');
  const [value, setValue] = useState(() => waterAmountInput(amountMl, unit));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const pending = useRef(false);

  function dismiss() {
    if (!pending.current) onClose();
  }

  async function applyCorrection(correction: EntryCorrection) {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError(undefined);
    try {
      await onCorrect(correction);
      onClose();
    } catch {
      pending.current = false;
      setSaving(false);
      setError(correction.action === 'edit'
        ? 'Unable to save the amount. Try again.'
        : 'Unable to delete the entry. Try again.');
    }
  }

  function saveAmount() {
    const amount = value === waterAmountInput(amountMl, unit) ? amountMl : parseWaterAmount(value, unit);
    if (amount === undefined) {
      setError(waterAmountError(unit));
      return;
    }
    void applyCorrection({ action: 'edit', amountMl: amount });
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={dismiss}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable accessible={false} onPress={dismiss} style={styles.backdrop} />
        <View role="dialog" accessibilityLabel={titles[action]} accessibilityViewIsModal style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: 24 + bottom }]}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>{titles[action]}</Text>
              <Pressable accessibilityRole="button" disabled={saving} onPress={dismiss} style={styles.cancel}>
                <Text style={styles.cancelLabel}>Cancel</Text>
              </Pressable>
            </View>
            <Text style={styles.details}>{details}</Text>
            {action === 'menu' && (
              <>
                <Pressable accessibilityRole="button" onPress={() => setAction('edit')} style={styles.option}>
                  <Text style={styles.optionLabel}>Edit</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => setAction('delete')} style={styles.option}>
                  <Text style={[styles.optionLabel, styles.dangerText]}>Delete</Text>
                </Pressable>
              </>
            )}
            {action === 'edit' && (
              <>
                <Text style={styles.label}>Amount</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    accessibilityLabel={`Amount in ${unit}`}
                    autoFocus
                    selectTextOnFocus
                    editable={!saving}
                    inputMode={unit === 'oz' ? 'decimal' : 'numeric'}
                    onChangeText={(text) => {
                      setValue(text);
                      setError(undefined);
                    }}
                    onSubmitEditing={saveAmount}
                    returnKeyType="done"
                    style={styles.input}
                    value={value}
                  />
                  <Text style={styles.unit}>{unit}</Text>
                </View>
              </>
            )}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            {action !== 'menu' && (
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={action === 'edit' ? saveAmount : () => void applyCorrection({ action: 'delete' })}
                style={({ pressed }) => [styles.confirm, action === 'delete' && styles.danger, (pressed || saving) && styles.pressed]}
              >
                <Text style={styles.confirmLabel}>{action === 'edit' ? 'Save changes' : 'Delete entry'}</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(36, 18, 44, 0.44)' },
  sheet: {
    width: '100%', maxWidth: 520, maxHeight: '92%', backgroundColor: '#FFF9F5',
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
  },
  content: { paddingHorizontal: 22, paddingTop: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flexShrink: 1, color: '#351536', fontSize: 23, fontWeight: '700' },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  cancelLabel: { color: '#6F3676', fontSize: 15, fontWeight: '600' },
  details: { color: '#634765', fontSize: 15, marginBottom: 14 },
  option: { justifyContent: 'center', minHeight: 48, borderTopWidth: 1, borderTopColor: '#DAC9D0' },
  optionLabel: { color: '#351536', fontSize: 17, fontWeight: '600' },
  label: { color: '#351536', fontSize: 15, fontWeight: '600', marginBottom: 6 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14,
    borderColor: '#DCC9E3', backgroundColor: '#FFF',
  },
  input: { flex: 1, minHeight: 48, paddingHorizontal: 14, color: '#351536', fontSize: 17 },
  unit: { paddingRight: 14, color: '#634765', fontSize: 15 },
  error: { color: '#8E3546', fontSize: 14, marginTop: 8 },
  confirm: {
    marginTop: 14, minHeight: 48, paddingVertical: 10, alignItems: 'center', justifyContent: 'center',
    borderRadius: 16, backgroundColor: '#6F3676',
  },
  confirmLabel: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  danger: { backgroundColor: '#8E3546' },
  dangerText: { color: '#8E3546' },
  pressed: { opacity: 0.8 },
});
