import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export type ActivityView = 'today' | 'week';

export const activitySand = '#FAF3ED';
export const activityInk = '#351536';
export const activityMuted = '#634765';
export const activityRule = '#DAC9D0';
export const activitySerif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });

export const activityContent = {
  width: '100%',
  maxWidth: 600,
  alignSelf: 'center',
  paddingHorizontal: 22,
  paddingTop: 28,
  paddingBottom: 24,
} as const;

const tabs = [{ view: 'today', label: 'Today' }, { view: 'week', label: 'Week' }] as const;

export function ActivityHeader({ view, onChange }: { view: ActivityView; onChange: (view: ActivityView) => void }) {
  return (
    <>
      <Text accessibilityRole="header" style={styles.title}>Activity</Text>
      <View accessibilityRole="tablist" style={styles.segments}>
        {tabs.map((tab) => {
          const active = tab.view === view;
          return (
            <Pressable
              key={tab.view}
              accessibilityRole="tab"
              aria-selected={active}
              onPress={() => onChange(tab.view)}
              style={[styles.segment, active && styles.active]}
            >
              <Text style={[styles.label, active && styles.activeLabel]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: activityInk, fontFamily: activitySerif, fontSize: 48, marginBottom: 21 },
  segments: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#C4ABBE',
    borderRadius: 13,
    backgroundColor: '#F5EAE5',
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6, borderRadius: 12 },
  active: { backgroundColor: '#57305B' },
  label: { color: activityMuted, fontSize: 16 },
  activeLabel: { color: '#FFF8FC', fontWeight: '700' },
});
