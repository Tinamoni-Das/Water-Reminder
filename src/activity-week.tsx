import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { activityContent, activityInk as ink, activityMuted as muted, activityRule as rule, activitySerif as serif } from './activity-header';
import { localDay, readWaterTotals } from './hydration-log';
import { amountInUnit, formatWaterAmount, goalForDay, type HydrationPreferences, type WaterUnit } from './hydration-preferences';

const dayCount = 7;
const plotHeight = 174;
const litresFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const compactFormat = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDay = new Intl.DateTimeFormat('en-US', { weekday: 'narrow' });
const detailDate = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
const emptyGoals: HydrationPreferences['goals'] = {};

function shiftDay(key: string, offset: number) {
  const [year, month, day] = key.split('-').map(Number);
  // Construct in local time. Calendar offsets keep their dates across DST changes.
  return new Date(year, month - 1, day + offset, 12);
}

function mondayOf(day: string) {
  const weekday = shiftDay(day, 0).getDay();
  return localDay(shiftDay(day, -((weekday + 6) % dayCount)));
}

function weekLabel(start: Date, end: Date, currentYear: number) {
  if (start.getFullYear() !== end.getFullYear()) return `${fullDate.format(start)} – ${fullDate.format(end)}`;
  const last = start.getMonth() === end.getMonth() ? end.getDate() : monthDay.format(end);
  const range = `${monthDay.format(start)}–${last}`;
  return start.getFullYear() === currentYear ? range : `${range}, ${start.getFullYear()}`;
}

function barLabel(total: number, unit: WaterUnit) {
  if (total === 0) return '0';
  if (unit === 'oz') return compactFormat.format(amountInUnit(total, unit));
  if (total < 100) return `${total} mL`;
  if (total >= 100_000) return `${compactFormat.format(total / 1000)} L`;
  return `${litresFormat.format(total / 1000)} L`;
}

export function ActivityWeek({ today, todayTotal, goals = emptyGoals, unit, header }: {
  today: string;
  todayTotal: number | undefined;
  goals: HydrationPreferences['goals'] | undefined;
  unit: WaterUnit;
  header: ReactNode;
}) {
  const [pastWeek, setPastWeek] = useState<string>();
  const [selectedDay, setSelectedDay] = useState<string>();
  const [snapshot, setSnapshot] = useState<{ week: string; today: string; totals?: Record<string, number> }>();
  const currentWeek = mondayOf(today);
  const week = pastWeek ?? currentWeek;
  const hasNextWeek = week < currentWeek;
  const days = useMemo(() => Array.from({ length: dayCount }, (_, index) => {
    const date = shiftDay(week, index);
    return { date, key: localDay(date) };
  }), [week]);

  useEffect(() => {
    let active = true;
    readWaterTotals(days.map((day) => day.key)).then(
      (totals) => { if (active) setSnapshot({ week, today, totals }); },
      () => { if (active) setSnapshot({ week, today }); },
    );
    return () => { active = false; };
  }, [days, today, week]);

  function moveWeek(offset: number) {
    const nextWeek = localDay(shiftDay(week, offset));
    setPastWeek(nextWeek < currentWeek ? nextWeek : undefined);
    setSelectedDay(undefined);
  }

  const loaded = snapshot?.week === week && snapshot.today === today;
  const totals = loaded ? snapshot.totals : undefined;
  const bars = totals && days.map((day) => ({
    ...day,
    total: day.key === today && todayTotal !== undefined ? todayTotal : (totals[day.key] ?? 0),
    goalMl: goalForDay(goals, day.key),
  }));
  const selected = bars?.find((bar) => bar.key === selectedDay);
  const range = weekLabel(days[0].date, days[dayCount - 1].date, shiftDay(today, 0).getFullYear());

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={activityContent}>
      {header}
      <View style={styles.navigation}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous week" onPress={() => moveWeek(-dayCount)} style={styles.arrow}>
          <View style={[styles.chevron, styles.previous]} />
        </Pressable>
        <Text accessibilityRole="header" aria-live="polite" style={styles.range}>{range}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next week"
          aria-disabled={!hasNextWeek}
          disabled={!hasNextWeek}
          onPress={() => moveWeek(dayCount)}
          style={[styles.arrow, !hasNextWeek && styles.disabled]}
        >
          <View style={[styles.chevron, styles.next]} />
        </Pressable>
      </View>
      {bars ? (
        <>
          <WeekChart bars={bars} unit={unit} selectedDay={selectedDay} onSelect={setSelectedDay} />
          {selected && (
            <View aria-live="polite" style={styles.detail}>
              <Text style={styles.detailDate}>{detailDate.format(selected.date)}</Text>
              <Text style={styles.detailTotal}>{formatWaterAmount(selected.total, unit)}</Text>
              <Text style={styles.detailGoal}>{formatWaterAmount(selected.goalMl, unit)} goal</Text>
            </View>
          )}
          <View style={styles.summary}>
            <View style={styles.stat}>
              <Text style={styles.statLabel}>Daily average</Text>
              <Text style={styles.statValue}>{formatWaterAmount(Math.round(bars.reduce((sum, bar) => sum + bar.total, 0) / dayCount), unit)}</Text>
            </View>
            <View style={[styles.stat, styles.goalStat]}>
              <Text style={styles.statLabel}>Goal days</Text>
              <Text style={styles.statValue}>{bars.filter((bar) => bar.total >= bar.goalMl).length} of {dayCount}</Text>
            </View>
          </View>
        </>
      ) : (
        <Text aria-live="polite" style={styles.status}>
          {loaded ? 'Unable to load this week.' : 'Loading week…'}
        </Text>
      )}
    </ScrollView>
  );
}

