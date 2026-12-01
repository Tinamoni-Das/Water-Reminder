import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { formatWaterAmount, type WaterUnit } from './hydration-preferences';

const DELAY_MS = 5000;
const nativeDriver = Platform.OS !== 'web';

/**
 * Mount this only while today's limit is reached. It shows `children` (the locked drink buttons)
 * for a few seconds so the drowning scene plays first, then swaps them for a warning card that
 * stays until the total drops again.
 */
export function OverLimitWarning({ unit, limitMl, children }: { unit: WaterUnit; limitMl: number; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  const [enter] = useState(() => new Animated.Value(0));
  const [wiggle] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const show = Animated.parallel([
      Animated.spring(enter, { toValue: 1, stiffness: 200, damping: 15, useNativeDriver: nativeDriver }),
      // A little shake of the lifebuoy so the card catches the eye.
      Animated.sequence([
        Animated.delay(180),
        Animated.timing(wiggle, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: nativeDriver }),
      ]),
    ]);
    show.start();
    return () => show.stop();
  }, [enter, shown, wiggle]);

  if (!shown) return children;
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.card, {
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
        ],
      }]}
    >
      <View style={styles.stripe} />
      <View style={styles.row}>
        <Animated.View style={[styles.badge, {
          transform: [{
            rotate: wiggle.interpolate({
              inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
              outputRange: ['0deg', '-16deg', '13deg', '-8deg', '4deg', '0deg'],
            }),
          }],
        }]}>
          <Text accessible={false} style={styles.badgeText}>🛟</Text>
        </Animated.View>
        <View style={styles.copy}>
          <Text style={styles.title}>Whoa, that’s enough water!</Text>
          <Text style={styles.body}>
            Your safe limit is <Text style={styles.strong}>{formatWaterAmount(limitMl, unit)}</Text> a day for your age and weight. More can be harmful.
          </Text>
        </View>
      </View>
      <View style={styles.chips}>
        <View style={styles.chip}><Text style={styles.chipText}>⏸ Paused till tomorrow</Text></View>
        <View style={styles.chip}><Text style={styles.chipText}>↩ Mistake? Tap Undo</Text></View>
      </View>
    </Animated.View>
  );
}

const red = '#C62C3F';

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    marginBottom: 10,
    paddingTop: 15,
    paddingBottom: 12,
    paddingHorizontal: 14,
    gap: 10,
    borderRadius: 22,
    backgroundColor: '#FFF7F5',
    borderWidth: 1.5,
    borderColor: '#F2B3BB',
    shadowColor: '#7A1023',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  stripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 5, backgroundColor: red },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDE3E6',
    borderWidth: 2,
    borderColor: '#F5B6BE',
  },
  badgeText: { fontSize: 25 },
  copy: { flex: 1, gap: 3 },
  title: { color: '#A3172C', fontSize: 17, fontWeight: '900' },
  body: { color: '#5B2A35', fontSize: 14, lineHeight: 19 },
  strong: { fontWeight: '800', color: '#A3172C' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FCE4E7' },
  chipText: { color: '#8E2337', fontSize: 13, fontWeight: '700' },
});
