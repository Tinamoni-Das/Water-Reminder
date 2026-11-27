import { type ReactNode, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  type LayoutRectangle,
  Platform,
  StyleSheet,
  View,
} from 'react-native';

import { companionLayers, type Sprite } from './hydration-character-art';
import { HydrationFloat, swimRing as ring } from './hydration-float';
import { type Companion, hydrationPose } from './hydration-scene';

type Pose = ReturnType<typeof hydrationPose>;

const nativeDriver = Platform.OS !== 'web';
const shadow = { source: require('../assets/hydration/layers/sand-shadow.png'), x: 48, y: 502, width: 250, height: 34 };

const palette = {
  sky: '#E6D8FA',
  skyLow: '#EEDCF6',
  skyHorizon: '#F5E3F1',
  sun: '#FBEDF4',
  sea: '#BCA5EE',
  seaLight: '#D4C3F5',
  wetSand: '#EFD2B6',
  sand: '#F7E2CA',
  backWater: '#B39AEC',
  frontWater: '#9F82E2',
  foam: '#FFFFFF',
};

// One sine cycle sampled for Animated.interpolate, shared by the idle loops.
const cycle = Array.from({ length: 17 }, (_, step) => step / 16);
const sine = cycle.map((phase) => Math.sin(phase * 2 * Math.PI));

export function HydrationArtwork({ total, goal, companion, animateEntry, stage }: {
  total: number | undefined;
  goal: number;
  companion: Companion;
  animateEntry: boolean;
  stage: LayoutRectangle | undefined;
}) {
  const [size, setSize] = useState<{ width: number; height: number }>();
  const motionEnabled = useMotionEnabled();
  const ready = stage && stage.height > 0 && size && size.height > 0;

  return (
    <View
      pointerEvents="none"
      style={styles.viewport}
      onLayout={({ nativeEvent }) => setSize({ width: nativeEvent.layout.width, height: nativeEvent.layout.height })}
    >
      {ready && (
        <BeachStage
          total={total}
          goal={goal}
          companion={companion}
          stage={stage}
          width={size.width}
          height={size.height}
          animate={animateEntry && motionEnabled}
          motionEnabled={motionEnabled}
        />
      )}
    </View>
  );
}

function BeachStage({ total, goal, companion, stage, width, height, animate, motionEnabled }: {
  total: number | undefined;
  goal: number;
  companion: Companion;
  stage: LayoutRectangle;
  width: number;
  height: number;
  animate: boolean;
  motionEnabled: boolean;
}) {
  const fraction = total === undefined ? 0 : Math.min(total / goal, 1);
  const pose = total === undefined ? 'dry' : hydrationPose(total, goal);

  // Track pose and total changes during render so each one can trigger a single reaction.
  const [seen, setSeen] = useState({ pose, total, companion, pops: 0, splashes: 0 });
  if (pose !== seen.pose || total !== seen.total || companion !== seen.companion) {
    const sameScene = companion === seen.companion && seen.total !== undefined && total !== undefined;
    setSeen({
      pose,
      total,
      companion,
      pops: sameScene && animate && pose !== seen.pose ? seen.pops + 1 : seen.pops,
      splashes: sameScene && animate && total > seen.total! ? seen.splashes + 1 : seen.splashes,
    });
  }

  const [level] = useState(() => new Animated.Value(fraction));
  useEffect(() => {
    if (!animate) {
      level.setValue(fraction);
      return;
    }
    const rise = Animated.spring(level, {
      toValue: fraction,
      stiffness: 70,
      damping: 11,
      mass: 1,
      isInteraction: false,
      useNativeDriver: nativeDriver,
    });
    rise.start();
    return () => rise.stop();
  }, [animate, fraction, level]);

  const [squash] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (seen.splashes === 0) return;
    const bounce = Animated.sequence([
      Animated.timing(squash, { toValue: 1, duration: 90, easing: Easing.out(Easing.quad), isInteraction: false, useNativeDriver: nativeDriver }),
      Animated.spring(squash, { toValue: 0, stiffness: 260, damping: 9, isInteraction: false, useNativeDriver: nativeDriver }),
    ]);
    bounce.start();
    return () => bounce.stop();
  }, [seen.splashes, squash]);

  const swell = useLoop(motionEnabled, 4800);
  const scale = Math.min(stage.width / 466, stage.height / 570);
  const ground = stage.y + stage.height * 0.95;
  const horizon = height * 0.412;

  // The water line climbs from below the screen to the toes, the waist, then floats the ring.
  const waterLine = (offset: number) => level.interpolate({
    inputRange: [0, 0.25, 0.5, 1],
    outputRange: [height + 40 * scale, ground - 12 * scale, ground - 150 * scale, ground - 192 * scale].map((y) => y + offset),
    extrapolate: 'clamp',
  });
  const bob = swell.interpolate({ inputRange: cycle, outputRange: sine.map((s) => s * 3 * scale) });

  const character = {
    position: 'absolute' as const,
    left: stage.x + stage.width / 2 - 174 * scale,
    top: ground - 524 * scale,
    width: 348 * scale,
    height: 540 * scale,
  };

  return (
    <>
      <Backdrop width={width} height={height} horizon={horizon} scale={scale} />
      <Wave
        tone="back"
        width={width}
        height={height}
        scale={scale}
        top={Animated.add(waterLine(-7 * scale), Animated.multiply(bob, -1))}
        motionEnabled={motionEnabled}
      />
      <Animated.View style={[character, {
        transformOrigin: 'center bottom',
        transform: [
          { translateY: squash.interpolate({ inputRange: [0, 1], outputRange: [0, 5 * scale] }) },
          { scaleY: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) },
          { scaleX: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) },
        ],
      }]}>
        <PosePop key={`${companion}:${pose}:${seen.pops}`} pop={seen.pops > 0 && animate} lift={pose === 'floating' ? 34 * scale : 8 * scale}>
          {pose === 'floating'
            ? <HydrationFloat companion={companion} scale={scale} motionEnabled={motionEnabled} />
            : <StandingCompanion companion={companion} pose={pose} scale={scale} />}
        </PosePop>
      </Animated.View>
      <Wave
        tone="front"
        width={width}
        height={height}
        scale={scale}
        top={Animated.add(waterLine(0), bob)}
        motionEnabled={motionEnabled}
      />
    </>
  );
}

