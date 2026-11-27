import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { formatWaterAmount, parseWaterAmount, waterAmountError, waterAmountInput, type WaterUnit } from './hydration-preferences';

const presets = [150, 200, 250, 330, 500, 750];

type AmountPickerProps = {
  title?: string;
  amountMl: number;
  unit: WaterUnit;
  onSelect: (amount: number) => Promise<void>;
  onClose: () => void;
};

export function AmountPicker({ title = 'Water amount', amountMl, unit, onSelect, onClose }: AmountPickerProps) {
  const [custom, setCustom] = useState(() => presets.includes(amountMl) ? '' : waterAmountInput(amountMl, unit));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  function dismiss() {
    if (!saving) onClose();
  }

  async function choose(amount: number) {
    if (saving) return;
    setSaving(true);
    setError(undefined);

    try {
      await onSelect(amount);
      onClose();
    } catch {
      setSaving(false);
      setError('Couldn’t save the amount. Try again.');
    }
  }

  function submitCustom() {
    const amount = parseWaterAmount(custom, unit);
    if (amount === undefined) {
      setError(waterAmountError(unit));
      return;
    }
    void choose(amount);
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={dismiss}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable accessible={false} onPress={dismiss} style={styles.backdrop} />
        <SafeAreaView
          role="dialog"
          accessibilityLabel={title}
          accessibilityViewIsModal
          style={styles.sheet}
        >
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              <Pressable accessibilityRole="button" disabled={saving} onPress={dismiss} style={styles.cancel}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
            <View style={styles.presets}>
              {presets.map((amount) => (
                <Pressable
                  key={amount}
                  accessibilityRole="button"
                  accessibilityState={{ selected: amount === amountMl }}
                  disabled={saving}
                  onPress={() => void choose(amount)}
                  style={({ pressed }) => [
                    styles.preset,
                    amount === amountMl && styles.selectedPreset,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.presetText}>{formatWaterAmount(amount, unit)}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Custom amount</Text>
            <View style={styles.inputRow}>
              <TextInput
                accessibilityLabel={`Custom amount in ${unit}`}
                editable={!saving}
                inputMode={unit === 'oz' ? 'decimal' : 'numeric'}
                onChangeText={(value) => {
                  setCustom(value);
                  setError(undefined);
                }}
                onSubmitEditing={submitCustom}
                placeholder="Enter amount"
                placeholderTextColor="#765781"
                returnKeyType="done"
                style={styles.input}
                value={custom}
              />
              <Text style={styles.unit}>{unit}</Text>
            </View>
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={submitCustom}
              style={({ pressed }) => [styles.confirm, (pressed || saving) && styles.pressed]}
            >
              <Text style={styles.confirmText}>Use amount</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(36, 18, 44, 0.44)' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '92%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: '#FFF9F5',
  },
  content: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flexShrink: 1, color: '#4B235D', fontSize: 24, fontWeight: '700' },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  cancelText: { color: '#6F3676', fontSize: 15, fontWeight: '600' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 22 },
  preset: {
    flexGrow: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCC9E3',
    backgroundColor: '#FFFFFF',
  },
  selectedPreset: { borderColor: '#8958A1', backgroundColor: '#E9D6F9' },
  presetText: { color: '#4B235D', fontSize: 15, fontWeight: '700' },
  label: { color: '#4B235D', fontSize: 15, fontWeight: '700', marginBottom: 8 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCC9E3',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  input: { flex: 1, minHeight: 48, paddingHorizontal: 14, color: '#4B235D', fontSize: 17 },
  unit: { paddingRight: 14, color: '#765781', fontSize: 15, fontWeight: '600' },
  error: { color: '#8E3546', fontSize: 14, marginTop: 8 },
  confirm: {
    marginTop: 14,
    minHeight: 48,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#6F3676',
  },
  confirmText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
