import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { activitySerif as serif } from '../activity-header';
import { CompanionFigure } from '../hydration-artwork';
import { formatWaterAmount } from '../hydration-preferences';
import { useHydrationData } from '../hydration-provider';
import type { Companion } from '../hydration-scene';
import { activities, conditions, personalTarget, type Activity, type Condition } from '../hydration-target';
import { companionForProfile, parseProfileValue, type Gender } from '../profile';
import { clockDraft, ReminderClockInput, type ClockDraft } from '../reminder-clock-input';
import { useReminderSettings } from '../reminder-provider';
import {
  formatFrequency,
  formatReminderTime,
  parseReminderTime,
  reminderFrequencies,
  repeatingTimes,
  setRepeatingReminders,
  type TimerSettings,
} from '../reminder-schedule';

const beach = require('../../assets/hydration/layers/beach.jpg');
const nativeDriver = Platform.OS !== 'web';

const steps = ['welcome', 'name', 'gender', 'character', 'body', 'activity', 'health', 'goal', 'reminders', 'done'] as const;
type Step = (typeof steps)[number];
const questionCount = steps.length - 2;

const ink = '#3E1C4C';
const muted = '#6E5277';
const plum = '#5B2A68';
const card = 'rgba(255, 250, 247, 0.94)';

const genders: { id: Gender; label: string }[] = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'prefer-not-to-say', label: 'Prefer not to say' },
];
const characters: { id: Companion; label: string; tagline: string }[] = [
  { id: 'female', label: 'Girl', tagline: 'Sunny & chill' },
  { id: 'male', label: 'Boy', tagline: 'Wave rider' },
];
const bodyFields = [
  { id: 'age', label: 'Age', unit: 'yrs', inputMode: 'numeric' },
  { id: 'heightCm', label: 'Height', unit: 'cm', inputMode: 'decimal' },
  { id: 'weightKg', label: 'Weight', unit: 'kg', inputMode: 'decimal' },
] as const;
type BodyField = (typeof bodyFields)[number]['id'];

const GOAL_STEP_ML = 100;
const GOAL_MIN_ML = 500;
const GOAL_MAX_ML = 4500;