/** Flat paper-cutout bands: sky, sun, a strip of sea and the sand. */
function Backdrop({ width, height, horizon, scale }: { width: number; height: number; horizon: number; scale: number }) {
  const sun = 78 * scale;
  const seaDepth = 24 * scale;
  return (
    <>
      <View style={[styles.band, { top: 0, height: horizon, backgroundColor: palette.sky }]} />
      <View style={[styles.band, { top: horizon - 92 * scale, height: 92 * scale, backgroundColor: palette.skyLow }]} />
      <View style={[styles.band, { top: horizon - 38 * scale, height: 38 * scale, backgroundColor: palette.skyHorizon }]} />
      <View style={{
        position: 'absolute',
        left: width * 0.72,
        top: horizon - 150 * scale,
        width: sun,
        height: sun,
        borderRadius: sun / 2,
        backgroundColor: palette.sun,
      }} />
      <View style={[styles.band, { top: horizon, height: seaDepth, backgroundColor: palette.sea }]} />
      <View style={[styles.band, { top: horizon + seaDepth * 0.35, height: 3 * scale, backgroundColor: palette.seaLight }]} />
      <View style={[styles.band, { top: horizon + seaDepth, height: height - horizon - seaDepth, backgroundColor: palette.sand }]} />
      <View style={[styles.band, { top: horizon + seaDepth, height: 9 * scale, backgroundColor: palette.wetSand }]} />
    </>
  );
}

/**
 * A body of water whose top edge is a row of overlapping circles. The row drifts by exactly
 * one circle spacing per loop, so the motion repeats without a visible seam.
 */
function Wave({ tone, width, height, scale, top, motionEnabled }: {
  tone: 'back' | 'front';
  width: number;
  height: number;
  scale: number;
  top: Animated.AnimatedAddition;
  motionEnabled: boolean;
}) {
  const front = tone === 'front';
  const diameter = (front ? 38 : 30) * scale;
  const spacing = diameter * 0.74;
  const drift = useLoop(motionEnabled, front ? 2600 : 3800);
  const count = Math.ceil(width / spacing) + 4;
  const rowWidth = count * spacing;
  const color = front ? palette.frontWater : palette.backWater;
  const cap = diameter * 0.3;

  return (
    <Animated.View
      needsOffscreenAlphaCompositing={front}
      style={[styles.wave, {
        height: height + diameter,
        opacity: front ? 0.6 : 1,
        transform: [{ translateY: top }],
      }]}
    >
      <Animated.View style={{
        position: 'absolute',
        top: 0,
        left: -spacing * 2,
        width: rowWidth,
        height: height + diameter,
        transform: [{
          translateX: drift.interpolate({
            inputRange: [0, 1],
            outputRange: front ? [0, -spacing] : [-spacing, 0],
          }),
        }],
      }}>
        {front && Array.from({ length: count }, (_, index) => (
          <View key={`foam${index}`} style={[styles.crest, {
            left: index * spacing,
            top: -cap - 3 * scale,
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            backgroundColor: palette.foam,
          }]} />
        ))}
        {Array.from({ length: count }, (_, index) => (
          <View key={index} style={[styles.crest, {
            left: index * spacing,
            top: -cap,
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            backgroundColor: color,
          }]} />
        ))}
        <View style={[styles.waterBody, { top: diameter / 2 - cap, backgroundColor: color }]} />
      </Animated.View>
    </Animated.View>
  );
}

