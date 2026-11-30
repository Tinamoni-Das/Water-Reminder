import { useState } from 'react';
import {
  type LayoutRectangle,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppTabs } from './src/app-tabs';
import { DrinkButtons } from './src/drink-buttons';
import { DrinkSizesSheet } from './src/drink-sizes-sheet';
import { HydrationArtwork } from './src/hydration-artwork';
import { formatWaterAmount } from './src/hydration-preferences';
import { useHydrationData } from './src/hydration-provider';
import { companionForProfile } from './src/profile';
import { UndoToast } from './src/undo-toast';
import { DAILY_LIMIT_ML } from './src/hydration-scene';
import { OverLimitWarning } from './src/over-limit-warning';

export default function App() {
  const {
    total, goalMl, unit, preferences, preferencesError, animatePoseEntry, error,
    addWater, lastAdded, undoCount, undoWater, coolingDown, vesselSizes, updateVesselSizes,
  } = useHydrationData();
  const [editingSizes, setEditingSizes] = useState(false);
  const [artworkStage, setArtworkStage] = useState<LayoutRectangle>();
  const companion = companionForProfile(preferences?.profile);
  const remaining = total === undefined ? undefined : Math.max(goalMl - total, 0);
  const overLimit = total !== undefined && total > DAILY_LIMIT_ML;
  const remainingLabel = remaining === undefined ? '-' : `${formatWaterAmount(remaining, unit)} remaining`;

  return (
    <View style={styles.background}>
      {(preferences || preferencesError) && (
        <HydrationArtwork
          total={total}
          goal={goalMl}
          companion={companion}
          animateEntry={animatePoseEntry}
          stage={artworkStage}
        />
      )}
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topDisplay}>
          <View>
            <Text accessibilityLiveRegion="polite" style={styles.intakeValue}>
              {total === undefined ? '-' : formatWaterAmount(total, unit)}
            </Text>
            <Text style={styles.remainingValue}>
              {overLimit ? 'Over your daily limit' : remaining === 0 ? 'Goal reached' : remainingLabel}
            </Text>
            <Text style={styles.goalValue}>Goal: {formatWaterAmount(goalMl, unit)}</Text>
            {error && (
              <Text accessibilityLiveRegion="polite" style={styles.errorText}>{error}</Text>
            )}
          </View>
        </View>
        <View
          pointerEvents="none"
          style={styles.artworkStage}
          onLayout={({ nativeEvent }) => setArtworkStage(nativeEvent.layout)}
        />
        <View style={styles.bottomArea}>
          <Text accessibilityRole="header" style={styles.drinkHeading}>Add a drink</Text>
          <DrinkButtons
            sizes={vesselSizes}
            unit={unit}
            coolingDown={coolingDown}
            onAdd={(vessel) => void addWater(vessel)}
            onEdit={() => setEditingSizes(true)}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit drink sizes"
            disabled={!vesselSizes}
            hitSlop={6}
            onPress={() => setEditingSizes(true)}
            style={({ pressed }) => [styles.editSizes, pressed && styles.editPressed]}
          >
            <Text accessible={false} style={styles.editIcon}>✎</Text>
            <Text style={styles.editText}>Edit drink sizes</Text>
          </Pressable>
          <AppTabs selected="hydration" />
        </View>
        {overLimit && <OverLimitWarning unit={unit} top={(artworkStage?.y ?? 0) + 62} />}
        <UndoToast
          drink={lastAdded}
          count={undoCount}
          unit={unit}
          top={(artworkStage?.y ?? 0) + 6}
          persist={overLimit}
          onUndo={() => void undoWater()}
        />
      </SafeAreaView>
      {editingSizes && vesselSizes && (
        <DrinkSizesSheet
          sizes={vesselSizes}
          unit={unit}
          onSave={updateVesselSizes}
          onClose={() => setEditingSizes(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#E9DDF7',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    justifyContent: 'space-between',
  },
  topDisplay: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 249, 245, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(75, 35, 93, 0.12)',
  },
  intakeValue: {
    color: '#4B235D',
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  remainingValue: {
    marginTop: 2,
    color: '#5E3D67',
    fontSize: 17,
    fontWeight: '600',
  },
  goalValue: {
    marginTop: 7,
    color: '#765781',
    fontSize: 15,
    fontWeight: '500',
  },
  errorText: {
    marginTop: 7,
    color: '#8E3546',
    fontSize: 13,
  },
  artworkStage: {
    flex: 1,
  },
  bottomArea: {
    alignItems: 'center',
    paddingTop: 14,
  },
  drinkHeading: {
    marginBottom: 10,
    color: '#4B235D',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    textShadowColor: 'rgba(255, 249, 245, 0.95)',
    textShadowRadius: 8,
  },
  editSizes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    marginTop: 10,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 249, 245, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(75, 35, 93, 0.14)',
  },
  editPressed: {
    opacity: 0.7,
  },
  editIcon: {
    color: '#6F3676',
    fontSize: 16,
  },
  editText: {
    color: '#6F3676',
    fontSize: 15,
    fontWeight: '700',
  },
});
