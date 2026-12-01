import { router } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { activityInk as ink, activityMuted as muted, activityRule as rule, activitySand as sand, activitySerif as serif } from '../activity-header';
import { formatWaterAmount, parseWaterAmount, waterAmountError, waterAmountInput, type WaterUnit } from '../hydration-preferences';
import { AppTabs } from '../app-tabs';
import { DrinkSizesSheet } from '../drink-sizes-sheet';
import { VESSELS } from '../hydration-log';
import { useHydrationData } from '../hydration-provider';
import { activities, conditions, dailyLimit, personalTarget } from '../hydration-target';
import { companionForProfile, parseProfileValue, type Gender, type ProfileField } from '../profile';

const units: WaterUnit[] = ['mL', 'oz'];
const profileFields = [
  { id: 'age', label: 'Age', unit: 'years', inputMode: 'numeric' },
  { id: 'weightKg', label: 'Weight', unit: 'kg', inputMode: 'decimal' },
  { id: 'heightCm', label: 'Height', unit: 'cm', inputMode: 'decimal' },
] as const;
const genders = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'prefer-not-to-say', label: 'Prefer not to say' },
] as const satisfies readonly { id: Gender; label: string }[];

export default function SettingsRoute() {
  const { goalMl, unit, preferences, preferencesError, retryPreferences, setDailyGoal, setUnit, updateProfile, vesselSizes, updateVesselSizes } = useHydrationData();
  const [editingSizes, setEditingSizes] = useState(false);
  const profile = preferences?.profile;
  const [editor, setEditor] = useState<'goal' | 'unit' | 'name' | 'companion' | 'activity' | 'condition' | ProfileField>();
  const target = personalTarget(profile);
  const personal = preferences?.goalMode === 'personal';
  const [input, setInput] = useState('');
  const [error, setError] = useState<string>();
  const [genderError, setGenderError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  function toggleEditor(field: NonNullable<typeof editor>, value = '') {
    setError(undefined);
    setEditor(editor === field ? undefined : field);
    setInput(value);
  }

  function updateInput(value: string) {
    setInput(value);
    setError(undefined);
  }


  async function save(write: () => Promise<void>, failureMessage: string, target: 'editor' | 'gender' = 'editor') {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    const reportError = target === 'gender' ? setGenderError : setError;
    reportError(undefined);
    try {
      await write();
      if (target === 'editor') setEditor(undefined);
    } catch {
      reportError(failureMessage);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function submitGoal() {
    const amount = input === waterAmountInput(goalMl, unit) ? goalMl : parseWaterAmount(input, unit);
    if (amount === undefined) {
      setError(waterAmountError(unit));
      return;
    }
    void save(() => setDailyGoal(amount), "Couldn't save the daily goal. Try again.");
  }

  function submitProfileField(field: ProfileField) {
    const value = parseProfileValue(field, input);
    if (value === null) {
      setError(field === 'age' ? 'Enter age in whole years or leave it blank.' : 'Enter a positive number or leave it blank.');
      return;
    }
    void save(() => updateProfile({ [field]: value }), "Couldn't save this profile detail. Try again.");
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Image accessible={false} pointerEvents="none" source={require('../../assets/activity/shoreline.png')} resizeMode="stretch" style={styles.shoreline} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={styles.title}>Settings</Text>
          <Text accessibilityRole="header" style={styles.heading}>Hydration</Text>
          <View style={styles.card}>
            <SettingsRow
              label="Daily goal"
              value={`${formatWaterAmount(goalMl, unit)} · ${personal ? 'Personalized' : 'Custom'}`}
              expanded={editor === 'goal'}
              disabled={!preferences || saving}
              onPress={() => toggleEditor('goal', waterAmountInput(goalMl, unit))}
            />
            {editor === 'goal' && (
              <>
                <View style={styles.personal}>
                  <Text style={styles.personalTitle}>Personalized for you: {formatWaterAmount(target.goalMl, unit)}</Text>
                  {target.parts.map((part, index) => (
                    <Text key={part.label} style={styles.hint}>{index ? (part.ml < 0 ? '− ' : '+ ') : ''}{part.label}: {formatWaterAmount(Math.abs(Math.round(part.ml)), unit)}</Text>
                  ))}
                  <Text style={styles.hint}>Safe daily limit: {formatWaterAmount(dailyLimit(profile, goalMl), unit)}. Drinks can’t be added past it.</Text>
                  {target.needsDoctor && (
                    <Text style={styles.doctor}>You told us about a health condition. Follow your doctor’s daily fluid amount if they gave you one.</Text>
                  )}
                  {!personal || goalMl !== target.goalMl ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={saving}
                      onPress={() => void save(() => setDailyGoal(target.goalMl, 'personal'), "Couldn't save the daily goal. Try again.")}
                      style={styles.save}
                    >
                      <Text style={styles.saveText}>Use personalized goal</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.hint}>Updates automatically when you change your age, height, weight, activity or health.</Text>
                  )}
                </View>
                <SettingsTextEditor
                  label="Or set your own goal" submitLabel="Save my own goal" unit={unit} inputMode={unit === 'oz' ? 'decimal' : 'numeric'}
                  value={input} saving={saving} error={error} onChange={updateInput} onSubmit={submitGoal}
                />
              </>
            )}
            <View style={styles.divider} />
            <SettingsRow label="Units" value={unit} expanded={editor === 'unit'} disabled={!preferences || saving} onPress={() => toggleEditor('unit')} />
            {editor === 'unit' && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Water units" style={styles.editor}>
                {units.map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: option === unit }}
                    disabled={saving}
                    onPress={() => void save(() => setUnit(option), "Couldn't save the units. Try again.")}
                    style={[styles.option, option === unit && styles.selected]}
                  >
                    <Text style={styles.label}>{option}</Text>
                  </Pressable>
                ))}
                {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              </View>
            )}
            <View style={styles.divider} />
            <SettingsRow
              label="Drink sizes"
              value={vesselSizes ? `${VESSELS.map((vessel) => waterAmountInput(vesselSizes[vessel], unit)).join(' · ')} ${unit}` : undefined}
              disabled={!vesselSizes}
              onPress={() => setEditingSizes(true)}
            />
          </View>
          {preferencesError && (
            <Pressable accessibilityRole="button" onPress={retryPreferences} style={styles.retry}>
              <Text style={styles.error}>Could not load hydration settings. Tap to retry.</Text>
            </Pressable>
          )}
          <Text accessibilityRole="header" style={[styles.heading, styles.profileHeading]}>Profile</Text>
          <View style={styles.card}>
            <SettingsRow label="Name" value={profile?.name ?? 'Not set'} expanded={editor === 'name'} disabled={!profile || saving} onPress={() => toggleEditor('name', profile?.name)} />
            {editor === 'name' && (
              <SettingsTextEditor
                label="Name" submitLabel="Save name" inputMode="text" value={input} saving={saving} error={error}
                onChange={updateInput} onSubmit={() => void save(() => updateProfile({ name: input.trim() || undefined }), "Couldn't save the name. Try again.")}
                optional
              />
            )}
            <View style={styles.divider} />
            {profileFields.map(({ id, label, unit: fieldUnit, inputMode }) => {
              const value = profile?.[id];
              return (
                <View key={id}>
                  <SettingsRow
                    label={label} value={value === undefined ? 'Not set' : `${value} ${fieldUnit}`}
                    expanded={editor === id} disabled={!profile || saving}
                    onPress={() => toggleEditor(id, value === undefined ? '' : String(value))}
                  />
                  {editor === id && (
                    <SettingsTextEditor
                      label={label} submitLabel={`Save ${label.toLowerCase()}`} unit={fieldUnit} inputMode={inputMode}
                      value={input} saving={saving} error={error} onChange={updateInput} onSubmit={() => submitProfileField(id)}
                      optional
                    />
                  )}
                  <View style={styles.divider} />
                </View>
              );
            })}
            <View accessibilityRole="radiogroup" accessibilityLabel="Gender" style={styles.genderGroup}>
              <Text style={styles.label}>Gender</Text>
              {genders.map(({ id, label }) => {
                const checked = !!profile && (profile.gender ?? 'prefer-not-to-say') === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    accessibilityState={{ checked, disabled: !profile || saving }}
                    disabled={!profile || saving}
                    onPress={() => void save(() => updateProfile({ gender: id, companion: undefined }), "Couldn't save the gender choice. Try again.", 'gender')}
                    style={({ pressed }) => [styles.option, styles.genderOption, checked && styles.selected, pressed && styles.pressed]}
                  >
                    <View style={[styles.radio, checked && styles.radioSelected]}>
                      {checked && <View style={styles.radioDot} />}
                    </View>
                    <Text style={styles.label}>{label}</Text>
                  </Pressable>
                );
              })}
              {genderError && <Text accessibilityRole="alert" style={styles.error}>{genderError}</Text>}
            </View>
            <View style={styles.divider} />
            <SettingsRow
              label="Activity"
              value={activities.find((option) => option.id === (profile?.activity ?? 'light'))?.label}
              expanded={editor === 'activity'}
              disabled={!profile || saving}
              onPress={() => toggleEditor('activity')}
            />
            {editor === 'activity' && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Activity level" style={styles.editor}>
                {activities.map(({ id, label, detail }) => {
                  const checked = (profile?.activity ?? 'light') === id;
                  return (
                    <Pressable key={id} accessibilityRole="radio" aria-checked={checked} disabled={saving}
                      onPress={() => void save(() => updateProfile({ activity: id }), "Couldn't save your activity level. Try again.")}
                      style={[styles.option, checked && styles.selected]}>
                      <Text style={styles.label}>{label}</Text>
                      <Text style={styles.hint}>{detail}</Text>
                    </Pressable>
                  );
                })}
                {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              </View>
            )}
            <View style={styles.divider} />
            <SettingsRow
              label="Health"
              value={conditions.find((option) => option.id === (profile?.condition ?? 'none'))?.label}
              expanded={editor === 'condition'}
              disabled={!profile || saving}
              onPress={() => toggleEditor('condition')}
            />
            {editor === 'condition' && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Health" style={styles.editor}>
                {conditions.map(({ id, label, detail }) => {
                  const checked = (profile?.condition ?? 'none') === id;
                  return (
                    <Pressable key={id} accessibilityRole="radio" aria-checked={checked} disabled={saving}
                      onPress={() => void save(() => updateProfile({ condition: id }), "Couldn't save this. Try again.")}
                      style={[styles.option, checked && styles.selected]}>
                      <Text style={styles.label}>{label}</Text>
                      {detail ? <Text style={styles.hint}>{detail}</Text> : null}
                    </Pressable>
                  );
                })}
                {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              </View>
            )}
            <View style={styles.divider} />
            <SettingsRow label="Companion" value={companionForProfile(profile) === 'male' ? 'Boy' : 'Girl'} expanded={editor === 'companion'} disabled={!profile || saving} onPress={() => toggleEditor('companion')} />
            {editor === 'companion' && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Companion" style={styles.editor}>
                {([{ id: 'female', label: 'Girl' }, { id: 'male', label: 'Boy' }] as const).map(({ id, label }) => {
                  const checked = companionForProfile(profile) === id;
                  return (
                    <Pressable key={id} accessibilityRole="radio" aria-checked={checked} disabled={saving}
                      onPress={() => void save(() => updateProfile({ companion: id }), "Couldn't save the companion. Try again.")}
                      style={[styles.option, checked && styles.selected]}>
                      <Text style={styles.label}>{label}</Text>
                    </Pressable>
                  );
                })}
                {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
              </View>
            )}
            <View style={styles.divider} />
            <SettingsRow
              label="Drink sizes"
              value={vesselSizes ? `${VESSELS.map((vessel) => waterAmountInput(vesselSizes[vessel], unit)).join(' · ')} ${unit}` : undefined}
              disabled={!vesselSizes}
              onPress={() => setEditingSizes(true)}
            />
          </View>
          <View style={[styles.card, styles.reminders]}>
            <SettingsRow
              label="Reminders & sound"
              icon={<Image accessible={false} source={require('../../assets/activity/reminders.png')} style={styles.bell} />}
              onPress={() => router.navigate('/reminders')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <AppTabs selected="settings" />
      {editingSizes && vesselSizes && (
        <DrinkSizesSheet sizes={vesselSizes} unit={unit} onSave={updateVesselSizes} onClose={() => setEditingSizes(false)} />
      )}
    </SafeAreaView>
  );
}

