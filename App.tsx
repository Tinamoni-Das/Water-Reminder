import { router } from 'expo-router';
import { useState } from 'react';
import {
  type LayoutRectangle,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmountPicker } from './src/amount-picker';
import { AppTabs } from './src/app-tabs';
import { DrinkButtons, vesselNames } from './src/drink-buttons';
import { HydrationArtwork } from './src/hydration-artwork';
import type { Vessel } from './src/hydration-log';
import { formatWaterAmount } from './src/hydration-preferences';
import { useHydrationData } from './src/hydration-provider';
import { companionForProfile } from './src/profile';
import { UndoToast } from './src/undo-toast';

export default function App() {
  const {
    total, goalMl, unit, preferences, preferencesError, animatePoseEntry, error,
    addWater, lastAdded, undoCount, undoWater, coolingDown, vesselSizes, setVesselSize,
  } = useHydrationData();
  const [editing, setEditing] = useState<Vessel>();
  const [artworkStage, setArtworkStage] = useState<LayoutRectangle>();
  const companion = companionForProfile(preferences?.profile);
  const remaining = total === undefined ? undefined : Math.max(goalMl - total, 0);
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
              {remaining === 0 ? 'Goal reached' : remainingLabel}
            </Text>
            <Text style={styles.goalValue}>Goal: {formatWaterAmount(goalMl, unit)}</Text>
            {error && (
              <Text accessibilityLiveRegion="polite" style={styles.errorText}>{error}</Text>
            )}
          </View>
          <View style={styles.topActions}>
            <Pressable accessibilityLabel="Settings" accessibilityRole="button" onPress={() => router.navigate('/settings')} style={styles.settingsButton}>
              <Text accessible={false} style={styles.gear}>⚙</Text>
            </Pressable>
          </View>
        </View>
        <View
          pointerEvents="none"
          style={styles.artworkStage}
          onLayout={({ nativeEvent }) => setArtworkStage(nativeEvent.layout)}
        />
        <View style={styles.bottomArea}>
          <DrinkButtons
            sizes={vesselSizes}
            unit={unit}
            coolingDown={coolingDown}
            onAdd={(vessel) => void addWater(vessel)}
            onEdit={setEditing}
          />
          <AppTabs selected="hydration" />
        </View>
        <UndoToast
          drink={lastAdded}
          count={undoCount}
          unit={unit}
          top={(artworkStage?.y ?? 0) + 6}
          onUndo={() => void undoWater()}
        />
      </SafeAreaView>
      {editing && vesselSizes && (
        <AmountPicker
          title={`${vesselNames[editing]} size`}
          amountMl={vesselSizes[editing]}
          unit={unit}
          onSelect={(amount) => setVesselSize(editing, amount)}
          onClose={() => setEditing(undefined)}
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
  gear: {
    color: '#4B235D',
    fontSize: 28,
    lineHeight: 32,
  },
  settingsButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActions: {
    alignItems: 'flex-end',
    flexShrink: 1,
    marginLeft: 8,
  },
  artworkStage: {
    flex: 1,
  },
  bottomArea: {
    alignItems: 'center',
    paddingTop: 14,
  },
});
