import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import { formatWaterAmount, type WaterUnit } from './hydration-preferences';

const DELAY_MS = 5000;

/**
 * Mount this only while today's limit is reached. It shows `children` (the locked drink buttons)
 * for a few seconds so the drowning scene plays first, then swaps them for a plain warning that
 * stays until the total drops again.
 */
export function OverLimitWarning({ unit, limitMl, children }: { unit: WaterUnit; limitMl: number; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const fade = Animated.timing(enter, { toValue: 1, duration: 260, useNativeDriver: Platform.OS !== 'web' });
    fade.start();
    return () => fade.stop();
  }, [enter, shown]);

  if (!shown) return children;
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.box, {
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
      }]}
    >
      <View style={styles.titleRow}>
        <View style={styles.icon}><Text accessible={false} style={styles.iconText}>!</Text></View>
        <Text style={styles.title}>Daily water limit reached</Text>
      </View>
      <Text style={styles.body}>
        Your safe limit is {formatWaterAmount(limitMl, unit)} a day. Please stop drinking water until tomorrow.
      </Text>
      <Text style={styles.note}>Added a drink by mistake? Tap Undo.</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginBottom: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 6,
    borderRadius: 18,
    backgroundColor: '#C62C3F',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  iconText: { color: '#C62C3F', fontSize: 17, fontWeight: '900', lineHeight: 20 },
  title: { flexShrink: 1, color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  body: { color: '#FFFFFF', fontSize: 15, lineHeight: 21 },
  note: { color: '#FFD9DE', fontSize: 14, fontWeight: '600' },
});