function WeekChart({ bars, unit, selectedDay, onSelect }: {
  bars: { key: string; date: Date; total: number; goalMl: number }[];
  unit: WaterUnit;
  selectedDay: string | undefined;
  onSelect: (day: string) => void;
}) {
  const sharedGoal = bars.every((bar) => bar.goalMl === bars[0].goalMl) ? bars[0].goalMl : undefined;
  const scale = 1.2 * Math.max(...bars.map((bar) => Math.max(bar.total, bar.goalMl)));
  const heightFor = (amount: number) => plotHeight * (amount / scale);

  return (
    <View style={styles.chart}>
      <Text style={styles.goalLabel}>
        {sharedGoal === undefined ? (unit === 'oz' ? 'Daily goals (oz)' : 'Daily goals') : `${formatWaterAmount(sharedGoal, unit)} goal`}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Daily totals" style={styles.columns}>
        {sharedGoal !== undefined && (
          <View pointerEvents="none" testID="week-goal-line" style={[styles.goalLine, { top: plotHeight - heightFor(sharedGoal) }]} />
        )}
        {bars.map((bar) => {
          const active = bar.key === selectedDay;
          const height = heightFor(bar.total);
          return (
            <Pressable
              key={bar.key}
              accessibilityRole="radio"
              accessibilityLabel={`${detailDate.format(bar.date)}, ${formatWaterAmount(bar.total, unit)}, ${formatWaterAmount(bar.goalMl, unit)} goal`}
              aria-checked={active}
              onPress={() => onSelect(bar.key)}
              style={styles.column}
            >
              <View style={styles.plot}>
                <View testID={`week-bar-${bar.key}`} style={[styles.bar, active && styles.selectedBar, { height }]} />
                {sharedGoal === undefined && (
                  <View pointerEvents="none" style={[styles.goalLine, { top: plotHeight - heightFor(bar.goalMl) }]} />
                )}
                <Text maxFontSizeMultiplier={1.4} numberOfLines={1} style={[styles.barValue, { bottom: height + 3 }]}>
                  {barLabel(bar.total, unit)}
                </Text>
              </View>
              <Text style={[styles.weekday, active && styles.selectedDay]}>{shortDay.format(bar.date)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 },
  arrow: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: 10, height: 10, borderTopWidth: 2, borderRightWidth: 2, borderColor: '#57305B' },
  previous: { transform: [{ rotate: '-135deg' }] },
  next: { transform: [{ rotate: '45deg' }] },
  disabled: { opacity: 0.35 },
  range: { flex: 1, color: ink, fontFamily: serif, fontSize: 24, textAlign: 'center' },
  chart: { marginTop: 14 },
  goalLabel: { color: muted, fontSize: 14 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 5 },
  goalLine: { position: 'absolute', left: 0, right: 0, height: 0, borderWidth: 1, borderStyle: 'dashed', borderColor: '#A680C7', zIndex: 1 },
  column: { flex: 1, minWidth: 0 },
  plot: { height: plotHeight, justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 6, backgroundColor: '#BEACD1' },
  selectedBar: { backgroundColor: '#88699D' },
  barValue: { position: 'absolute', width: '100%', color: ink, textAlign: 'center', fontSize: 12, fontWeight: '600' },
  weekday: { color: muted, fontSize: 14, textAlign: 'center', marginTop: 7 },
  selectedDay: { color: ink, fontWeight: '700' },
  detail: { marginTop: 12, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: '#57305B' },
  detailDate: { color: '#FFF8FC', fontSize: 13 },
  detailTotal: { color: '#FFF8FC', fontSize: 19, fontWeight: '700', marginTop: 2 },
  detailGoal: { color: '#F1E0F3', fontSize: 13, marginTop: 2 },
  summary: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: rule, marginTop: 17, paddingTop: 16 },
  stat: { flex: 1, paddingRight: 8 },
  goalStat: { borderLeftWidth: 1, borderLeftColor: rule, paddingLeft: 18, paddingRight: 0 },
  statLabel: { color: muted, fontSize: 15 },
  statValue: { color: ink, fontSize: 29, fontFamily: serif, marginTop: 3 },
  status: { color: muted, fontSize: 16, marginTop: 16 },
});
