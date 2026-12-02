import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';

import { companionLayers } from './hydration-character-art';
import { seatedLayout } from './hydration-float';
import type { Companion } from './hydration-scene';

const nativeDriver = Platform.OS !== 'web';
const ripple = require('../assets/hydration/layers/goal-ripple.png');
const skin = '#FCBA8A';
const ink = '#4B235D';

// Laid out in the companion's 348×540 box. The sea surface sits at y≈332 once the beach is flooded.
const SURFACE = 332;
// How far the standing head drops so only the face stays above the water.
const SINK = 150;
// The floating pose is drawn lifted by this much, so the fall starts exactly where it left off.
const FLOAT_LIFT = 34;
// Extra room above and beside the box so the clip doesn't cut off arms, shards or the bubble.
const PAD_X = 220;
const PAD_TOP = 320;

// Pieces of the popped ring: direction, colour and size.
const shards = [
  { x: -1, y: -0.6, color: '#B693E6', size: 18 },
  { x: -0.7, y: -1, color: '#FFFFFF', size: 13 },
  { x: -0.2, y: -1.25, color: '#C9A9F0', size: 15 },
  { x: 0.35, y: -1.1, color: '#FFFFFF', size: 12 },
  { x: 0.8, y: -0.85, color: '#B693E6', size: 17 },
  { x: 1.05, y: -0.35, color: '#FFFFFF', size: 13 },
  { x: -1.1, y: -0.2, color: '#FFFFFF', size: 11 },
  { x: 0.55, y: -0.45, color: '#C9A9F0', size: 10 },
];

// Water thrown up where the companion hits the sea.
const splash = [-1, -0.6, -0.25, 0.25, 0.6, 1];

/**
 * Shown once the day's limit is reached. The swim ring strains and bursts, the companion drops
 * into the sea and goes under, then bobs back up to the chin, frightened, waving both arms and
 * calling for help. Everything below the waterline is clipped so the companion looks submerged.
 */
