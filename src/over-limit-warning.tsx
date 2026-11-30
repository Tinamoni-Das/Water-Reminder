import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import { formatWaterAmount, type WaterUnit } from './hydration-preferences';
import { DAILY_LIMIT_ML } from './hydration-scene';

const DELAY_MS = 5000;

/**
 * Mount this only while today's total is over the limit. It waits a few seconds so the ring-burst
 * animation plays first, then slides in a red warning that stays until the total drops again.
 */
export function OverLimitWarning({ unit, top }: { unit: WaterUnit; top: number }) {
  const [shown, setShown] = useState(false);
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const timer = setTimeout(() => setShown(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const spring = Animated.spring(enter, { toValue: 1, stiffness: 220, damping: 16, useNativeDriver: Platform.OS !== 'web' });
    spring.start();
    return () => spring.stop();
  }, [enter, shown]);

  if (!shown) return null;
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.banner, {
        top,
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
      }]}
    >
      <View style={styles.icon}><Text accessible={false} style={styles.iconText}>!</Text></View>
      <View style={styles.copy}>
        <Text style={styles.title}>You’ve passed your daily water limit</Text>
        <Text style={styles.body}>
          That’s more than {formatWaterAmount(DAILY_LIMIT_ML, unit)} today. Too much water can be harmful, so take a break. If you logged a drink by mistake, tap Undo.
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 18,
    right: 18,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#C62C3F',
    shadowColor: '#5A0E18',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  iconText: { color: '#C62C3F', fontSize: 19, fontWeight: '900' },
  copy: { flex: 1, gap: 3 },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  body: { color: '#FFE9EC', fontSize: 14, lineHeight: 19 },
});