export default function SetupRoute() {
  const { preferences, goalMl, unit, completeSetup } = useHydrationData();
  const { schedule, save: saveSchedule, delivery } = useReminderSettings();
  const profile = preferences?.profile;
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState(profile?.name ?? '');
  const [gender, setGender] = useState<Gender | undefined>(profile?.gender);
  const [companion, setCompanion] = useState<Companion>(() => companionForProfile(profile));
  const [body, setBody] = useState<Record<BodyField, string>>({
    age: String(profile?.age ?? ''),
    heightCm: String(profile?.heightCm ?? ''),
    weightKg: String(profile?.weightKg ?? ''),
  });
  const [activity, setActivity] = useState<Activity>(profile?.activity ?? 'light');
  const [condition, setCondition] = useState<Condition>(profile?.condition ?? 'none');
  const [goal, setGoal] = useState(goalMl);
  const [goalTouched, setGoalTouched] = useState(false);
  const [timer, setTimer] = useState<TimerSettings>(() => schedule?.timer ?? { startMinutes: 8 * 60, endMinutes: 22 * 60, intervalMinutes: 60 });
  const [start, setStart] = useState<ClockDraft>(() => clockDraft(timer.startMinutes));
  const [end, setEnd] = useState<ClockDraft>(() => clockDraft(timer.endMinutes));
  const [reminderSummary, setReminderSummary] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  const index = steps.indexOf(step);
  const weight = parseProfileValue('weightKg', body.weightKg) ?? undefined;
  const age = parseProfileValue('age', body.age) ?? undefined;
  const heightCm = parseProfileValue('heightCm', body.heightCm) ?? undefined;
  const target = personalTarget({ age, heightCm, weightKg: weight, gender, activity, condition });
  const displayName = name.trim();
  // Pregnancy and breastfeeding only make sense for adults who aren't men.
  const conditionOptions = conditions.filter((option) =>
    (option.id !== 'pregnant' && option.id !== 'breastfeeding') || (gender !== 'male' && (age === undefined || age >= 14)));

  function go(direction: 1 | -1) {
    Keyboard.dismiss();
    setError(undefined);
    const next = steps[index + direction];
    // Show the personalized goal on the goal step, unless the user already picked their own number.
    if (next === 'goal' && !goalTouched) setGoal(target.goalMl);
    if (next) setStep(next);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pending.current) return true;
      if (step === 'welcome') return false;
      go(-1);
      return true;
    });
    return () => subscription.remove();
  });

  function chooseGender(id: Gender) {
    setGender(id);
    if (id !== 'prefer-not-to-say') setCompanion(id);
  }

  function continueFromBody() {
    for (const field of bodyFields) {
      if (parseProfileValue(field.id, body[field.id]) === null) {
        setError(field.id === 'age' ? 'Enter your age in whole years, or leave it blank.' : `Enter a positive number for ${field.label.toLowerCase()}, or leave it blank.`);
        return;
      }
    }
    go(1);
  }

  function readWindow(): TimerSettings | undefined {
    const startMinutes = parseReminderTime(start.hour, start.minute, start.period);
    const endMinutes = parseReminderTime(end.hour, end.minute, end.period);
    if (startMinutes === undefined || endMinutes === undefined) {
      setError('Enter valid start and end times.');
      return undefined;
    }
    if (startMinutes === endMinutes) {
      setError('Choose different start and end times.');
      return undefined;
    }
    return { ...timer, startMinutes, endMinutes };
  }

  async function enableReminders() {
    if (pending.current) return;
    const window = readWindow();
    if (!window) return;
    pending.current = true;
    setSaving(true);
    try {
      if (delivery.supported && await delivery.enableDeviceNotifications() !== 'ready') {
        setNotice('Notifications are off. You can turn them on later in Reminders.');
      } else if (await saveSchedule((current) => setRepeatingReminders(current, window))) {
        setTimer(window);
        setNotice(undefined);
        setReminderSummary(`${formatFrequency(window.intervalMinutes)}, ${formatReminderTime(window.startMinutes)} – ${formatReminderTime(window.endMinutes)}`);
      } else {
        setNotice('Couldn’t save your reminders. You can set them later in Reminders.');
      }
      go(1);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  async function finish() {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError(undefined);
    try {
      await completeSetup({
        name: displayName || undefined,
        gender,
        companion,
        age,
        heightCm,
        weightKg: weight,
        activity,
        condition: conditionOptions.some((option) => option.id === condition) ? condition : 'none',
      }, goal, goal === target.goalMl && !target.needsDoctor ? 'personal' : 'custom');
    } catch {
      setError('Couldn’t save your setup. Try again.');
      pending.current = false;
      setSaving(false);
    }
  }

  const previewTimes = (() => {
    const startMinutes = parseReminderTime(start.hour, start.minute, start.period);
    const endMinutes = parseReminderTime(end.hour, end.minute, end.period);
    if (startMinutes === undefined || endMinutes === undefined || startMinutes === endMinutes) return undefined;
    return repeatingTimes({ ...timer, startMinutes, endMinutes });
  })();

  if (step === 'welcome') return <Welcome onStart={() => go(1)} />;

  return (
    <View style={styles.screen}>
      <Image accessible={false} source={beach} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <View style={styles.wash} />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {step !== 'done' && (
            <View style={styles.topBar}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={saving} hitSlop={8} onPress={() => go(-1)} style={styles.backButton}>
                <Text accessible={false} style={styles.backIcon}>‹</Text>
              </Pressable>
              <View accessible accessibilityLabel={`Step ${index} of ${questionCount}`} style={styles.dots}>
                {Array.from({ length: questionCount }, (_, dot) => (
                  <View key={dot} style={[styles.dot, dot < index && styles.dotDone, dot === index - 1 && styles.dotCurrent]} />
                ))}
              </View>
              <View style={styles.backButton} />
            </View>
          )}
          <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <SlideIn>
              {step === 'name' && (
                <Question emoji="👋" title="Hey there! What should we call you?" hint="Your beach buddy will cheer you on by name.">
                  <TextInput
                    accessibilityLabel="Your name"
                    autoCapitalize="words"
                    autoComplete="given-name"
                    autoFocus
                    placeholder="Your name"
                    placeholderTextColor="#A48FAC"
                    value={name}
                    onChangeText={setName}
                    onSubmitEditing={() => go(1)}
                    returnKeyType="next"
                    style={styles.bigInput}
                  />
                </Question>
              )}
              {step === 'gender' && (
                <Question emoji="✨" title={displayName ? `Nice to meet you, ${displayName}!` : 'Nice to meet you!'} hint="How do you identify?">
                  <View accessibilityRole="radiogroup" accessibilityLabel="Gender" style={styles.options}>
                    {genders.map((option) => (
                      <Choice key={option.id} label={option.label} selected={gender === option.id} onPress={() => chooseGender(option.id)} />
                    ))}
                  </View>
                </Question>
              )}
              {step === 'character' && (
                <Question emoji="🏖️" title="Choose your character" hint="They’ll hang out on the beach and react as you drink.">
                  <View accessibilityRole="radiogroup" accessibilityLabel="Character" style={styles.characters}>
                    {characters.map((option) => (
                      <CharacterCard
                        key={option.id}
                        companion={option.id}
                        label={option.label}
                        tagline={option.tagline}
                        selected={companion === option.id}
                        onPress={() => setCompanion(option.id)}
                      />
                    ))}
                  </View>
                </Question>
              )}
              {step === 'body' && (
                <Question emoji="📏" title="A little about you" hint="Optional, but it makes your daily goal fit you. Leave blank what you’d rather not share.">
                  <View style={styles.bodyRow}>
                    {bodyFields.map((field) => (
                      <View key={field.id} style={styles.bodyField}>
                        <Text style={styles.bodyLabel}>{field.label}</Text>
                        <View style={styles.bodyInputRow}>
                          <TextInput
                            accessibilityLabel={`${field.label} in ${field.unit}`}
                            inputMode={field.inputMode}
                            placeholder="–"
                            placeholderTextColor="#A48FAC"
                            value={body[field.id]}
                            onChangeText={(value) => { setBody((current) => ({ ...current, [field.id]: value })); setError(undefined); }}
                            style={styles.bodyInput}
                          />
                          <Text style={styles.bodyUnit}>{field.unit}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </Question>
              )}
              {step === 'activity' && (
                <Question emoji="🏃" title="How active are you?" hint="Moving and sweating more means you need more water.">
                  <View accessibilityRole="radiogroup" accessibilityLabel="Activity level" style={styles.options}>
                    {activities.map((option) => (
                      <Choice key={option.id} label={option.label} detail={option.detail} selected={activity === option.id} onPress={() => setActivity(option.id)} />
                    ))}
                  </View>
                </Question>
              )}
              {step === 'health' && (
                <Question emoji="🩺" title="Anything we should know?" hint="This changes how much water is right for you.">
                  <View accessibilityRole="radiogroup" accessibilityLabel="Health" style={styles.options}>
                    {conditionOptions.map((option) => (
                      <Choice key={option.id} label={option.label} detail={option.detail || undefined} selected={condition === option.id} onPress={() => setCondition(option.id)} />
                    ))}
                  </View>
                </Question>
              )}
              {step === 'goal' && (
                <Question emoji="💧" title="Your daily water goal" hint={goal === target.goalMl ? 'Worked out from your profile. You can still adjust it.' : 'You can change it anytime in Settings.'}>
                  <View style={styles.goalRow}>
                    <RoundButton label="Lower goal" symbol="−" onPress={() => { setGoalTouched(true); setGoal((value) => Math.max(GOAL_MIN_ML, value - GOAL_STEP_ML)); }} />
                    <Text accessibilityLiveRegion="polite" style={styles.goalValue}>
                      {formatWaterAmount(goal, unit).replace(` ${unit}`, '')}
                      <Text style={styles.goalUnit}> {unit}</Text>
                    </Text>
                    <RoundButton label="Raise goal" symbol="+" onPress={() => { setGoalTouched(true); setGoal((value) => Math.min(GOAL_MAX_ML, value + GOAL_STEP_ML)); }} />
                  </View>
                  {target.needsDoctor && (
                    <View accessibilityRole="alert" style={styles.doctor}>
                      <Text style={styles.doctorTitle}>Check with your doctor</Text>
                      <Text style={styles.doctorBody}>Some health conditions need a fluid limit. If your doctor gave you a daily amount, set that number here.</Text>
                    </View>
                  )}
                  <View style={styles.breakdown}>
                    <Text style={styles.breakdownTitle}>How we worked it out</Text>
                    {target.parts.map((part) => (
                      <View key={part.label} style={styles.breakdownRow}>
                        <Text style={styles.breakdownLabel}>{part.label}</Text>
                        <Text style={styles.breakdownValue}>{target.parts[0] === part ? '' : part.ml < 0 ? '− ' : '+ '}{formatWaterAmount(Math.abs(Math.round(part.ml)), unit)}</Text>
                      </View>
                    ))}
                    <View style={[styles.breakdownRow, styles.breakdownTotal]}>
                      <Text style={styles.breakdownTotalLabel}>Your goal</Text>
                      <Text style={styles.breakdownTotalLabel}>{formatWaterAmount(target.goalMl, unit)}</Text>
                    </View>
                  </View>
                  {goal !== target.goalMl && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => { setGoalTouched(false); setGoal(target.goalMl); }}
                      style={styles.suggestion}
                    >
                      <Text style={styles.suggestionText}>Use my personalized goal: {formatWaterAmount(target.goalMl, unit)}</Text>
                    </Pressable>
                  )}
                </Question>
              )}
              {step === 'reminders' && (
                <Question emoji="⏰" title="When should we nudge you?" hint="We’ll remind you to sip regularly between these times.">
                  <View style={styles.windowRow}>
                    <View style={styles.windowField}>
                      <Text style={styles.bodyLabel}>From</Text>
                      <ReminderClockInput label="Start" value={start} disabled={saving} onChange={(value) => { setStart(value); setError(undefined); }} />
                    </View>
                    <View style={styles.windowField}>
                      <Text style={styles.bodyLabel}>To</Text>
                      <ReminderClockInput label="End" value={end} disabled={saving} onChange={(value) => { setEnd(value); setError(undefined); }} />
                    </View>
                  </View>
                  <Text style={styles.bodyLabel}>How often</Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel="How often" style={styles.frequencies}>
                    {reminderFrequencies.map((minutes) => (
                      <Choice
                        key={minutes}
                        compact
                        label={minutes < 60 ? `${minutes} min` : minutes === 60 ? '1 hour' : `${minutes / 60} hours`}
                        selected={timer.intervalMinutes === minutes}
                        onPress={() => setTimer((current) => ({ ...current, intervalMinutes: minutes }))}
                      />
                    ))}
                  </View>
                  {previewTimes && (
                    <Text style={styles.preview}>
                      {previewTimes.length} reminder{previewTimes.length === 1 ? '' : 's'} a day · first at {formatReminderTime(previewTimes[0])}, last at {formatReminderTime(previewTimes[previewTimes.length - 1])}
                    </Text>
                  )}
                </Question>
              )}
              {step === 'done' && (
                <View style={styles.done}>
                  <Bobbing><CompanionFigure companion={companion} pose="waist" height={250} /></Bobbing>
                  <Text accessibilityRole="header" style={styles.doneTitle}>{displayName ? `You’re all set, ${displayName}!` : 'You’re all set!'}</Text>
                  <View style={styles.summary}>
                    <Text style={styles.summaryLine}>💧 Goal: {formatWaterAmount(goal, unit)} a day</Text>
                    <Text style={styles.summaryLine}>⏰ {reminderSummary ?? 'Reminders off for now'}</Text>
                  </View>
                  {notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
                </View>
              )}
              {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            </SlideIn>
          </ScrollView>
          <View style={styles.footer}>
            {step === 'reminders' ? (
              <>
                <PrimaryButton label={saving ? 'Saving…' : 'Turn on reminders'} disabled={saving} onPress={() => void enableReminders()} />
                <TextButton label="Not now" disabled={saving} onPress={() => { setReminderSummary(undefined); setNotice(undefined); go(1); }} />
              </>
            ) : step === 'done' ? (
              <PrimaryButton label={saving ? 'Saving…' : 'Start tracking'} disabled={saving} onPress={() => void finish()} />
            ) : (
              <>
                <PrimaryButton label="Continue" disabled={saving} onPress={step === 'body' ? continueFromBody : () => go(1)} />
                {(step === 'name' || step === 'gender' || step === 'body' || step === 'health') && (
                  <TextButton label="Skip" disabled={saving} onPress={() => { if (step === 'body') setBody({ age: '', heightCm: '', weightKg: '' }); if (step === 'health') setCondition('none'); go(1); }} />
                )}
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <View style={styles.screen}>
      <Image accessible={false} source={beach} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safe}>
        <SlideIn distance={30}>
          <View style={styles.welcomeTop}>
            <Text accessibilityRole="header" style={styles.logo}>Lilac</Text>
            <Text style={styles.tagline}>Your beach buddy for staying hydrated</Text>
          </View>
        </SlideIn>
        <View style={styles.welcomeCast}>
          <Bobbing delay={0}><CompanionFigure companion="female" pose="waist" height={230} /></Bobbing>
          <Bobbing delay={700}><CompanionFigure companion="male" pose="waist" height={230} /></Bobbing>
        </View>
        <SlideIn distance={40} delay={150}>
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeHeadline}>Sip, splash, and watch the tide rise.</Text>
            <Text style={styles.welcomeBody}>Every drink brings the ocean closer. Hit your goal and your buddy floats away happy.</Text>
            <PrimaryButton label="Let’s dive in" onPress={onStart} />
          </View>
        </SlideIn>
      </SafeAreaView>
    </View>
  );
}

function Question({ emoji, title, hint, children }: { emoji: string; title: string; hint: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text accessible={false} style={styles.emoji}>{emoji}</Text>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{hint}</Text>
      <View style={styles.answer}>{children}</View>
    </View>
  );
}

function Choice({ label, detail, selected, compact = false, onPress }: { label: string; detail?: string; selected: boolean; compact?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, compact && styles.choiceCompact, selected && styles.choiceSelected, pressed && styles.pressed]}
    >
      {!compact && <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <View style={styles.radioDot} />}</View>}
      <View style={styles.choiceCopy}>
        <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
        {detail && <Text style={styles.choiceDetail}>{detail}</Text>}
      </View>
    </Pressable>
  );
}

function CharacterCard({ companion, label, tagline, selected, onPress }: {
  companion: Companion;
  label: string;
  tagline: string;
  selected: boolean;
  onPress: () => void;
}) {
  const [lift] = useState(() => new Animated.Value(selected ? 1 : 0));
  useEffect(() => {
    const spring = Animated.spring(lift, { toValue: selected ? 1 : 0, stiffness: 260, damping: 15, useNativeDriver: nativeDriver });
    spring.start();
    return () => spring.stop();
  }, [lift, selected]);

  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={`${label}, ${tagline}`} aria-checked={selected} onPress={onPress} style={styles.characterSlot}>
      <Animated.View style={[styles.characterCard, selected && styles.characterSelected, {
        opacity: lift.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }),
        transform: [
          { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.03] }) },
          { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) },
        ],
      }]}>
        <View style={styles.characterSky} />
        <View style={styles.characterSea} />
        <View style={styles.characterSand} />
        <View style={styles.characterFigure}><CompanionFigure companion={companion} pose="waist" height={160} /></View>
        <View style={styles.characterCaption}>
          <Text style={styles.characterName}>{label}</Text>
          <Text style={styles.characterTagline}>{tagline}</Text>
        </View>
        {selected && <View style={styles.check}><Text accessible={false} style={styles.checkText}>✓</Text></View>}
      </Animated.View>
    </Pressable>
  );
}