function SettingsTextEditor({ label, submitLabel, unit, inputMode, value, saving, error, optional, onChange, onSubmit }: {
  label: string;
  submitLabel: string;
  unit?: string;
  inputMode: 'text' | 'numeric' | 'decimal';
  value: string;
  saving: boolean;
  error?: string;
  optional?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <View style={styles.editor}>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={`${label}${unit ? ` in ${unit}` : ''}${optional ? ', optional' : ''}`}
          autoFocus
          selectTextOnFocus
          autoCapitalize={inputMode === 'text' ? 'words' : 'none'}
          inputMode={inputMode}
          editable={!saving}
          value={value}
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
          returnKeyType="done"
          style={styles.input}
        />
        {unit && <Text style={styles.unit}>{unit}</Text>}
      </View>
      {optional && <Text style={styles.hint}>Leave blank to clear.</Text>}
      <Pressable accessibilityRole="button" disabled={saving} onPress={onSubmit} style={styles.save}>
        <Text style={styles.saveText}>{saving ? 'Saving…' : submitLabel}</Text>
      </Pressable>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
}

function SettingsRow({ label, value, expanded, disabled, icon, onPress }: {
  label: string;
  value?: string;
  expanded?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityState={{ expanded, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {icon}
      <Text style={[styles.label, styles.rowLabel]}>{label}</Text>
      {value && <Text numberOfLines={1} style={[styles.label, styles.rowValue]}>{value}</Text>}
      <View style={[styles.chevron, expanded && styles.expandedChevron]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: sand },
  body: { flex: 1 },
  shoreline: { position: 'absolute', top: 0, width: '100%', height: 150, opacity: 0.8 },
  content: { alignSelf: 'center', width: '100%', maxWidth: 600, paddingHorizontal: 20, paddingBottom: 28 },
  title: { color: ink, fontFamily: serif, fontSize: 46, marginTop: 24, marginBottom: 34 },
  heading: { color: ink, fontFamily: serif, fontSize: 26, marginBottom: 14, marginHorizontal: 8 },
  profileHeading: { marginTop: 22 },
  card: { borderWidth: 1, borderColor: rule, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.24)', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16, paddingVertical: 12 },
  rowLabel: { flex: 1 },
  rowValue: { flexShrink: 1, maxWidth: '62%' },
  label: { color: ink, fontSize: 17 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 10, backgroundColor: rule },
  chevron: { width: 9, height: 9, borderTopWidth: 1.7, borderRightWidth: 1.7, borderColor: muted, transform: [{ rotate: '45deg' }] },
  expandedChevron: { transform: [{ rotate: '135deg' }] },
  pressed: { backgroundColor: '#EFE2F1' },
  editor: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: rule, backgroundColor: '#FFF9F5' },
  input: { flex: 1, minHeight: 46, paddingHorizontal: 12, color: ink, fontSize: 17 },
  unit: { paddingRight: 12, color: muted, fontSize: 15 },
  hint: { color: muted, fontSize: 14 },
  personal: { marginHorizontal: 16, marginBottom: 4, padding: 14, gap: 4, borderRadius: 12, backgroundColor: '#F1E6F3' },
  personalTitle: { color: ink, fontSize: 16, fontWeight: '700', marginBottom: 2 },
  doctor: { color: '#8E3546', fontSize: 14, marginTop: 4 },
  save: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#57305B' },
  saveText: { color: '#FFF8FC', fontSize: 16, fontWeight: '700' },
  option: { minHeight: 44, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: rule, paddingHorizontal: 12, paddingVertical: 8 },
  selected: { backgroundColor: '#EBDCEF', borderColor: '#9F79A8' },
  genderGroup: { padding: 16, gap: 8 },
  genderOption: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', gap: 10, paddingVertical: 8 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: muted, justifyContent: 'center', alignItems: 'center' },
  radioSelected: { borderColor: ink },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: ink },
  error: { color: '#8E3546', fontSize: 14 },
  retry: { minHeight: 44, justifyContent: 'center' },
  reminders: { marginTop: 22 },
  bell: { width: 23, height: 23, tintColor: ink },
});
