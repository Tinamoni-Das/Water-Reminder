import { useEffect, useRef, useState } from 'react';
import { BackHandler, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { activityInk as ink, activityMuted as muted, activityRule as rule, activitySand as sand, activitySerif as serif } from '../activity-header';
import { CompanionPortrait } from '../companion-portrait';
import { parseWaterAmount, waterAmountError, waterAmountInput } from '../hydration-preferences';
import { useHydrationData } from '../hydration-provider';
import type { Companion } from '../hydration-scene';
import { companionForProfile, parseProfileValue } from '../profile';
import { ReminderEditor } from '../reminder-editor';
import { useReminderSettings } from '../reminder-provider';
import { formatReminderTime, formatRepeatDays, setSetupReminder, type Reminder } from '../reminder-schedule';

const detailSteps = [
  { id: 'name', title: 'Your name', label: 'Name', placeholder: 'Enter your name', inputMode: 'text' },
  { id: 'age', title: 'Your age', label: 'Age', unit: 'years', placeholder: 'Enter your age', inputMode: 'numeric' },
  { id: 'heightCm', title: 'Your height', label: 'Height', unit: 'cm', placeholder: 'Enter your height', inputMode: 'decimal' },
  { id: 'weightKg', title: 'Your weight', label: 'Weight', unit: 'kg', placeholder: 'Enter your weight', inputMode: 'decimal' },
] as const;
const welcomeStep = -1;
const stepCount = detailSteps.length + 4;
type Detail = (typeof detailSteps)[number]['id'];
const companions = [{ id: 'female', label: 'Girl' }, { id: 'male', label: 'Boy' }] as const;

export default function SetupRoute() {
  const { preferences, goalMl, unit, completeSetup } = useHydrationData();
  const { schedule, save: saveSchedule, error: scheduleError, delivery } = useReminderSettings();
  const profile = preferences?.profile;
  const [initial] = useState(() => ({
    details: { name: profile?.name ?? '', age: String(profile?.age ?? ''), heightCm: String(profile?.heightCm ?? ''), weightKg: String(profile?.weightKg ?? '') },
    goalMl,
    goalInput: waterAmountInput(goalMl, unit),
  }));
  const [details, setDetails] = useState(initial.details);
  const [goal, setGoal] = useState(initial.goalInput);
  const [companion, setCompanion] = useState<Companion>(() => companionForProfile(profile));
  const [step, setStep] = useState(welcomeStep);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [reminderEditorOpen, setReminderEditorOpen] = useState(false);
  const [savingReminder, setSavingReminder] = useState(false);
  const [savedReminder, setSavedReminder] = useState<Pick<Reminder, 'minutes' | 'days'>>();
  const [notificationNotice, setNotificationNotice] = useState<string>();
  const pending = useRef(false);

  const welcoming = step === welcomeStep;
  const detail = detailSteps[step];
  const reviewingGoal = step === detailSteps.length;
  const choosingCompanion = step === detailSteps.length + 1;
  const choosingReminder = step === detailSteps.length + 2;
  const finishing = step === stepCount - 1;
  const title = detail?.title ?? (welcoming ? 'Welcome to Lilac'
    : reviewingGoal ? 'Daily water goal'
    : choosingCompanion ? 'Choose your companion'
    : choosingReminder ? 'Water reminders'
    : 'You’re all set');
  const primaryLabel = saving ? 'Saving…'
    : welcoming ? 'Get started'
    : finishing ? 'Start tracking'
    : choosingReminder ? 'Set a reminder'
    : 'Continue';

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pending.current) return true;
      if (step === welcomeStep) return false;
      setError(undefined);
      setStep(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  function moveTo(nextStep: number) {
    Keyboard.dismiss();
    setError(undefined);
    setStep(nextStep);
  }

  function editDetail(field: Detail, value: string) {
    setDetails((current) => ({ ...current, [field]: value }));
    setError(undefined);
  }

  async function enableReminder(minutes: number, days: number[]) {
    if (pending.current) return;
    pending.current = true;
    setSavingReminder(true);
    Keyboard.dismiss();
    try {
      if (delivery.supported && await delivery.enableDeviceNotifications() !== 'ready') {
        setNotificationNotice('Notifications are off. You can enable them later in Reminders.');
      } else {
        const saved = await saveSchedule((current) => setSetupReminder(current, minutes, days));
        if (!saved) return;
        setSavedReminder({ minutes, days });
        setNotificationNotice(undefined);
      }
      setReminderEditorOpen(false);
      moveTo(step + 1);
    } finally {
      pending.current = false;
      setSavingReminder(false);
    }
  }

  async function continueSetup() {
    if (pending.current) return;
    if (detail && detail.id !== 'name' && parseProfileValue(detail.id, details[detail.id]) === null) {
      setError(detail.id === 'age' ? 'Enter age in whole years.' : 'Enter a positive number.');
      return;
    }

    const target = goal.trim() === initial.goalInput ? initial.goalMl : parseWaterAmount(goal, unit);
    if ((reviewingGoal || finishing) && target === undefined) {
      setError(waterAmountError(unit));
      return;
    }
    if (!finishing) {
      moveTo(step + 1);
      return;
    }
    if (target === undefined) return;

    pending.current = true;
    setSaving(true);
    setError(undefined);
    try {
      await completeSetup({
        name: details.name.trim() || undefined,
        age: parseProfileValue('age', details.age) ?? undefined,
        heightCm: parseProfileValue('heightCm', details.heightCm) ?? undefined,
        weightKg: parseProfileValue('weightKg', details.weightKg) ?? undefined,
        companion,
      }, target);
    } catch {
      setError("Couldn't save your setup. Try again.");
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {welcoming ? (
            <Image
              accessible={false}
              pointerEvents="none"
              source={require('../../assets/activity/shoreline.png')}
              resizeMode="cover"
              style={styles.shoreline}
            />
          ) : (
            <View>
              <Text style={styles.progressLabel}>Step {step + 1} of {stepCount}</Text>
              <View accessible={false} style={styles.progress}>
                {Array.from({ length: stepCount }, (_, index) => <View key={index} style={[styles.segment, index <= step && styles.filled]} />)}
              </View>
            </View>
          )}
          <View style={styles.question}>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{title}</Text>
            {welcoming && <Text style={styles.hint}>Track your water, set a daily goal, and choose when you’d like a reminder.</Text>}
            {detail && (
              <>
                <Text style={styles.hint}>Optional</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    accessibilityLabel={detail.label}
                    autoCapitalize={detail.id === 'name' ? 'words' : 'none'}
                    autoComplete={detail.id === 'name' ? 'given-name' : 'off'}
                    inputMode={detail.inputMode}
                    placeholder={detail.placeholder}
                    placeholderTextColor={muted}
                    value={details[detail.id]}
                    onChangeText={(value) => editDetail(detail.id, value)}
                    onSubmitEditing={continueSetup}
                    returnKeyType="next"
                    style={styles.input}
                  />
                  {'unit' in detail && <Text style={styles.unit}>{detail.unit}</Text>}
                </View>
              </>
            )}
            {reviewingGoal && (
              <>
                <Text style={styles.hint}>You can change this in Settings anytime.</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    accessibilityLabel="Daily water goal"
                    inputMode={unit === 'oz' ? 'decimal' : 'numeric'}
                    value={goal}
                    onChangeText={(value) => { setGoal(value); setError(undefined); }}
                    onSubmitEditing={continueSetup}
                    returnKeyType="next"
                    selectTextOnFocus
                    style={styles.input}
                  />
                  <Text style={styles.unit}>{unit}</Text>
                </View>
              </>
            )}
            {choosingCompanion && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Companion" style={styles.choices}>
                {companions.map(({ id, label }) => (
                  <Pressable
                    key={id}
                    accessibilityRole="radio"
                    accessibilityLabel={label}
                    aria-checked={companion === id}
                    onPress={() => setCompanion(id)}
                    style={({ pressed }) => [styles.choice, companion === id && styles.selected, pressed && styles.pressed]}
                  >
                    <CompanionPortrait companion={id} />
                    <View style={styles.choiceLabel}>
                      <View style={styles.radio}>{companion === id && <View style={styles.radioDot} />}</View>
                      <Text style={styles.label}>{label}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
            {choosingReminder && (savedReminder ? (
              <Text style={styles.hint}>{formatReminderTime(savedReminder.minutes)} · {formatRepeatDays(savedReminder.days)}</Text>
            ) : (
              <Text style={styles.hint}>{schedule?.enabled && schedule.mode === 'timer'
                ? 'Setting a time switches your reminders from Timer to Scheduled times.'
                : 'Pick a time and the days you’d like a reminder to drink water.'}</Text>
            ))}
            {finishing && <Text style={styles.hint}>You can edit your profile and daily goal in Settings.</Text>}
            {finishing && savedReminder && <Text style={styles.hint}>Reminder set for {formatReminderTime(savedReminder.minutes)} · {formatRepeatDays(savedReminder.days)}</Text>}
            {finishing && notificationNotice && <Text accessibilityRole="alert" style={styles.hint}>{notificationNotice}</Text>}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          </View>
          <View style={styles.actions}>
            {detail && (
              <Pressable accessibilityRole="button" onPress={() => { editDetail(detail.id, initial.details[detail.id]); moveTo(step + 1); }} style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
                <Text style={styles.label}>Skip</Text>
              </Pressable>
            )}
            {choosingReminder && (
              <Pressable accessibilityRole="button" onPress={() => { setNotificationNotice(undefined); moveTo(step + 1); }} style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
                <Text style={styles.label}>{savedReminder ? 'Continue' : 'Maybe later'}</Text>
              </Pressable>
            )}
            <View style={styles.buttons}>
              {!welcoming && (
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => moveTo(step - 1)} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
                  <Text style={styles.label}>Back</Text>
                </Pressable>
              )}
              <Pressable accessibilityRole="button" disabled={saving} onPress={choosingReminder ? () => setReminderEditorOpen(true) : continueSetup} style={({ pressed }) => [styles.primary, (pressed || saving) && styles.pressed]}>
                <Text style={styles.primaryLabel}>{primaryLabel}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {reminderEditorOpen && (
        <ReminderEditor
          initialTime={savedReminder}
          submitLabel="Enable reminder"
          saving={savingReminder}
          storageError={scheduleError}
          onClose={() => { if (!pending.current) setReminderEditorOpen(false); }}
          onSave={enableReminder}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: sand },
  body: { flex: 1 },
  shoreline: { width: '100%', height: 122, borderRadius: 18 },
  content: { flexGrow: 1, alignSelf: 'center', width: '100%', maxWidth: 480, padding: 24, gap: 24 },
  progressLabel: { color: muted, fontSize: 14, fontWeight: '600', marginBottom: 10 },
  progress: { flexDirection: 'row', gap: 5 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#DCCDDC' },
  filled: { backgroundColor: '#865995' },
  question: { gap: 12 },
  title: { color: ink, fontFamily: serif, fontSize: 38, marginBottom: 4 },
  hint: { color: muted, fontSize: 16, lineHeight: 23 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 15, borderWidth: 1, borderColor: rule, backgroundColor: '#FFF9F5', marginTop: 7 },
  input: { flex: 1, minHeight: 56, paddingHorizontal: 16, color: ink, fontSize: 18 },
  unit: { color: muted, paddingRight: 16, fontSize: 16 },
  choices: { flexDirection: 'row', gap: 12, marginTop: 8 },
  choice: { flex: 1, minWidth: 0, gap: 10, alignItems: 'center', padding: 12, borderWidth: 1, borderColor: rule, borderRadius: 18, backgroundColor: '#FFF9F5' },
  selected: { borderColor: '#865995', backgroundColor: '#EBDCEF' },
  choiceLabel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  radio: { width: 17, height: 17, borderRadius: 9, borderWidth: 1, borderColor: muted, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#57305B' },
  actions: { marginTop: 'auto', gap: 6 },
  buttons: { flexDirection: 'row', gap: 10 },
  skip: { minHeight: 44, alignSelf: 'center', paddingHorizontal: 22, justifyContent: 'center', borderRadius: 12 },
  back: { flex: 1, minHeight: 52, justifyContent: 'center', alignItems: 'center', padding: 12, borderWidth: 1, borderColor: rule, borderRadius: 14 },
  primary: { flex: 2, minHeight: 52, justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 14, backgroundColor: '#57305B' },
  label: { color: ink, fontSize: 16, fontWeight: '600' },
  primaryLabel: { color: '#FFF8FC', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.72 },
  error: { color: '#8E3546', fontSize: 15 },
});
