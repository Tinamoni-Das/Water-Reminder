import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Vessel } from './hydration-log';
import { formatWaterAmount, type WaterUnit } from './hydration-preferences';
import { VesselGlyph, vesselNames } from './drink-buttons';

const VISIBLE_MS = 6000;

export function UndoToast({ drink, count, unit, top, persist = false, onUndo }: {
  drink: { id: string; vessel: Vessel; amountMl: number } | undefined;
  count: number;
  unit: WaterUnit;
  top: number;
  /** Keep the toast up (for example while the daily limit warning asks people to undo). */
  persist?: boolean;
  onUndo: () => void;
}) {
  const [dismissedId, setDismissedId] = useState<string>();
  const [screenReader, setScreenReader] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled().then((enabled) => { if (active) setScreenReader(enabled); }, () => {});
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  // Each new drink (or the one revealed by an undo) gets its own window; screen reader users keep it.
  const drinkId = drink?.id;
  useEffect(() => {
    if (!drinkId || screenReader || persist) return;
    const timer = setTimeout(() => setDismissedId(drinkId), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [drinkId, persist, screenReader]);

  if (!drink || (drink.id === dismissedId && !persist)) return null;
  return <Toast key={drink.id} drink={drink} count={count} unit={unit} top={top} onUndo={onUndo} />;
}

function Toast({ drink, count, unit, top, onUndo }: {
  drink: { vessel: Vessel; amountMl: number };
  count: number;
  unit: WaterUnit;
  top: number;
  onUndo: () => void;
}) {
  const [enter] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const spring = Animated.spring(enter, { toValue: 1, stiffness: 260, damping: 20, useNativeDriver: Platform.OS !== 'web' });
    spring.start();
    return () => spring.stop();
  }, [enter]);

  return (
    <Animated.View style={[styles.toast, {
      top,
      opacity: enter,
      transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }],
    }]}>
      <View style={styles.glyph}><VesselGlyph vessel={drink.vessel} /></View>
      <Text accessibilityLiveRegion="polite" style={styles.message} numberOfLines={1}>
        {vesselNames[drink.vessel]} · {formatWaterAmount(drink.amountMl, unit)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Undo ${vesselNames[drink.vessel].toLowerCase()}`}
        onPress={onUndo}
        style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
      >
        <Text style={styles.undoText}>Undo{count > 1 ? ` (${count})` : ''}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    borderRadius: 20,
    backgroundColor: '#FFF9F5',
    borderWidth: 1,
    borderColor: 'rgba(75, 35, 93, 0.14)',
    shadowColor: '#4B235D',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  glyph: { transform: [{ scale: 0.75 }] },
  message: { flexShrink: 1, color: '#4B235D', fontSize: 15, fontWeight: '600' },
  undo: { justifyContent: 'center', minHeight: 44, paddingHorizontal: 14 },
  undoText: { color: '#6F3676', fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
});
