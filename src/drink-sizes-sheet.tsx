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

import { VesselGlyph, vesselNames } from './drink-buttons';
import { DEFAULT_VESSEL_SIZES, VESSELS, type Vessel, type VesselSizes } from './hydration-log';
import { parseWaterAmount, waterAmountError, waterAmountInput, type WaterUnit } from './hydration-preferences';

const MIN_ML = 10;
const MAX_ML = 3000;
const ML_PER_OZ = 29.5735295625;

/** Lets people set the size of each drink button in one place, with steppers or a typed amount. */
export function DrinkSizesSheet({ sizes, unit, onSave, onClose }: {
  sizes: VesselSizes;
  unit: WaterUnit;
  onSave: (sizes: VesselSizes) => Promise<void>;
  onClose: () => void;
}) {
  const [drafts, setDrafts] = useState(() => mapVessels((vessel) => waterAmountInput(sizes[vessel], unit)));
  const [invalid, setInvalid] = useState<Vessel>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  function change(vessel: Vessel, value: string) {
    setDrafts((current) => ({ ...current, [vessel]: value }));
    setInvalid(undefined);
    setError(undefined);
  }

  function step(vessel: Vessel, direction: 1 | -1) {
    const current = parseWaterAmount(drafts[vessel], unit) ?? sizes[vessel];
    const stepMl = unit === 'oz' ? ML_PER_OZ : 50;
    // Snap to the step grid first so odd amounts land on round numbers.
    const snapped = direction > 0
      ? Math.floor(current / stepMl + 1e-6) * stepMl + stepMl
      : Math.ceil(current / stepMl - 1e-6) * stepMl - stepMl;
    const next = Math.min(MAX_ML, Math.max(MIN_ML, Math.round(snapped)));
    change(vessel, waterAmountInput(next, unit));
  }

  function resetDefaults() {
    setDrafts(mapVessels((vessel) => waterAmountInput(DEFAULT_VESSEL_SIZES[vessel], unit)));
    setInvalid(undefined);
    setError(undefined);
  }

  async function save() {
    if (saving) return;
    const next = { ...sizes };
    for (const vessel of VESSELS) {
      const amount = parseWaterAmount(drafts[vessel], unit);
      if (amount === undefined || amount < MIN_ML || amount > MAX_ML) {
        setInvalid(vessel);
        setError(amount === undefined ? waterAmountError(unit) : `Choose an amount between ${waterAmountInput(MIN_ML, unit)} and ${waterAmountInput(MAX_ML, unit)} ${unit}.`);
        return;
      }
      next[vessel] = amount;
    }
    setSaving(true);
    try {
      await onSave(next);
      onClose();
    } catch {
      setSaving(false);
      setError('Couldn’t save your drink sizes. Try again.');
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={() => { if (!saving) onClose(); }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable accessible={false} onPress={() => { if (!saving) onClose(); }} style={styles.backdrop} />
        <SafeAreaView role="dialog" accessibilityLabel="Your drinks" accessibilityViewIsModal style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>Your drinks</Text>
              <Pressable accessibilityRole="button" disabled={saving} onPress={onClose} style={styles.cancel}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
            <Text style={styles.subtitle}>Set how much each button adds.</Text>
            {VESSELS.map((vessel) => (
              <View key={vessel} style={[styles.row, invalid === vessel && styles.invalidRow]}>
                <View style={styles.glyph}><VesselGlyph vessel={vessel} /></View>
                <Text style={styles.name}>{vesselNames[vessel]}</Text>
                <View style={styles.stepper}>
                  <StepButton label={`Smaller ${vesselNames[vessel].toLowerCase()}`} symbol="−" disabled={saving} onPress={() => step(vessel, -1)} />
                  <TextInput
                    accessibilityLabel={`${vesselNames[vessel]} size in ${unit}`}
                    editable={!saving}
                    inputMode={unit === 'oz' ? 'decimal' : 'numeric'}
                    onChangeText={(value) => change(vessel, value)}
                    selectTextOnFocus
                    style={styles.input}
                    value={drafts[vessel]}
                  />
                  <StepButton label={`Bigger ${vesselNames[vessel].toLowerCase()}`} symbol="+" disabled={saving} onPress={() => step(vessel, 1)} />
                </View>
                <Text style={styles.unit}>{unit}</Text>
              </View>
            ))}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={resetDefaults}
              style={styles.reset}
            >
              <Text style={styles.resetText}>Reset to defaults</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void save()}
              style={({ pressed }) => [styles.confirm, (pressed || saving) && styles.pressed]}
            >
              <Text style={styles.confirmText}>{saving ? 'Saving…' : 'Save sizes'}</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function StepButton({ label, symbol, disabled, onPress }: { label: string; symbol: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
    >
      <Text style={styles.stepText}>{symbol}</Text>
    </Pressable>
  );
}

function mapVessels<T>(value: (vessel: Vessel) => T): Record<Vessel, T> {
  return { cup: value('cup'), glass: value('glass'), bottle: value('bottle') };
}

const ink = '#4B235D';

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
  title: { flexShrink: 1, color: ink, fontSize: 24, fontWeight: '700' },
  subtitle: { color: '#765781', fontSize: 15, marginBottom: 14 },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  cancelText: { color: '#6F3676', fontSize: 15, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6D7EA',
    backgroundColor: '#FFFFFF',
  },
  invalidRow: { borderColor: '#B8566A' },
  glyph: { width: 30, alignItems: 'center' },
  name: { flex: 1, color: ink, fontSize: 16, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFE2F7',
  },
  stepText: { color: ink, fontSize: 22, fontWeight: '600', lineHeight: 26 },
  input: {
    width: 64,
    minHeight: 40,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCC9E3',
    color: ink,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  unit: { width: 26, color: '#765781', fontSize: 14, fontWeight: '600' },
  error: { color: '#8E3546', fontSize: 14, marginTop: 4 },
  reset: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 4 },
  resetText: { color: '#6F3676', fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  confirm: {
    marginTop: 6,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#6F3676',
  },
  confirmText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.75 },
});
