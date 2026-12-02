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

/** Where the seated (in the ring) drawings sit, in the companion's 348×540 box. */
export function seatedLayout(companion: Companion, scale: number) {
  const art = seated[companion];
  const illustrationScale = 0.88;
  const position = (x: number, y: number, width: number, height: number) => ({
    position: 'absolute' as const,
    left: (art.x + x * illustrationScale) * scale,
    top: (37 + y * illustrationScale) * scale,
    width: width * illustrationScale * scale,
    height: height * illustrationScale * scale,
  });
  return {
    art,
    position,
    head: position(65, 0, 288, 230),
    body: position(50, 158, 392, 330),
    ringBox: position(13, 228, 452, 182),
  };
}

/** The companion lounging in the swim ring at the goal. */
export function HydrationFloat({ companion, scale, motionEnabled }: {
  companion: Companion;
  scale: number;
  motionEnabled: boolean;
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

  const { art, position, ringBox } = seatedLayout(companion, scale);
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
        <Image accessible={false} source={companionLayers[companion].relaxedHead.source} fadeDuration={0} resizeMode="stretch"
          style={position(65, 0, 288, 230)} />
        <Image accessible={false} source={art.ring} fadeDuration={0} resizeMode="stretch" style={ringBox} />
        <Image accessible={false} source={art.body} fadeDuration={0} resizeMode="stretch"
          style={position(50, 158, 392, 330)} />
      </Animated.View>
    </>
  );
}
