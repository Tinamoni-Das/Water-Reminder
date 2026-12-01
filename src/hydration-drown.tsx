import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';

import { companionLayers } from './hydration-character-art';
import { swimRing } from './hydration-float';
import type { Companion } from './hydration-scene';

const nativeDriver = Platform.OS !== 'web';
const ripple = require('../assets/hydration/layers/goal-ripple.png');
const skin = '#FCBA8A';
const ink = '#4B235D';

// Everything is laid out in the standing companion's 348×540 space; the sea surface sits near y=332.
const SURFACE = 332;
const SINK = 150;
// Shoulders sit just under the surface once the companion has sunk in.
const SHOULDER_Y = SURFACE + 22 - SINK;

/**
 * Shown once the day's limit is reached: the swim ring puffs up fat and squirts away, the
 * companion drops in up to the chin and waves both arms, calling for help.
 */
export function HydrationDrown({ companion, scale, animate, motionEnabled }: {
  companion: Companion;
  scale: number;
  animate: boolean;
  motionEnabled: boolean;
}) {
  const [intro] = useState(() => new Animated.Value(animate ? 0 : 1));
  useEffect(() => {
    if (!animate) return;
    const play = Animated.timing(intro, { toValue: 1, duration: 2200, easing: Easing.linear, isInteraction: false, useNativeDriver: nativeDriver });
    play.start();
    return () => play.stop();
  }, [animate, intro]);

  const struggle = useLoop(motionEnabled, 900);
  const drift = useLoop(motionEnabled, 3400);
  const s = (value: number) => value * scale;
  const { head, face, expressions } = companionLayers[companion];
  const centreX = head.x + head.width / 2;

  // Ring: puffs up in two gulps, then squirts out from under the companion and floats off.
  const ringPuffX = intro.interpolate({ inputRange: [0, 0.12, 0.2, 0.32, 0.4], outputRange: [1, 1.1, 1.04, 1.22, 1.18], extrapolate: 'clamp' });
  const ringPuffY = intro.interpolate({ inputRange: [0, 0.12, 0.2, 0.32, 0.4], outputRange: [1, 1.28, 1.12, 1.6, 1.5], extrapolate: 'clamp' });
  const ringAway = intro.interpolate({ inputRange: [0.4, 0.55, 1], outputRange: [0, 0.85, 1], extrapolate: 'clamp' });
  const ringBob = drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, s(5), 0] });
  const ringTop = SURFACE - swimRing.height / 2 - 6;

  // Companion: drops in with a splash-and-bob, then keeps bobbing and shaking in panic.
  const sink = intro.interpolate({ inputRange: [0, 0.4, 0.55, 0.68, 0.8], outputRange: [s(40), s(30), s(SINK * 1.12), s(SINK * 0.94), s(SINK)], extrapolate: 'clamp' });
  const panicY = struggle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, s(-7), 0, s(5), 0] });
  const panicTilt = struggle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-6deg', '0deg', '6deg', '0deg'] });
  const armsIn = intro.interpolate({ inputRange: [0.6, 0.75], outputRange: [0, 1], extrapolate: 'clamp' });
  const bubbleIn = intro.interpolate({ inputRange: [0.7, 0.82, 0.9], outputRange: [0, 1.12, 1], extrapolate: 'clamp' });
  const bubblePulse = struggle.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.06, 1] });

  return (
    <>
      <Image accessible={false} source={ripple} fadeDuration={0} resizeMode="stretch"
        style={{ position: 'absolute', left: s(10), top: s(SURFACE - 22), width: s(330), height: s(50) }} />

      <Animated.Image accessible={false} source={swimRing.source} fadeDuration={0} resizeMode="stretch"
        style={{
          position: 'absolute',
          left: s(centreX - swimRing.width / 2),
          top: s(ringTop),
          width: s(swimRing.width),
          height: s(swimRing.height),
          transform: [
            { translateX: Animated.multiply(ringAway, s(225)) },
            { translateY: Animated.add(ringAway.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, s(-46), s(14)] }), ringBob) },
            { rotate: ringAway.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '28deg'] }) },
            { scaleX: Animated.multiply(ringPuffX, ringAway.interpolate({ inputRange: [0, 1], outputRange: [1, 0.8] })) },
            { scaleY: Animated.multiply(ringPuffY, ringAway.interpolate({ inputRange: [0, 1], outputRange: [1, 0.8] })) },
          ],
        }} />

      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: Animated.add(sink, panicY) }] }]}>
        {(['left', 'right'] as const).map((side) => (
          <Arm key={side} side={side} x={centreX} scale={scale} shown={armsIn} struggle={struggle} />
        ))}
        <Animated.View style={{
          position: 'absolute',
          left: s(head.x),
          top: s(head.y),
          width: s(head.width),
          height: s(head.height),
          transformOrigin: 'center bottom',
          transform: [{ rotate: panicTilt }],
        }}>
          <Image accessible={false} source={head.source} fadeDuration={0} resizeMode="stretch" style={styles.fill} />
          <Image accessible={false} source={expressions.toes} fadeDuration={0} resizeMode="stretch"
            style={{ position: 'absolute', left: s(face.x - head.x), top: s(face.y - head.y), width: s(face.width), height: s(face.height) }} />
        </Animated.View>
      </Animated.View>

      {/* A wide anchor so the bubble sizes to its text instead of squeezing against the edge. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: s(centreX + 26), top: s(58), width: 400, alignItems: 'flex-start' }}>
        <Animated.View style={[styles.bubble, {
          paddingHorizontal: s(16),
          paddingVertical: s(9),
          borderRadius: s(22),
          opacity: armsIn,
          transformOrigin: 'left bottom',
          transform: [{ scale: Animated.multiply(bubbleIn, bubblePulse) }],
        }]}>
          <Text accessible={false} numberOfLines={1} style={[styles.bubbleText, { fontSize: Math.max(13, s(23)) }]}>Help! Save me!</Text>
          <View style={[styles.tail, { left: s(10), bottom: s(-9), width: s(18), height: s(18) }]} />
        </Animated.View>
      </View>
    </>
  );
}

/** A bare arm sticking out of the water, waving overhead. */
function Arm({ side, x, scale, shown, struggle }: {
  side: 'left' | 'right';
  x: number;
  scale: number;
  shown: Animated.Value | Animated.AnimatedInterpolation<number>;
  struggle: Animated.Value;
}) {
  const s = (value: number) => value * scale;
  const dir = side === 'left' ? -1 : 1;
  const length = 132;
  const width = 26;
  const shoulderX = x + dir * 80;
  // The two arms wave out of step, like someone splashing for attention.
  const wave = struggle.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: side === 'left' ? ['-14deg', '-42deg', '-14deg'] : ['42deg', '14deg', '42deg'],
  });
  return (
    <Animated.View style={{
      position: 'absolute',
      left: s(shoulderX - width / 2),
      top: s(SHOULDER_Y - length),
      width: s(width),
      height: s(length),
      alignItems: 'center',
      opacity: shown,
      transformOrigin: 'center bottom',
      transform: [{ rotate: wave }, { scaleY: shown }],
    }}>
      <View style={{
        position: 'absolute',
        top: s(22),
        bottom: 0,
        width: s(width - 6),
        borderRadius: s(10),
        backgroundColor: skin,
        borderWidth: Math.max(1, s(2.4)),
        borderColor: ink,
      }} />
      <View style={{
        width: s(width + 6),
        height: s(width + 10),
        borderRadius: s(16),
        backgroundColor: skin,
        borderWidth: Math.max(1, s(2.4)),
        borderColor: ink,
      }} />
    </Animated.View>
  );
}

function useLoop(enabled: boolean, duration: number) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!enabled) {
      value.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, isInteraction: false, useNativeDriver: nativeDriver }));
    loop.start();
    return () => loop.stop();
  }, [duration, enabled, value]);
  return value;
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  bubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: ink,
    shadowColor: ink,
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  bubbleText: { color: '#C62C3F', fontWeight: '900', letterSpacing: 0.2 },
  tail: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: ink,
    transform: [{ rotate: '45deg' }],
  },
});
