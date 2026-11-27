import type { ImageSourcePropType } from 'react-native';

import type { Companion } from './hydration-scene';

type Bounds = { x: number; y: number; width: number; height: number };
export type Sprite = Bounds & { source: ImageSourcePropType };

type CompanionLayers = {
  head: Sprite;
  relaxedHead: Sprite;
  face: Bounds;
  expressions: { dry?: ImageSourcePropType; toes: ImageSourcePropType; waist: ImageSourcePropType };
  standingBody: Sprite;
  legs: Sprite;
  ringBody: Sprite;
};

// Bounds register the transparent sprites to the same space as the standing feet.
const face = { x: 126, y: 81, width: 91, height: 76 };
const standingBody = { x: 38, y: 164, width: 268, height: 362 };
const legs = { x: 88, y: 348, width: 174, height: 178 };
const ringBody = { x: 47, y: 164, width: 249, height: 149 };

export const companionLayers: Record<Companion, CompanionLayers> = {
  female: {
    head: { source: require('../assets/hydration/layers/female-head.png'), x: 63, y: 20, width: 216, height: 208 },
    relaxedHead: { source: require('../assets/hydration/layers/female-goal-head.png'), x: 17, y: 16, width: 253.44, height: 202.4 },
    face,
    expressions: {
      toes: require('../assets/hydration/layers/female-surprise.png'),
      waist: require('../assets/hydration/layers/female-smile.png'),
    },
    standingBody: { ...standingBody, source: require('../assets/hydration/layers/female-body.png') },
    legs: { ...legs, source: require('../assets/hydration/layers/female-legs.png') },
    ringBody: { ...ringBody, source: require('../assets/hydration/layers/female-ring-body.png') },
  },
  male: {
    head: { source: require('../assets/hydration/layers/male-head.png'), x: 86, y: 11, width: 169, height: 161 },
    relaxedHead: { source: require('../assets/hydration/layers/male-goal-head.png'), x: 38, y: 23, width: 253.44, height: 202.4 },
    face,
    expressions: {
      toes: require('../assets/hydration/layers/male-surprise.png'),
      waist: require('../assets/hydration/layers/male-smile.png'),
    },
    standingBody: { ...standingBody, source: require('../assets/hydration/layers/male-body.png') },
    legs: { ...legs, source: require('../assets/hydration/layers/male-legs.png') },
    ringBody: { ...ringBody, source: require('../assets/hydration/layers/male-ring-body.png') },
  },
};