export function HydrationDrown({ companion, scale, animate, motionEnabled }: {
  companion: Companion;
  scale: number;
  animate: boolean;
  motionEnabled: boolean;
}) {
  const [t] = useState(() => new Animated.Value(animate ? 0 : 1));
  useEffect(() => {
    if (!animate) return;
    const play = Animated.timing(t, { toValue: 1, duration: 2800, easing: Easing.linear, isInteraction: false, useNativeDriver: nativeDriver });
    play.start();
    return () => play.stop();
  }, [animate, t]);

  const struggle = useLoop(motionEnabled, 1000);
  const s = (value: number) => value * scale;
  const seated = seatedLayout(companion, scale);
  const { head, face, expressions } = companionLayers[companion];
  const centreX = head.x + head.width / 2;
  const ringCentre = { x: seated.ringBox.left + seated.ringBox.width / 2, y: seated.ringBox.top + seated.ringBox.height / 2 - s(FLOAT_LIFT) };

  // 0–0.14: the ring strains; 0.14: it bursts.
  const strain = t.interpolate({ inputRange: [0, 0.04, 0.08, 0.12, 0.14], outputRange: [1, 1.07, 0.97, 1.1, 1.12], extrapolate: 'clamp' });
  const ringGone = t.interpolate({ inputRange: [0.14, 0.2], outputRange: [1, 0], extrapolate: 'clamp' });
  const ringScale = Animated.multiply(strain, t.interpolate({ inputRange: [0.14, 0.2], outputRange: [1, 1.35], extrapolate: 'clamp' }));
  const flash = t.interpolate({ inputRange: [0.13, 0.15, 0.26], outputRange: [0, 1, 0], extrapolate: 'clamp' });
  const flashScale = t.interpolate({ inputRange: [0.13, 0.26], outputRange: [0.4, 1.6], extrapolate: 'clamp' });

  // 0.16–0.42: a cartoon beat in mid-air, then the companion drops into the sea and under.
  const fall = t.interpolate({
    inputRange: [0, 0.14, 0.2, 0.42],
    outputRange: [s(-FLOAT_LIFT), s(-FLOAT_LIFT - 4), s(-FLOAT_LIFT - 14), s(300)],
    extrapolate: 'clamp',
  });
  const fallTilt = t.interpolate({ inputRange: [0.14, 0.24, 0.42], outputRange: ['0deg', '-5deg', '10deg'], extrapolate: 'clamp' });
  const seatedShown = t.interpolate({ inputRange: [0.41, 0.42], outputRange: [1, 0], extrapolate: 'clamp' });

  // 0.34–0.6: a splash where they went in.
  const splashT = t.interpolate({ inputRange: [0.34, 0.6], outputRange: [0, 1], extrapolate: 'clamp' });

  // 0.5–0.74: they come back up, frightened, with an overshoot; then keep bobbing and struggling.
  const rise = t.interpolate({ inputRange: [0.5, 0.64, 0.7, 0.76], outputRange: [s(190), s(-14), s(6), 0], extrapolate: 'clamp' });
  const panicShown = t.interpolate({ inputRange: [0.49, 0.5], outputRange: [0, 1], extrapolate: 'clamp' });
  const bob = struggle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, s(-8), 0, s(4), 0] });
  const shake = struggle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-5deg', '0deg', '5deg', '0deg'] });
  const armsUp = t.interpolate({ inputRange: [0.62, 0.76], outputRange: [0, 1], extrapolate: 'clamp' });
  const bubbleIn = t.interpolate({ inputRange: [0.74, 0.84, 0.9], outputRange: [0, 1.12, 1], extrapolate: 'clamp' });

  return (
    <>
      <Image accessible={false} source={ripple} fadeDuration={0} resizeMode="stretch"
        style={{ position: 'absolute', left: s(10), top: s(SURFACE - 22), width: s(330), height: s(50) }} />

      {/* Everything inside is cut off at the waterline, so whatever is under the sea disappears. */}
      <View style={{ position: 'absolute', overflow: 'hidden', left: s(-PAD_X), top: s(-PAD_TOP), width: s(348 + PAD_X * 2), height: s(PAD_TOP + SURFACE + 3) }}>
        <View style={{ position: 'absolute', left: s(PAD_X), top: s(PAD_TOP), width: s(348), height: s(540) }}>
          {/* Falling: the relaxed, seated companion from the ring. */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: seatedShown, transform: [{ translateY: fall }, { rotate: fallTilt }] }]}>
            <Image accessible={false} source={companionLayers[companion].relaxedHead.source} fadeDuration={0} resizeMode="stretch" style={seated.head} />
            <Image accessible={false} source={seated.art.body} fadeDuration={0} resizeMode="stretch" style={seated.body} />
          </Animated.View>

          {/* Back up: chin-deep, wide-eyed, arms waving. */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: panicShown, transform: [{ translateY: Animated.add(rise, bob) }] }]}>
            {(['left', 'right'] as const).map((side) => (
              <Arm key={side} side={side} x={centreX} scale={scale} up={armsUp} struggle={struggle} />
            ))}
            <Animated.View style={{
              position: 'absolute',
              left: s(head.x),
              top: s(head.y + SINK),
              width: s(head.width),
              height: s(head.height),
              transformOrigin: 'center bottom',
              transform: [{ rotate: shake }],
            }}>
              <Image accessible={false} source={head.source} fadeDuration={0} resizeMode="stretch" style={styles.fill} />
              <Image accessible={false} source={expressions.toes} fadeDuration={0} resizeMode="stretch"
                style={{ position: 'absolute', left: s(face.x - head.x), top: s(face.y - head.y), width: s(face.width), height: s(face.height) }} />
            </Animated.View>
          </Animated.View>

          {/* The ring straining, then bursting. */}
          <Animated.Image accessible={false} source={seated.art.ring} fadeDuration={0} resizeMode="stretch"
            style={[seated.ringBox, {
              opacity: ringGone,
              transform: [{ translateY: s(-FLOAT_LIFT) }, { scaleX: ringScale }, { scaleY: Animated.multiply(ringScale, 0.96) }],
            }]} />
          <Animated.View style={{
            position: 'absolute',
            left: ringCentre.x - s(90),
            top: ringCentre.y - s(90),
            width: s(180),
            height: s(180),
            borderRadius: s(90),
            borderWidth: s(6),
            borderColor: '#FFFFFF',
            opacity: flash,
            transform: [{ scale: flashScale }],
          }} />
          {animate && shards.map((shard, index) => {
            const size = s(shard.size);
            const distance = s(160);
            const travel = t.interpolate({ inputRange: [0.14, 0.5], outputRange: [0, 1], extrapolate: 'clamp' });
            return (
              <Animated.View key={index} style={{
                position: 'absolute',
                left: ringCentre.x - size / 2,
                top: ringCentre.y - size / 2,
                width: size,
                height: size * 0.6,
                borderRadius: size * 0.3,
                backgroundColor: shard.color,
                borderWidth: 1,
                borderColor: '#9A78C9',
                opacity: t.interpolate({ inputRange: [0.13, 0.15, 0.5, 0.58], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                transform: [
                  { translateX: Animated.multiply(travel, shard.x * distance) },
                  // Up first, then gravity pulls them down into the water.
                  { translateY: t.interpolate({ inputRange: [0.14, 0.3, 0.55], outputRange: [0, shard.y * distance, s(150)], extrapolate: 'clamp' }) },
                  { rotate: travel.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${index % 2 ? 260 : -260}deg`] }) },
                ],
              }} />
            );
          })}
          {animate && splash.map((dx, index) => {
            const size = s(index % 2 ? 14 : 18);
            return (
              <Animated.View key={index} style={{
                position: 'absolute',
                left: s(centreX) - size / 2,
                top: s(SURFACE) - size / 2,
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: '#FFFFFF',
                opacity: splashT.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.95, 0.9, 0] }),
                transform: [
                  { translateX: Animated.multiply(splashT, s(dx * 120)) },
                  { translateY: splashT.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, s(-90 - Math.abs(dx) * -30), s(10)] }) },
                ],
              }} />
            );
          })}
        </View>
      </View>

      {/* A wide anchor so the bubble sizes to its text instead of squeezing against the edge. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: s(centreX + 40), top: s(70), width: 400, alignItems: 'flex-start' }}>
        <Animated.View style={[styles.bubble, {
          paddingHorizontal: s(16),
          paddingVertical: s(9),
          borderRadius: s(22),
          opacity: bubbleIn.interpolate({ inputRange: [0, 0.3, 1.2], outputRange: [0, 1, 1] }),
          transformOrigin: 'left bottom',
          transform: [{ scale: bubbleIn }],
        }]}>
          <Text accessible={false} numberOfLines={1} style={[styles.bubbleText, { fontSize: Math.max(14, s(24)) }]}>Help! Help!</Text>
          <View style={[styles.tail, { left: s(10), bottom: s(-9), width: s(18), height: s(18) }]} />
        </Animated.View>
      </View>
    </>
  );
}

/** A bare arm reaching up out of the water, waving for help. Its lower end is hidden under the sea. */
function Arm({ side, x, scale, up, struggle }: {
  side: 'left' | 'right';
  x: number;
  scale: number;
  up: Animated.AnimatedInterpolation<number>;
  struggle: Animated.Value;
}) {
  const s = (value: number) => value * scale;
  const dir = side === 'left' ? -1 : 1;
  const length = 168;
  const width = 30;
  const shoulderX = x + dir * 92;
  const shoulderY = SURFACE + 30;
  // The arms wave out of step, like someone splashing to be seen.
  const wave = struggle.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: side === 'left' ? ['-18deg', '-44deg', '-18deg'] : ['44deg', '18deg', '44deg'],
  });
  const rise = up.interpolate({ inputRange: [0, 1], outputRange: [s(110), 0] });
  const stroke = Math.max(1.5, s(3));
  return (
    <Animated.View style={{
      position: 'absolute',
      left: s(shoulderX - width / 2),
      top: s(shoulderY - length),
      width: s(width),
      height: s(length),
      alignItems: 'center',
      transformOrigin: 'center bottom',
      transform: [{ translateY: rise }, { rotate: wave }],
    }}>
      <View style={[styles.limb, { position: 'absolute', top: s(28), bottom: 0, width: s(width - 4), borderRadius: s(13), borderWidth: stroke }]} />
      {/* Open hand: palm with a thumb sticking out to the side. */}
      <View style={[styles.limb, {
        position: 'absolute',
        top: s(14),
        [side === 'left' ? 'right' : 'left']: s(-8),
        width: s(14),
        height: s(22),
        borderRadius: s(7),
        borderWidth: stroke,
        transform: [{ rotate: `${dir * 38}deg` }],
      }]} />
      <View style={[styles.limb, { width: s(width + 8), height: s(width + 14), borderRadius: s(18), borderWidth: stroke }]} />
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
  limb: { backgroundColor: skin, borderColor: ink },
  bubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: ink,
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
