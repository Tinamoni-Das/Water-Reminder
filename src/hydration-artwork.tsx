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

const beach = require('../assets/hydration/layers/beach.jpg');
// The painting is 744×1024; its painted shoreline foam sits at y≈452.
const beachArt = { width: 744, height: 1024, shore: 452 };
// The companion is drawn a little smaller than the stage so the beach has room to breathe.
const CHARACTER_SIZE = 0.86;

const palette = {
  sea: '#C4AAEE',
  seaFront: '#A68EE2',
  ripple: 'rgba(255, 255, 255, 0.38)',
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
      stiffness: 60,
      damping: 13,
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

  const swell = useLoop(motionEnabled, 4200);
  const scale = Math.min(stage.width / 466, stage.height / 570) * CHARACTER_SIZE;
  const ground = stage.y + stage.height * 0.95;

  // Anchor the painting to the left edge so the palm and umbrella stay in view on tall phones.
  const artWidth = Math.max(width, height * beachArt.width / beachArt.height);
  const artHeight = artWidth * beachArt.height / beachArt.width;
  const seaEdge = artHeight * beachArt.shore / beachArt.height;

  // The tide rolls in from the painted sea toward the viewer, reaches the toes at 25%,
  // and has covered the whole beach shortly after.
  const wash = swell.interpolate({ inputRange: cycle, outputRange: sine.map((s) => s * 4 * scale) });
  const shore = Animated.add(level.interpolate({
    inputRange: [0, 0.25, 0.36, 1],
    outputRange: [seaEdge, ground + 8 * scale, height + 40 * scale, height + 40 * scale],
    extrapolate: 'clamp',
  }), wash);
  // Once the tide is around the companion, the water deepens: waist at 50%, floating at the goal.
  const depth = Animated.add(level.interpolate({
    inputRange: [0, 0.25, 0.5, 1],
    outputRange: [ground - 4 * scale, ground - 14 * scale, ground - 150 * scale, ground - 192 * scale],
    extrapolate: 'clamp',
  }), Animated.multiply(wash, 0.6));
  // The painting already has its own shoreline, so the moving foam only appears once the tide moves.
  const foamBehind = level.interpolate({ inputRange: [0, 0.04], outputRange: [0, 1], extrapolate: 'clamp' });
  const foamInFront = level.interpolate({ inputRange: [0, 0.21, 0.25, 1], outputRange: [0, 0, 1, 1], extrapolate: 'clamp' });

  const character = {
    position: 'absolute' as const,
    left: stage.x + stage.width / 2 - 174 * scale,
    top: ground - 524 * scale,
    width: 348 * scale,
    height: 540 * scale,
  };

  return (
    <>
      <Image
        accessible={false}
        source={beach}
        fadeDuration={0}
        resizeMode="stretch"
        style={{ position: 'absolute', left: 0, top: 0, width: artWidth, height: artHeight }}
      />
      <ShoreMask shore={shore} height={height}>
        <View style={[styles.fill, { top: seaEdge - 8 * scale, backgroundColor: palette.sea }]} />
        <Ripples top={seaEdge} height={height} width={width} scale={scale} motionEnabled={motionEnabled} />
      </ShoreMask>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: foamBehind }]}>
        <Foam shore={shore} width={width} scale={scale} motionEnabled={motionEnabled} />
      </Animated.View>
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
      <ShoreMask shore={shore} height={height}>
        <Wave width={width} height={height} scale={scale} top={depth} motionEnabled={motionEnabled} />
      </ShoreMask>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: foamInFront }]}>
        <Foam shore={shore} width={width} scale={scale} motionEnabled={motionEnabled} />
      </Animated.View>
    </>
  );
}

/**
 * Clips its children to everything above the moving shoreline. The outer view slides so its
 * bottom edge sits on the shore; the inner view slides back so children keep screen coordinates.
 */
