import { type ReactNode, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { activityContent, activityInk as ink, activityMuted as muted, activityRule as rule, activitySerif as serif } from './activity-header';
import { EntryActions } from './entry-actions';
import type { EntryCorrection, WaterEntry } from './hydration-log';
import { formatWaterAmount, type WaterUnit } from './hydration-preferences';

const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
export function ActivityToday({ total, goalMl, unit, entries, error, onCorrectEntry, header }: {
  total: number | undefined;
  goalMl: number;
  unit: WaterUnit;
  entries: WaterEntry[] | undefined;
  error: string | undefined;
  onCorrectEntry: (id: string, correction: EntryCorrection) => Promise<void>;
  header: ReactNode;
}) {
  const [selected, setSelected] = useState<{ entry: WaterEntry; details: string }>();
  const rows = useMemo(() => entries?.map((entry, index) => ({
    ...entry,
    timestamp: Date.parse(entry.loggedAt),
    index,
  })).sort((a, b) => b.timestamp - a.timestamp || b.index - a.index), [entries]);
  const progress = total === undefined ? undefined : Math.min(100, 100 * total / goalMl);
  const emptyMessage = entries ? 'No water logged today.' : error ?? 'Loading today’s log…';

  return (
    <>
      <FlatList
        data={rows ?? []}
        style={styles.list}
        contentContainerStyle={activityContent}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <>
            {header}
            <View style={styles.summary}>
              <Text accessibilityLiveRegion="polite" style={styles.total}>
                {total === undefined ? '-' : formatWaterAmount(total, unit)}
              </Text>
              <Text style={styles.goal}>of {formatWaterAmount(goalMl, unit)}</Text>
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel="Daily hydration goal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress === undefined ? undefined : Math.floor(progress)}
                style={styles.progress}
              >
                {progress !== undefined && <View style={[styles.fill, { width: `${progress}%` }]} />}
              </View>
            </View>
            <Text accessibilityRole="header" style={styles.logTitle}>Today’s log</Text>
          </>
        }
        ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={styles.empty}>{emptyMessage}</Text>}
        renderItem={({ item }) => {
          const amount = formatWaterAmount(item.amountMl, unit);
          const time = Number.isFinite(item.timestamp) ? timeFormat.format(item.timestamp) : 'Time unavailable';
          const details = `${amount} · ${time}`;
          return (
            <View style={styles.row}>
              <Text style={styles.amount}>{amount}</Text>
              <Text style={styles.time}>{time}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Options for ${details}`}
                onPress={() => setSelected({ entry: item, details })}
                style={({ pressed }) => [styles.menu, pressed && styles.menuPressed]}
              >
                <Text accessible={false} style={styles.menuIcon}>•••</Text>
              </Pressable>
            </View>
          );
        }}
      />
      {selected && (
        <EntryActions
          amountMl={selected.entry.amountMl}
          unit={unit}
          details={selected.details}
          onCorrect={(correction) => onCorrectEntry(selected.entry.id, correction)}
          onClose={() => setSelected(undefined)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  summary: { paddingTop: 20, paddingBottom: 25, borderBottomWidth: 1, borderBottomColor: rule },
  total: { color: ink, fontFamily: serif, fontSize: 46, letterSpacing: -0.6 },
  goal: { color: muted, fontSize: 18, marginTop: 2 },
  progress: { height: 15, marginTop: 16, borderRadius: 8, backgroundColor: '#EBDDD3', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 8, backgroundColor: '#A680C7' },
  logTitle: { color: ink, fontFamily: serif, fontSize: 26, paddingTop: 13, paddingBottom: 5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: rule,
  },
  amount: { flex: 1, color: ink, fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  time: { flex: 1, color: muted, fontSize: 14, fontVariant: ['tabular-nums'] },
  menu: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  menuPressed: { backgroundColor: '#EEE0EC' },
  menuIcon: { color: muted, fontSize: 19, letterSpacing: 2 },
  empty: { paddingTop: 13, color: muted, fontSize: 16 },
});
