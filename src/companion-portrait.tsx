import { Image, StyleSheet, View } from 'react-native';

import type { Companion } from './hydration-scene';

const portraits = {
  female: require('../assets/hydration/layers/female-picker-portrait.png'),
  male: require('../assets/hydration/layers/male-picker-portrait.png'),
};

export function CompanionPortrait({ companion }: { companion: Companion }) {
  return (
    <View pointerEvents="none" style={styles.crop}>
      <Image
        accessible={false}
        source={portraits[companion]}
        fadeDuration={0}
        resizeMode="contain"
        style={styles.image}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  crop: {
    width: '100%',
    maxWidth: 132,
    aspectRatio: 298 / 244,
    borderRadius: 12,
    backgroundColor: '#E8DAEF',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