function ShoreMask({ shore, height, children }: {
  shore: Animated.AnimatedAddition;
  height: number;
  children: ReactNode;
}) {
  const shift = Animated.subtract(shore, height);
  return (
    <Animated.View style={[styles.mask, { height, transform: [{ translateY: shift }] }]}>
      <Animated.View style={[styles.mask, { height, transform: [{ translateY: Animated.multiply(shift, -1) }] }]}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/** The frothy leading edge of the tide: a drifting row of white circles centred on the shoreline. */
function Foam({ shore, width, scale, motionEnabled }: {
  shore: Animated.AnimatedAddition;
  width: number;
  scale: number;
  motionEnabled: boolean;
}) {
  const diameter = 17 * scale;
  const spacing = diameter * 0.7;
  const drift = useLoop(motionEnabled, 3000);
  const count = Math.ceil(width / spacing) + 4;
  return (
    <Animated.View style={[styles.mask, { height: diameter, overflow: 'visible', transform: [{ translateY: Animated.subtract(shore, diameter / 2) }] }]}>
      <Animated.View style={{
        position: 'absolute',
        top: 0,
        left: -spacing * 2,
        width: count * spacing,
        height: diameter,
        transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [-spacing, 0] }) }],
      }}>
        {Array.from({ length: count }, (_, index) => {
          const size = diameter * (index % 3 ? 1 : 0.8);
          return (
            <View key={index} style={{
              position: 'absolute',
              left: index * spacing,
              top: index % 2 ? diameter * 0.18 : 0,
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: palette.foam,
              opacity: index % 2 ? 0.85 : 1,
            }} />
          );
        })}
      </Animated.View>
    </Animated.View>
  );
}

/** Faint drifting glints that show once the tide covers that part of the beach. */
function Ripples({ top, height, width, scale, motionEnabled }: {
  top: number;
  height: number;
  width: number;
  scale: number;
  motionEnabled: boolean;
}) {
  const gap = 96 * scale;
  const drift = useLoop(motionEnabled, 7000);
  const rows = 5;
  const count = Math.ceil(width / gap) + 3;
  return (
    <Animated.View style={{
      position: 'absolute',
      top: 0,
      left: -gap,
      width: count * gap,
      height,
      transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -gap] }) }],
    }}>
      {Array.from({ length: rows }, (_, row) => Array.from({ length: count }, (_, index) => (
        <View key={`${row}:${index}`} style={{
          position: 'absolute',
          left: index * gap + (row % 2) * gap / 2,
          top: top + (height - top) * (row + 0.6) / rows,
          width: (28 + row * 8) * scale,
          height: 3 * scale,
          borderRadius: 2 * scale,
          backgroundColor: palette.ripple,
        }} />
      )))}
    </Animated.View>
  );
}

/**
 * The water in front of the companion. Its top edge is a row of overlapping circles that drifts
 * by exactly one spacing per loop, so the motion repeats without a visible seam.
 */
function Wave({ width, height, scale, top, motionEnabled }: {
  width: number;
  height: number;
  scale: number;
  top: Animated.AnimatedAddition;
  motionEnabled: boolean;
}) {
  const diameter = 34 * scale;
  const spacing = diameter * 0.74;
  const drift = useLoop(motionEnabled, 2600);
  const count = Math.ceil(width / spacing) + 4;
  const cap = diameter * 0.3;

  return (
    <Animated.View
      needsOffscreenAlphaCompositing
      style={[styles.mask, {
        height: height + diameter,
        overflow: 'visible',
        opacity: 0.58,
        transform: [{ translateY: top }],
      }]}
    >
      <Animated.View style={{
        position: 'absolute',
        top: 0,
        left: -spacing * 2,
        width: count * spacing,
        height: height + diameter,
        transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -spacing] }) }],
      }}>
        {Array.from({ length: count }, (_, index) => (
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
            backgroundColor: palette.seaFront,
          }]} />
        ))}
        <View style={[styles.fill, { top: diameter / 2 - cap, backgroundColor: palette.seaFront }]} />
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
    backgroundColor: '#F6DDC3',
  },
  fillImage: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  mask: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
  },
  crest: {
    position: 'absolute',
  },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
