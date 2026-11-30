import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet } from 'react-native';

import { companionLayers, type Sprite } from './hydration-character-art';
import type { Companion } from './hydration-scene';

export const swimRing: Sprite = {
  source: require('../assets/hydration/layers/swim-ring.png'), x: 41, y: 253, width: 262, height: 107,
};

const seated = {
  female: {
    body: require('../assets/hydration/layers/female-goal-body.png'),
    ring: require('../assets/hydration/layers/female-goal-ring.png'),
    x: -32,
  },
  male: {
    body: require('../assets/hydration/layers/male-goal-body.png'),
    ring: require('../assets/hydration/layers/male-goal-ring.png'),
    x: -22,
  },
};

const ripple = require('../assets/hydration/layers/goal-ripple.png');
const cycle = Array.from({ length: 17 }, (_, step) => step / 16);
const bobOffsets = cycle.map((phase) => -2 * Math.sin(phase * 2 * Math.PI));
const rippleOpacity = cycle.map((phase) => 1 - 0.18 * Math.sin(phase * Math.PI) ** 2);

// Pieces of the popped ring: direction (unit-ish vector), colour and size.
const shards = [
  { x: -1, y: -0.6, color: '#B693E6', size: 16 },
  { x: -0.7, y: -1, color: '#FFFFFF', size: 12 },
  { x: -0.2, y: -1.2, color: '#C9A9F0', size: 14 },
  { x: 0.35, y: -1.1, color: '#FFFFFF', size: 11 },
  { x: 0.8, y: -0.85, color: '#B693E6', size: 15 },
  { x: 1.05, y: -0.35, color: '#FFFFFF', size: 12 },
  { x: -1.1, y: -0.15, color: '#FFFFFF', size: 10 },
  { x: 0.55, y: -0.4, color: '#C9A9F0', size: 9 },
];

/**
 * The companion lounging in the swim ring at the goal. With `burst`, the ring pops into pieces
 * and the companion drops into the water up to the shoulders.
 */
export function HydrationFloat({ companion, scale, motionEnabled, burst = false, animateBurst = false }: {
  companion: Companion;
  scale: number;
  motionEnabled: boolean;
  burst?: boolean;
  animateBurst?: boolean;
}) {
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!motionEnabled) {
      phase.setValue(0);
      return;
    }
    const idle = Animated.loop(Animated.timing(phase, {
      toValue: 1,
      duration: 5600,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    }));
    idle.start();
    return () => idle.stop();
  }, [motionEnabled, phase]);

  const [popped] = useState(() => new Animated.Value(burst && animateBurst ? 0 : 1));
  useEffect(() => {
    if (!burst || !animateBurst) return;
    const pop = Animated.timing(popped, {
      toValue: 1,
      duration: 1500,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    });
    pop.start();
    return () => pop.stop();
  }, [animateBurst, burst, popped]);

  const art = seated[companion];
  const illustrationScale = 0.88;
  const position = (x: number, y: number, width: number, height: number) => ({
    position: 'absolute' as const,
    left: (art.x + x * illustrationScale) * scale,
    top: (37 + y * illustrationScale) * scale,
    width: width * illustrationScale * scale,
    height: height * illustrationScale * scale,
  });
  const ringBox = position(13, 228, 452, 182);
  const sink = 84 * scale;
  // A beat of suspense, then a drop that overshoots and bobs back up.
  const fall = popped.interpolate({ inputRange: [0, 0.22, 0.5, 0.7, 1], outputRange: [0, -6 * scale, sink * 1.18, sink * 0.9, sink] });
  const tilt = popped.interpolate({ inputRange: [0, 0.22, 0.5, 0.75, 1], outputRange: ['0deg', '-4deg', '7deg', '-2deg', '0deg'] });
  const ringOpacity = popped.interpolate({ inputRange: [0, 0.16, 0.3], outputRange: [1, 1, 0], extrapolate: 'clamp' });
  const ringScale = popped.interpolate({ inputRange: [0, 0.16, 0.3], outputRange: [1, 1.1, 1.5], extrapolate: 'clamp' });
  const centre = { x: ringBox.left + ringBox.width / 2, y: ringBox.top + ringBox.height / 2 };
  const falling = burst ? { transform: [{ translateY: fall }, { rotate: tilt }] } : undefined;

  return (
    <>
      <Animated.Image accessible={false} source={ripple} fadeDuration={0} resizeMode="stretch"
        style={[
          position(companion === 'female' ? 18 : 5, 345, 450, 66),
          motionEnabled && { opacity: phase.interpolate({ inputRange: cycle, outputRange: rippleOpacity }) },
        ]} />
      <Animated.View style={[
        StyleSheet.absoluteFill,
        motionEnabled && {
          transform: [{ translateY: phase.interpolate({ inputRange: cycle, outputRange: bobOffsets }) }],
        },
      ]}>
        <Animated.View style={[StyleSheet.absoluteFill, falling]}>
          <Image accessible={false} source={companionLayers[companion].relaxedHead.source} fadeDuration={0} resizeMode="stretch"
            style={position(65, 0, 288, 230)} />
        </Animated.View>
        {(!burst || animateBurst) && (
          <Animated.Image accessible={false} source={art.ring} fadeDuration={0} resizeMode="stretch"
            style={[ringBox, burst && { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
        )}
        <Animated.View style={[StyleSheet.absoluteFill, falling]}>
          <Image accessible={false} source={art.body} fadeDuration={0} resizeMode="stretch"
            style={position(50, 158, 392, 330)} />
        </Animated.View>
        {burst && animateBurst && shards.map((shard, index) => {
          const distance = 150 * scale;
          const size = shard.size * scale;
          const travel = popped.interpolate({ inputRange: [0.14, 0.55], outputRange: [0, 1], extrapolate: 'clamp' });
          const spin = (index % 2 ? 1 : -1) * 220;
          return (
            <Animated.View key={index} style={{
              position: 'absolute',
              left: centre.x - size / 2,
              top: centre.y - size / 2,
              width: size,
              height: size * 0.6,
              borderRadius: size * 0.3,
              backgroundColor: shard.color,
              borderWidth: 1,
              borderColor: '#9A78C9',
              opacity: popped.interpolate({ inputRange: [0, 0.14, 0.16, 0.48, 0.6], outputRange: [0, 0, 1, 1, 0], extrapolate: 'clamp' }),
              transform: [
                { translateX: Animated.multiply(travel, shard.x * distance) },
                // Pieces fly up, then gravity pulls them back down.
                { translateY: popped.interpolate({ inputRange: [0.14, 0.35, 0.6], outputRange: [0, shard.y * distance, shard.y * distance * 0.2 + 60 * scale], extrapolate: 'clamp' }) },
                { rotate: travel.interpolate({ inputRange: [0, 1], outputRange: ['0deg', spin + 'deg'] }) },
              ],
            }} />
          );
        })}
      </Animated.View>
    </>
  );
}
