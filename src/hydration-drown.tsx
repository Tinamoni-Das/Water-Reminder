import { useEffect, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Platform, StyleSheet, Text, View } from 'react-native';

import { companionLayers, type Sprite } from './hydration-character-art';
import { seatedLayout } from './hydration-float';
import type { Companion } from './hydration-scene';

const nativeDriver = Platform.OS !== 'web';
const ripple = require('../assets/hydration/layers/goal-ripple.png');
const skin = '#FCBA8A';
const ink = '#4B235D';

/** Length of the whole flood scene, from the first scare to calling for help. */
export const FLOOD_MS = 5200;

// Laid out in the companion's 348×540 box. The flooded sea normally sits at y≈332.
const SURFACE = 332;
// Where the water settles after the flood (it stays higher than before).
const SETTLED = -60;
const FINAL_SURFACE = SURFACE + SETTLED;
// How far the standing head sits below its usual place so only the face is above the water.
const SINK = 150 + SETTLED;
// The floating pose is drawn lifted by this much, so the scene starts exactly where it left off.
const FLOAT_LIFT = 34;
// Extra room above and beside the box so the waterline clip doesn't cut off arms or shards.
const PAD_X = 220;
const PAD_TOP = 360;

// Moments in the scene, as fractions of FLOOD_MS.
const SHOCK = 0.06;
const BURST = 0.66;

// Water level over the scene (negative = higher): two surges, a third big one that bursts the
// ring, then it settles a little above where it started.
const floodStops = {
  inputRange: [0, 0.14, 0.2, 0.26, 0.36, 0.42, 0.48, 0.58, 0.64, 0.68, 0.8, 1],
  outputRange: [0, 0, -55, -45, -45, -102, -92, -92, -142, -142, SETTLED, SETTLED],
};
// The ring floats up with the water, but not as fast, so the sea climbs up the companion.
const liftStops = {
  inputRange: [0, 0.14, 0.2, 0.26, 0.36, 0.42, 0.48, 0.58, 0.64, BURST],
  outputRange: [0, 0, -30, -25, -25, -58, -52, -52, -80, -80],
};

/** The flood's water level in screen points, for the sea drawn in front of the companion. */
export function floodOffset(t: Animated.Value, scale: number) {
  return t.interpolate({ inputRange: floodStops.inputRange, outputRange: floodStops.outputRange.map((y) => y * scale), extrapolate: 'clamp' });
}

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
const splash = [-1, -0.6, -0.25, 0.25, 0.6, 1];

/**
 * Past the daily limit the beach floods. The resting companion startles awake, the sea surges up
 * once, then again, and on the third surge the swim ring bursts and they go under. They come back
 * up chin-deep, frightened and waving for help. `t` runs 0→1 over FLOOD_MS (or rests at 1).
 * Everything below the waterline is clipped so the companion looks properly submerged.
 */
