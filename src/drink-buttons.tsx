import { useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { VESSELS, type Vessel, type VesselSizes } from './hydration-log';
import { formatWaterAmount, type WaterUnit } from './hydration-preferences';

export const vesselNames: Record<Vessel, string> = { cup: 'Cup', glass: 'Glass', bottle: 'Bottle' };

const ink = '#4B235D';
const water = '#B9A0EE';

export function DrinkButtons({ sizes, unit, coolingDown, locked = false, onAdd, onEdit }: {
  sizes: VesselSizes | undefined;
  unit: WaterUnit;
  coolingDown: boolean;
  /** The daily limit is reached, so drinks can't be added. */
  locked?: boolean;
  onAdd: (vessel: Vessel) => void;
  onEdit: (vessel: Vessel) => void;
}) {
  return (
    <View style={styles.row}>
      {VESSELS.map((vessel) => (
        <DrinkButton
          key={vessel}
          vessel={vessel}
          amountMl={sizes?.[vessel]}
          unit={unit}
          coolingDown={coolingDown}
          locked={locked}
          onAdd={onAdd}
          onEdit={onEdit}
        />
      ))}
    </View>
  );
}

function DrinkButton({ vessel, amountMl, unit, coolingDown, locked, onAdd, onEdit }: {
  vessel: Vessel;
  amountMl: number | undefined;
  unit: WaterUnit;
  coolingDown: boolean;
  locked: boolean;
  onAdd: (vessel: Vessel) => void;
  onEdit: (vessel: Vessel) => void;
}) {
  const [press] = useState(() => new Animated.Value(0));
  const amount = amountMl === undefined ? '-' : formatWaterAmount(amountMl, unit);
  const springTo = (toValue: number) => Animated.spring(press, {
    toValue,
    stiffness: 400,
    damping: 18,
    useNativeDriver: Platform.OS !== 'web',
  }).start();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add a ${vesselNames[vessel].toLowerCase()}, ${amount}`}
      accessibilityHint="Long press to change its size."
      accessibilityState={{ disabled: amountMl === undefined || locked, busy: coolingDown }}
      disabled={amountMl === undefined || locked}
      delayLongPress={450}
      onPressIn={() => springTo(1)}
      onPressOut={() => springTo(0)}
      onPress={() => onAdd(vessel)}
      onLongPress={() => onEdit(vessel)}
      style={styles.slot}
    >
      <Animated.View style={[
        styles.button,
        coolingDown && styles.cooling,
        locked && styles.locked,
        { transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) }] },
      ]}>
        <View style={styles.glyph}><VesselGlyph vessel={vessel} /></View>
        <Text style={styles.name}>{vesselNames[vessel]}</Text>
        <Text style={styles.amount}>{amount}</Text>
        {locked && <View style={styles.lockBadge}><Text accessible={false} style={styles.lockText}>🔒</Text></View>}
      </Animated.View>
    </Pressable>
  );
}

/** Small flat drawings so the buttons share the scene's cut-paper look. */
export function VesselGlyph({ vessel }: { vessel: Vessel }) {
  if (vessel === 'cup') {
    return (
      <View style={glyph.cupWrap}>
        <View style={glyph.cupHandle} />
        <View style={glyph.cup}><View style={[glyph.fill, { height: '55%' }]} /></View>
      </View>
    );
  }
  if (vessel === 'glass') {
    return <View style={glyph.glass}><View style={[glyph.fill, { height: '60%' }]} /></View>;
  }
  return (
    <View style={glyph.bottleWrap}>
      <View style={glyph.cap} />
      <View style={glyph.neck} />
      <View style={glyph.bottle}><View style={[glyph.fill, { height: '65%' }]} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch', gap: 10 },
  slot: { flex: 1 },
  button: {
    alignItems: 'center',
    minHeight: 92,
    paddingTop: 10,
    paddingBottom: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 249, 245, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(75, 35, 93, 0.14)',
    shadowColor: ink,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cooling: { opacity: 0.6 },
  locked: { opacity: 0.5, backgroundColor: 'rgba(240, 228, 236, 0.92)' },
  lockBadge: { position: 'absolute', top: 6, right: 8 },
  lockText: { fontSize: 13 },
  glyph: { height: 30, justifyContent: 'flex-end', alignItems: 'center' },
  name: { marginTop: 5, color: ink, fontSize: 17, fontWeight: '800' },
  amount: { marginTop: 1, color: '#765781', fontSize: 15, fontWeight: '600' },
});

const outline = { borderWidth: 2, borderColor: ink, overflow: 'hidden' as const, justifyContent: 'flex-end' as const };

const glyph = StyleSheet.create({
  fill: { width: '100%', backgroundColor: water },
  cupWrap: { width: 26, height: 20, alignItems: 'flex-start' },
  cup: { ...outline, width: 19, height: 18, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  cupHandle: { position: 'absolute', right: 0, top: 3, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: ink },
  glass: { ...outline, width: 17, height: 26, borderTopWidth: 0, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  bottleWrap: { alignItems: 'center' },
  cap: { width: 10, height: 4, borderRadius: 1.5, backgroundColor: ink },
  neck: { width: 7, height: 3, borderLeftWidth: 2, borderRightWidth: 2, borderColor: ink },
  bottle: { ...outline, width: 16, height: 22, borderRadius: 5 },
});
