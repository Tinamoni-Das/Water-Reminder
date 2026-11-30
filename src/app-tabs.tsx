import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

const tabs = [
  { id: 'hydration', label: 'Hydration', href: '/', icon: require('../assets/activity/hydration.png') },
  { id: 'activity', label: 'Activity', href: '/activity', icon: require('../assets/activity/activity.png') },
  { id: 'reminders', label: 'Reminders', href: '/reminders', icon: require('../assets/activity/reminders.png') },
  { id: 'settings', label: 'Settings', href: '/settings', icon: undefined },
] as const;

export function AppTabs({ selected }: { selected: (typeof tabs)[number]['id'] }) {
  return (
    <View accessibilityRole="tablist" style={[styles.bar, selected === 'hydration' ? styles.hydrationBar : styles.activityBar]}>
      {tabs.map((tab) => {
        const active = selected === tab.id;
        const content = (
          <>
            {tab.icon
              ? <Image accessible={false} source={tab.icon} style={[styles.icon, active && styles.activeIcon]} />
              : <GearIcon color={active ? activeTint : tint} hole={selected === 'hydration' ? '#FFF9F5' : '#F4E9DF'} />}
            <Text style={[styles.label, active && styles.activeLabel]}>{tab.label}</Text>
            <View style={[styles.indicator, active && styles.activeIndicator]} />
          </>
        );
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            aria-selected={active}
            onPress={() => router.navigate(tab.href)}
            style={styles.tab}
          >
            {content}
          </Pressable>
        );
      })}
    </View>
  );
}

const tint = '#6C516E';
const activeTint = '#6F3676';

/** A simple gear drawn from views so it matches the line icons on every platform. */
function GearIcon({ color, hole }: { color: string; hole: string }) {
  return (
    <View accessible={false} style={styles.icon}>
      {[0, 45, 90, 135].map((angle) => (
        <View key={angle} style={[styles.gearTooth, { backgroundColor: color, transform: [{ rotate: `${angle}deg` }] }]} />
      ))}
      <View style={[styles.gearBody, { borderColor: color, backgroundColor: hole }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignSelf: 'stretch', paddingHorizontal: 6 },
  hydrationBar: {
    marginTop: 16,
    borderRadius: 22,
    paddingVertical: 5,
    backgroundColor: 'rgba(255, 249, 245, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(75, 35, 93, 0.12)',
  },
  activityBar: { borderTopLeftRadius: 15, borderTopRightRadius: 15, backgroundColor: '#F4E9DF' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 65, paddingHorizontal: 3, paddingVertical: 6 },
  icon: { width: 24, height: 24, tintColor: tint, alignItems: 'center', justifyContent: 'center' },
  activeIcon: { tintColor: activeTint },
  gearTooth: { position: 'absolute', width: 4, height: 21, borderRadius: 1.5 },
  gearBody: { width: 15, height: 15, borderRadius: 7.5, borderWidth: 4 },
  label: { color: '#634765', fontSize: 13, textAlign: 'center' },
  activeLabel: { color: '#431F49', fontWeight: '700' },
  indicator: { height: 4, width: '61%', maxWidth: 70, borderRadius: 4, marginTop: 6 },
  activeIndicator: { backgroundColor: '#753B7E' },
});
