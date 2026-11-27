import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { activityContent, activityInk, activityMuted, activityRule, activitySand, activitySerif } from '../activity-header';
import { AppTabs } from '../app-tabs';
import { ReminderEditor } from '../reminder-editor';
import { useReminderSettings } from '../reminder-provider';
import { formatReminderTime, formatRepeatDays, nextEligibleReminder, type Reminder } from '../reminder-schedule';
import { ReminderSoundSettings } from '../reminder-sound-settings';
import { ReminderTimerEditor, type TimerField } from '../reminder-timer-editor';

const plum = '#56245A';
const switchTrack = { false: '#C9BAC8', true: plum };
const modes = [{ id: 'scheduled', label: 'Scheduled times' }, { id: 'timer', label: 'Timer' }] as const;

export default function RemindersRoute() {
  const { schedule, now, saving, error, save, retryLoad, pausedToday, delivery } = useReminderSettings();
  const [editing, setEditing] = useState<Reminder | 'new'>();
  const [editingTimer, setEditingTimer] = useState<TimerField>();
  const mode = schedule?.mode ?? 'scheduled';
  const timer = schedule?.timer;
  const reminders = schedule?.reminders.slice().sort((a, b) => a.minutes - b.minutes);
  const next = schedule && nextEligibleReminder(schedule, now, pausedToday);
  let summary = 'Loading reminder times…';
  if (!schedule && error) summary = 'Reminder times unavailable';
  if (schedule) summary = schedule.enabled ? 'No upcoming reminders' : 'Reminders are off';
  if (next) {
    const time = formatReminderTime(next.getHours() * 60 + next.getMinutes());
    const day = next.toDateString() === now.toDateString() ? '' : `${next.toLocaleDateString('en', { weekday: 'short' })}, `;
    summary = `Next reminder · ${day}${time}`;
  }
  if (schedule?.enabled && pausedToday) summary = 'Goal reached · Paused for today';
  if (schedule?.enabled && delivery.supported && delivery.permission && delivery.permission !== 'ready' && !pausedToday) {
    summary = 'Device notifications are off';
  }

  async function toggleReminders(enabled: boolean) {
    const saved = await save((current) => ({ ...current, enabled }));
    if (saved && enabled) await delivery.enableDeviceNotifications();
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Image
        accessible={false}
        pointerEvents="none"
        source={require('../../assets/activity/shoreline.png')}
        resizeMode="stretch"
        style={styles.shoreline}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>Reminders</Text>
        <View style={styles.overview}>
          <View style={styles.row}>
            <Text style={styles.heading}>Reminders</Text>
            <Switch
              accessibilityLabel="Enable all reminders"
              disabled={!schedule || saving}
              value={schedule?.enabled ?? false}
              trackColor={switchTrack}
              thumbColor="#FFF"
              onValueChange={(enabled) => void toggleReminders(enabled)}
            />
          </View>
          <Text accessibilityLiveRegion="polite" style={styles.summary}>{summary}</Text>
          {schedule?.enabled && delivery.permission === 'requestable' && (
            <Pressable accessibilityRole="button" style={styles.deliveryAction} onPress={() => void delivery.enableDeviceNotifications()}>
              <Text style={styles.deliveryLabel}>Allow notifications</Text>
            </Pressable>
          )}
          {schedule?.enabled && delivery.permission === 'blocked' && (
            <Pressable accessibilityRole="button" style={styles.deliveryAction} onPress={() => void delivery.openNotificationSettings()}>
              <Text style={styles.deliveryLabel}>Notification settings</Text>
            </Pressable>
          )}
          {delivery.error && (
            <>
              <Text accessibilityRole="alert" style={styles.error}>{delivery.error}</Text>
              <Pressable accessibilityRole="button" style={styles.deliveryAction} onPress={delivery.retry}>
                <Text style={styles.deliveryLabel}>Retry device sync</Text>
              </Pressable>
            </>
          )}
        </View>

        <View accessibilityRole="tablist" style={styles.segments}>
          {modes.map((option) => {
            const active = mode === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="tab"
                aria-selected={active}
                disabled={!schedule || saving || active}
                onPress={() => void save((current) => ({ ...current, mode: option.id }))}
                style={[styles.segment, active && styles.activeSegment]}
              >
                <Text style={[styles.segmentText, active && styles.activeSegmentText]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text accessibilityRole="header" style={[styles.heading, styles.scheduleHeading]}>{mode === 'timer' ? 'Timer' : 'Scheduled times'}</Text>
        {mode === 'timer' && timer && (
          <>
            <TimerRow label="Repeat every" value={`${timer.intervalMinutes} min`} disabled={saving} onPress={() => setEditingTimer('interval')} />
            <TimerRow
              label="Active hours"
              value={`${formatReminderTime(timer.startMinutes)} – ${formatReminderTime(timer.endMinutes)}`}
              disabled={saving}
              onPress={() => setEditingTimer('hours')}
            />
          </>
        )}
        {mode === 'scheduled' && reminders?.length === 0 && <Text style={styles.empty}>No reminder times yet.</Text>}
        {mode === 'scheduled' && reminders?.map((reminder) => {
          const time = formatReminderTime(reminder.minutes);
          const repeat = formatRepeatDays(reminder.days);
          return (
            <View key={reminder.id} style={[styles.row, styles.reminder]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${time}, ${repeat}`}
                disabled={saving}
                onPress={() => setEditing(reminder)}
                style={({ pressed }) => [styles.reminderDetails, pressed && styles.pressed]}
              >
                <Text style={styles.time}>{time}</Text>
                <Text style={styles.repeat}>{repeat}</Text>
              </Pressable>
              <Switch
                accessibilityLabel={`Enable ${time}, ${repeat}`}
                disabled={saving}
                value={reminder.enabled}
                trackColor={switchTrack}
                thumbColor="#FFF"
                onValueChange={(enabled) => void save((current) => ({
                  ...current,
                  reminders: current.reminders.map((item) => item.id === reminder.id ? { ...item, enabled } : item),
                }))}
              />
            </View>
          );
        })}
        {error && !editing && !editingTimer && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {schedule && mode === 'scheduled' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a time"
            disabled={saving}
            onPress={() => setEditing('new')}
            style={({ pressed }) => [styles.add, (pressed || saving) && styles.pressed]}
          >
            <Text style={styles.addText}>+ Add a time</Text>
          </Pressable>
        )}
        {schedule && (
          <ReminderSoundSettings
            sound={schedule.sound}
            saving={saving}
            storageError={error}
            onChange={(sound) => save((current) => ({ ...current, sound }))}
          />
        )}
        {!schedule && error && (
          <Pressable accessibilityRole="button" onPress={retryLoad} style={styles.add}>
            <Text style={styles.addText}>Try again</Text>
          </Pressable>
        )}
      </ScrollView>
      <AppTabs selected="reminders" />
      {schedule && editing && (
        <ReminderEditor
          reminder={editing === 'new' ? undefined : editing}
          saving={saving}
          onClose={() => setEditing(undefined)}
          onSave={async (minutes, days) => {
            const saved = await save((current) => ({
              ...current,
              reminders: editing === 'new'
                ? [...current.reminders, { id: `reminder-${Date.now()}-${Math.random().toString(36).slice(2)}`, minutes, days, enabled: true }]
                : current.reminders.map((item) => item.id === editing.id ? { ...item, minutes, days } : item),
            }));
            if (saved) setEditing(undefined);
          }}
          onDelete={async () => {
            if (editing === 'new') return;
            const saved = await save((current) => ({
              ...current, reminders: current.reminders.filter((item) => item.id !== editing.id),
            }));
            if (saved) setEditing(undefined);
          }}
          storageError={error}
        />
      )}
      {timer && editingTimer && (
        <ReminderTimerEditor
          field={editingTimer}
          timer={timer}
          saving={saving}
          storageError={error}
          onClose={() => setEditingTimer(undefined)}
          onSave={async (updated) => {
            const unchanged = updated.intervalMinutes === timer.intervalMinutes
              && updated.startMinutes === timer.startMinutes && updated.endMinutes === timer.endMinutes;
            if (unchanged || await save((current) => ({ ...current, timer: updated }))) setEditingTimer(undefined);
          }}
        />
      )}
    </SafeAreaView>
  );
}

function TimerRow({ label, value, disabled, onPress }: { label: string; value: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.reminder, styles.timerRow, pressed && styles.pressed]}
    >
      <Text style={styles.timerLabel}>{label}</Text>
      <Text style={styles.timerValue}>{value}</Text>
      <Text accessible={false} style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: activitySand },
  shoreline: { position: 'absolute', top: 0, width: '100%', height: 114 },
  content: { ...activityContent, paddingTop: 18 },
  title: { color: activityInk, fontFamily: activitySerif, fontSize: 43, marginBottom: 25 },
  overview: { paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: activityRule, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heading: { color: activityInk, fontSize: 20, fontWeight: '700', flexShrink: 1 },
  summary: { alignSelf: 'flex-start', backgroundColor: '#EDDEEF', color: activityInk, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, fontSize: 15 },
  deliveryAction: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 4 },
  deliveryLabel: { color: plum, fontSize: 15, fontWeight: '700' },
  segments: { flexDirection: 'row', borderRadius: 11, backgroundColor: '#EDE1ED', marginTop: 18, marginBottom: 17 },
  activeSegment: { backgroundColor: plum },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 11, padding: 6 },
  activeSegmentText: { color: '#FFF', fontSize: 16, textAlign: 'center', fontWeight: '600' },
  segmentText: { color: activityMuted, fontSize: 16, textAlign: 'center' },
  scheduleHeading: { paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: activityRule },
  reminder: { borderBottomWidth: 1, borderBottomColor: activityRule },
  reminderDetails: { flex: 1, paddingVertical: 9, minHeight: 57, justifyContent: 'center' },
  time: { color: activityInk, fontSize: 21, fontWeight: '700' },
  repeat: { color: activityMuted, fontSize: 15 },
  timerRow: { minHeight: 50, paddingVertical: 8, gap: 8 },
  timerLabel: { color: activityInk, fontSize: 17, fontWeight: '600', flex: 1 },
  timerValue: { color: activityMuted, fontSize: 16, textAlign: 'right', flexShrink: 1 },
  chevron: { color: plum, fontSize: 25 },
  empty: { color: activityMuted, fontSize: 16, paddingVertical: 14 },
  add: { marginTop: 19, borderRadius: 12, backgroundColor: plum, minHeight: 49, padding: 9, alignItems: 'center', justifyContent: 'center' },
  addText: { color: '#FFF', fontSize: 18, textAlign: 'center', fontWeight: '700' },
  pressed: { opacity: 0.78 },
  error: { color: '#8E3546', fontSize: 14, marginTop: 8 },
});