export function HydrationDrown({ companion, scale, t, animate, motionEnabled }: {
  companion: Companion;
  scale: number;
  t: Animated.Value;
  animate: boolean;
  motionEnabled: boolean;
}) {
  const struggle = useLoop(motionEnabled, 1000);
  const shiver = useLoop(motionEnabled, 260);
  const s = (value: number) => value * scale;
  const seated = seatedLayout(companion, scale);
  const { head, face, expressions } = companionLayers[companion];
  const centreX = head.x + head.width / 2;
  const water = floodOffset(t, scale);
  const ringCentre = {
    x: seated.ringBox.left + seated.ringBox.width / 2,
    y: seated.ringBox.top + seated.ringBox.height / 2 + s(-FLOAT_LIFT - 80),
  };

  // The startle: the relaxed face turns to shock, with a little hop and a "!".
  const relaxedShown = t.interpolate({ inputRange: [SHOCK, SHOCK + 0.001], outputRange: [1, 0], extrapolate: 'clamp' });
  const shockedShown = t.interpolate({ inputRange: [SHOCK, SHOCK + 0.001], outputRange: [0, 1], extrapolate: 'clamp' });
  const hop = t.interpolate({ inputRange: [SHOCK, SHOCK + 0.03, SHOCK + 0.07], outputRange: [0, s(-16), 0], extrapolate: 'clamp' });
  const alarm = t.interpolate({ inputRange: [SHOCK, SHOCK + 0.03, 0.5, 0.56], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' });
  const alarmScale = t.interpolate({ inputRange: [SHOCK, SHOCK + 0.03, SHOCK + 0.05], outputRange: [0.2, 1.25, 1], extrapolate: 'clamp' });

  // In the ring: rides the surges, trembling more with each one, then drops in when it bursts.
  const seatedY = Animated.add(hop, t.interpolate({
    inputRange: [...liftStops.inputRange, BURST + 0.03, BURST + 0.12],
    outputRange: [...liftStops.outputRange, -92, 300].map((y) => s(y - FLOAT_LIFT)),
    extrapolate: 'clamp',
  }));
  const fear = t.interpolate({ inputRange: [SHOCK, 0.2, 0.42, 0.62], outputRange: [0, 0.4, 0.7, 1], extrapolate: 'clamp' });
  const tremble = Animated.multiply(shiver.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-1, 1, -1] }), fear)
    .interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] });
  const seatedShown = t.interpolate({ inputRange: [BURST + 0.11, BURST + 0.12], outputRange: [1, 0], extrapolate: 'clamp' });

  // The ring strains with every surge, and bursts on the third.
  const strain = t.interpolate({
    inputRange: [0, 0.18, 0.22, 0.4, 0.44, 0.6, 0.63, BURST],
    outputRange: [1, 1, 1.06, 1.02, 1.1, 1.06, 1.16, 1.2],
    extrapolate: 'clamp',
  });
  const ringShown = t.interpolate({ inputRange: [BURST, BURST + 0.02], outputRange: [1, 0], extrapolate: 'clamp' });
  const flash = t.interpolate({ inputRange: [BURST - 0.005, BURST + 0.01, BURST + 0.08], outputRange: [0, 1, 0], extrapolate: 'clamp' });
  const flashScale = t.interpolate({ inputRange: [BURST, BURST + 0.08], outputRange: [0.4, 1.7], extrapolate: 'clamp' });
  const splashT = t.interpolate({ inputRange: [BURST + 0.08, BURST + 0.2], outputRange: [0, 1], extrapolate: 'clamp' });

  // Back up: chin-deep, terrified, arms waving.
  const rise = t.interpolate({ inputRange: [0.8, 0.88, 0.92, 0.95], outputRange: [s(190), s(-14), s(6), 0], extrapolate: 'clamp' });
  const panicShown = t.interpolate({ inputRange: [0.79, 0.8], outputRange: [0, 1], extrapolate: 'clamp' });
  const bob = struggle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, s(-8), 0, s(4), 0] });
  const shake = struggle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-5deg', '0deg', '5deg', '0deg'] });
  const armsUp = t.interpolate({ inputRange: [0.86, 0.96], outputRange: [0, 1], extrapolate: 'clamp' });
  const bubbleIn = t.interpolate({ inputRange: [0.94, 0.98, 1], outputRange: [0, 1.12, 1], extrapolate: 'clamp' });

  // The standing head with a shocked face, placed over the relaxed head while still in the ring.
  const relaxed = seated.head;
  const shockedHead = {
    left: relaxed.left + (relaxed.width - s(head.width)) / 2,
    top: relaxed.top + (relaxed.height - s(head.height)) / 2 - s(6),
  };
  const shockedFace = <ShockedHead head={head} face={face} expression={expressions.toes} scale={scale} />;

  return (
    <>
      <Animated.Image accessible={false} source={ripple} fadeDuration={0} resizeMode="stretch"
        style={{ position: 'absolute', left: s(10), top: s(SURFACE - 22), width: s(330), height: s(50), transform: [{ translateY: water }] }} />

      {/* Cut off at the moving waterline: the outer view's bottom edge rides the water, the inner one stays put. */}
      <Animated.View style={{
        position: 'absolute',
        overflow: 'hidden',
        left: s(-PAD_X),
        top: s(-PAD_TOP),
        width: s(348 + PAD_X * 2),
        height: s(PAD_TOP + SURFACE + 3),
        transform: [{ translateY: water }],
      }}>
        <Animated.View style={{
          position: 'absolute',
          left: s(PAD_X),
          top: s(PAD_TOP),
          width: s(348),
          height: s(540),
          transform: [{ translateY: Animated.multiply(water, -1) }],
        }}>
          {/* In the ring. */}
          <Animated.View style={[StyleSheet.absoluteFill, {
            opacity: seatedShown,
            transformOrigin: 'center bottom',
            transform: [{ translateY: seatedY }, { rotate: tremble }],
          }]}>
            <Image accessible={false} source={seated.art.body} fadeDuration={0} resizeMode="stretch" style={seated.body} />
            <Animated.Image accessible={false} source={seated.art.ring} fadeDuration={0} resizeMode="stretch"
              style={[seated.ringBox, { opacity: ringShown, transform: [{ scaleX: strain }, { scaleY: strain }] }]} />
            <Animated.Image accessible={false} source={companionLayers[companion].relaxedHead.source} fadeDuration={0} resizeMode="stretch"
              style={[relaxed, { opacity: relaxedShown }]} />
            <Animated.View style={{ position: 'absolute', ...shockedHead, width: s(head.width), height: s(head.height), opacity: shockedShown }}>
              {shockedFace}
            </Animated.View>
            <Animated.View style={[styles.alarm, {
              left: shockedHead.left - s(30),
              top: shockedHead.top + s(10),
              width: s(46),
              height: s(46),
              borderRadius: s(23),
              opacity: alarm,
              transform: [{ scale: alarmScale }],
            }]}>
              <Text accessible={false} style={[styles.alarmText, { fontSize: Math.max(16, s(32)) }]}>!</Text>
            </Animated.View>
          </Animated.View>

          {/* Back up after going under. */}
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
              {shockedFace}
            </Animated.View>
          </Animated.View>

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
            const travel = t.interpolate({ inputRange: [BURST, BURST + 0.16], outputRange: [0, 1], extrapolate: 'clamp' });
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
                opacity: t.interpolate({ inputRange: [BURST - 0.005, BURST + 0.005, BURST + 0.16, BURST + 0.2], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                transform: [
                  { translateX: Animated.multiply(travel, shard.x * distance) },
                  { translateY: t.interpolate({ inputRange: [BURST, BURST + 0.07, BURST + 0.18], outputRange: [0, shard.y * distance, s(150)], extrapolate: 'clamp' }) },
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
                top: s(FINAL_SURFACE) - size / 2,
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: '#FFFFFF',
                opacity: splashT.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 0.95, 0.9, 0] }),
                transform: [
                  { translateX: Animated.multiply(splashT, s(dx * 120)) },
                  { translateY: splashT.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, s(-90 + Math.abs(dx) * 30), s(10)] }) },
                ],
              }} />
            );
          })}
        </Animated.View>
      </Animated.View>

      {/* A wide anchor so the bubble sizes to its text instead of squeezing against the edge. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: s(centreX + 40), top: s(10), width: 400, alignItems: 'flex-start' }}>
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

/** The upright head with the wide-eyed, open-mouthed face, filling its parent. */
function ShockedHead({ head, face, expression, scale }: {
  head: Sprite;
  face: { x: number; y: number; width: number; height: number };
  expression: ImageSourcePropType;
  scale: number;
}) {
  return (
    <>
      <Image accessible={false} source={head.source} fadeDuration={0} resizeMode="stretch" style={styles.fill} />
      <Image accessible={false} source={expression} fadeDuration={0} resizeMode="stretch"
        style={{ position: 'absolute', left: (face.x - head.x) * scale, top: (face.y - head.y) * scale, width: face.width * scale, height: face.height * scale }} />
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
  const shoulderY = FINAL_SURFACE + 30;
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
  alarm: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C62C3F',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  alarmText: { color: '#FFFFFF', fontWeight: '900' },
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