function RoundButton({ label, symbol, onPress }: { label: string; symbol: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} style={({ pressed }) => [styles.round, pressed && styles.pressed]}>
      <Text style={styles.roundText}>{symbol}</Text>
    </Pressable>
  );
}

function PrimaryButton({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.primary, (pressed || disabled) && styles.pressed]}>
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

function TextButton({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}>
      <Text style={styles.textButtonText}>{label}</Text>
    </Pressable>
  );
}

function useReduceMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduced(value); }, () => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

/** Content glides up and fades in when a step appears. */
function SlideIn({ children, distance = 22, delay = 0 }: { children: ReactNode; distance?: number; delay?: number }) {
  const [enter] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(enter, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver });
    animation.start();
    return () => animation.stop();
  }, [delay, enter]);
  return (
    <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

/** A gentle idle bob, like standing in the surf. */
function Bobbing({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const reduced = useReduceMotion();
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(phase, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
      Animated.timing(phase, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: nativeDriver }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [delay, phase, reduced]);
  return (
    <Animated.View style={{ transform: [{ translateY: phase.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#EBDDF7' },
  wash: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(240, 228, 250, 0.45)' },
  safe: { flex: 1 },
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 6 },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backIcon: { color: ink, fontSize: 36, lineHeight: 38, fontWeight: '300' },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(91, 42, 104, 0.22)' },
  dotDone: { backgroundColor: 'rgba(91, 42, 104, 0.55)' },
  dotCurrent: { width: 22, backgroundColor: plum },
  content: { flexGrow: 1, justifyContent: 'center', alignSelf: 'center', width: '100%', maxWidth: 480, padding: 20 },
  card: {
    padding: 22,
    borderRadius: 28,
    backgroundColor: card,
    borderWidth: 1,
    borderColor: 'rgba(91, 42, 104, 0.1)',
    shadowColor: '#3E1C4C',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  emoji: { fontSize: 30, marginBottom: 4 },
  title: { color: ink, fontFamily: serif, fontSize: 31, lineHeight: 37 },
  hint: { color: muted, fontSize: 16, lineHeight: 22, marginTop: 6 },
  answer: { marginTop: 16, gap: 12 },
  bigInput: {
    minHeight: 58,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#D9C4E6',
    backgroundColor: '#FFFFFF',
    color: ink,
    fontSize: 21,
    fontWeight: '600',
  },
  options: { gap: 10 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#E3D3EC',
    backgroundColor: '#FFFFFF',
  },
  choiceCompact: { flex: 1, justifyContent: 'center', paddingHorizontal: 8, minHeight: 50 },
  choiceSelected: { borderColor: plum, backgroundColor: '#F1E4F8' },
  choiceCopy: { flexShrink: 1, paddingVertical: 8 },
  choiceText: { color: ink, fontSize: 17, fontWeight: '600' },
  choiceDetail: { color: muted, fontSize: 14, marginTop: 2 },
  doctor: { padding: 14, borderRadius: 16, backgroundColor: '#FCE8EA', borderWidth: 1, borderColor: '#E7A3AC', gap: 4 },
  doctorTitle: { color: '#8E2337', fontSize: 16, fontWeight: '800' },
  doctorBody: { color: '#6B2433', fontSize: 14, lineHeight: 20 },
  breakdown: { padding: 14, borderRadius: 16, backgroundColor: '#F6EEFA', gap: 6 },
  breakdownTitle: { color: ink, fontSize: 14, fontWeight: '800', marginBottom: 2 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  breakdownLabel: { flexShrink: 1, color: muted, fontSize: 14 },
  breakdownValue: { color: ink, fontSize: 14, fontWeight: '700' },
  breakdownTotal: { marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E1D0EA' },
  breakdownTotalLabel: { color: ink, fontSize: 15, fontWeight: '800' },
  choiceTextSelected: { fontWeight: '800' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#B79CC4', alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: plum },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: plum },
  characters: { flexDirection: 'row', gap: 12 },
  characterSlot: { flex: 1 },
  characterCard: {
    height: 232,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'transparent',
    backgroundColor: '#E9DCF8',
  },
  characterSelected: { borderColor: plum },
  characterSky: { ...StyleSheet.absoluteFill, backgroundColor: '#E6D6FA' },
  characterSea: { position: 'absolute', left: 0, right: 0, top: '52%', height: 22, backgroundColor: '#B9A3EE' },
  characterSand: { position: 'absolute', left: 0, right: 0, top: '52%', marginTop: 22, bottom: 0, backgroundColor: '#F6DEC6' },
  characterFigure: { position: 'absolute', left: 0, right: 0, top: 6, alignItems: 'center' },
  characterCaption: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 8,
    paddingVertical: 7,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 250, 247, 0.92)',
  },
  characterName: { color: ink, fontSize: 18, fontWeight: '800' },
  characterTagline: { color: muted, fontSize: 13, fontWeight: '600' },
  check: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: plum,
  },
  checkText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  bodyRow: { flexDirection: 'row', gap: 10 },
  bodyField: { flex: 1, gap: 6 },
  bodyLabel: { color: ink, fontSize: 15, fontWeight: '700' },
  bodyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E3D3EC',
    backgroundColor: '#FFFFFF',
  },
  bodyInput: { flex: 1, minWidth: 0, paddingHorizontal: 10, color: ink, fontSize: 19, fontWeight: '700', textAlign: 'center' },
  bodyUnit: { paddingRight: 10, color: muted, fontSize: 13, fontWeight: '600' },
  goalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  goalValue: { flex: 1, textAlign: 'center', color: ink, fontSize: 30, fontWeight: '800' },
  goalUnit: { fontSize: 16, fontWeight: '700', color: muted },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEDFF7' },
  roundText: { color: ink, fontSize: 30, fontWeight: '500', lineHeight: 34 },
  suggestion: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: '#D9C4E6', backgroundColor: '#FFFFFF' },
  suggestionText: { color: plum, fontSize: 15, fontWeight: '700' },
  windowRow: { gap: 12 },
  windowField: { gap: 6 },
  frequencies: { flexDirection: 'row', gap: 8 },
  preview: { color: muted, fontSize: 15, lineHeight: 21 },
  done: { alignItems: 'center', gap: 14 },
  doneTitle: { color: ink, fontFamily: serif, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  summary: { alignSelf: 'stretch', padding: 16, borderRadius: 20, backgroundColor: card, gap: 8 },
  summaryLine: { color: ink, fontSize: 17, fontWeight: '600' },
  notice: { color: muted, fontSize: 15, textAlign: 'center' },
  error: { color: '#A8263B', fontSize: 15, fontWeight: '600', marginTop: 12, textAlign: 'center' },
  footer: { alignSelf: 'center', width: '100%', maxWidth: 480, paddingHorizontal: 20, paddingBottom: 14, gap: 4 },
  primary: {
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: plum,
    shadowColor: '#3E1C4C',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  primaryText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  textButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textButtonText: { color: plum, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.75 },
  welcomeTop: { alignItems: 'center', paddingTop: 34, paddingHorizontal: 24 },
  logo: { color: ink, fontFamily: serif, fontSize: 64, lineHeight: 72 },
  tagline: { color: plum, fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 4 },
  welcomeCast: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 6, paddingBottom: 8 },
  welcomeCard: {
    marginHorizontal: 18,
    marginBottom: 14,
    padding: 22,
    gap: 10,
    borderRadius: 28,
    backgroundColor: card,
    shadowColor: '#3E1C4C',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  welcomeHeadline: { color: ink, fontFamily: serif, fontSize: 27, lineHeight: 33 },
  welcomeBody: { color: muted, fontSize: 16, lineHeight: 22, marginBottom: 6 },
});