/** Swaps poses on a squash-and-stretch pop so the cut between drawings reads as motion. */
function PosePop({ pop, lift, children }: { pop: boolean; lift: number; children: ReactNode }) {
  const [progress] = useState(() => new Animated.Value(pop ? 0 : 1));
  useEffect(() => {
    if (!pop) return;
    const spring = Animated.spring(progress, {
      toValue: 1,
      stiffness: 220,
      damping: 12,
      isInteraction: false,
      useNativeDriver: nativeDriver,
    });
    spring.start();
    return () => spring.stop();
  }, [pop, progress]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, {
      transformOrigin: 'center bottom',
      transform: [
        { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [lift, 0] }) },
        { scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [1.07, 1] }) },
        { scaleY: progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
      ],
    }]}>
      {children}
    </Animated.View>
  );
}

function StandingCompanion({ companion, pose, scale }: {
  companion: Companion;
  pose: Exclude<Pose, 'floating'>;
  scale: number;
}) {
  const art = companionLayers[companion];
  const { head, face } = art;
  const expression = pose === 'dry' ? undefined : art.expressions[pose];
  const waistTop = 296;
  const waistLeft = 105;

  return (
    <>
      {pose === 'dry' && <SpriteImage sprite={shadow} scale={scale} />}
      <View style={{ position: 'absolute', ...spriteBounds(head, scale) }}>
        <Image accessible={false} source={head.source} fadeDuration={0} resizeMode="stretch" style={styles.fillImage} />
        {expression && (
          <SpriteImage sprite={{ ...face, x: face.x - head.x, y: face.y - head.y, source: expression }} scale={scale} />
        )}
      </View>
      {pose === 'waist' ? (
        <>
          <View style={{
            position: 'absolute',
            left: waistLeft * scale,
            top: waistTop * scale,
            width: 136 * scale,
            height: (art.legs.y - waistTop) * scale,
            overflow: 'hidden',
          }}>
            {/* Continue the swimwear behind the ring's transparent opening. */}
            <SpriteImage sprite={{ ...art.standingBody, x: art.standingBody.x - waistLeft, y: art.standingBody.y - waistTop }} scale={scale} />
          </View>
          <SpriteImage sprite={art.legs} scale={scale} />
          <SpriteImage sprite={ring} scale={scale} />
          <SpriteImage sprite={art.ringBody} scale={scale} />
        </>
      ) : (
        <SpriteImage sprite={art.standingBody} scale={scale} />
      )}
    </>
  );
}

function spriteBounds(sprite: Sprite, scale: number) {
  return { left: sprite.x * scale, top: sprite.y * scale, width: sprite.width * scale, height: sprite.height * scale };
}

function SpriteImage({ sprite, scale }: { sprite: Sprite; scale: number }) {
  return (
    <Image accessible={false} source={sprite.source} fadeDuration={0} resizeMode="stretch"
      style={{ position: 'absolute', ...spriteBounds(sprite, scale) }} />
  );
}

/** A 0→1 value that repeats forever while motion is allowed, and rests at 0 otherwise. */
function useLoop(enabled: boolean, duration: number) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!enabled) {
      value.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(value, {
      toValue: 1,
      duration,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: nativeDriver,
    }));
    loop.start();
    return () => loop.stop();
  }, [duration, enabled, value]);
  return value;
}

function useMotionEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) => {
      receivedChange = true;
      setEnabled(!reduced);
    });
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (active && !receivedChange) setEnabled(!reduced);
    }, () => { /* Keep motion off when the preference is unavailable. */ });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

const styles = StyleSheet.create({
  viewport: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    backgroundColor: palette.sand,
  },
  fillImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  wave: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  crest: {
    position: 'absolute',
  },
  waterBody: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
