import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  DEFAULT_VESSEL_SIZES,
  correctWaterEntry,
  localDay,
  logWater,
  readHydrationPreferences,
  readVesselSizes,
  readWaterDay,
  saveHydrationPreference,
  saveVesselSizes,
  type EntryCorrection,
  type Vessel,
  type VesselSizes,
  type WaterDay,
} from './hydration-log';
import { DEFAULT_DAILY_GOAL_ML, goalForDay, type GoalMode, type HydrationPreferences, type WaterUnit } from './hydration-preferences';
import { dailyLimit, personalTarget } from './hydration-target';
import type { Profile } from './profile';

// Taps closer together than this are treated as an accidental double tap.
export const ADD_COOLDOWN_MS = 700;

type AddedDrink = { day: string; id: string; vessel: Vessel };

export function useHydration() {
  const [day, setDay] = useState(() => localDay(new Date()));
  const [snapshot, setSnapshot] = useState<{ day: string; water: WaterDay; added?: boolean }>();
  const [failure, setFailure] = useState<{ day: string; message: string }>();
  const [vesselSizes, setVesselSizes] = useState<VesselSizes>();
  const [preferences, setPreferences] = useState<HydrationPreferences>();
  const [preferencesError, setPreferencesError] = useState(false);
  const [preferencesAttempt, setPreferencesAttempt] = useState(0);
  const [addedStack, setAddedStack] = useState<AddedDrink[]>([]);
  const [coolingDown, setCoolingDown] = useState(false);
  const lastAddAt = useRef(0);
  const undoing = useRef(false);
  const todaysAdds = addedStack.filter((drink) => drink.day === day);
  const goalMl = preferences ? goalForDay(preferences.goals, day) : DEFAULT_DAILY_GOAL_ML;
  const limitMl = dailyLimit(preferences?.profile, goalMl);
  const todaysTotal = snapshot?.day === day ? snapshot.water.total : undefined;
  const limitReached = todaysTotal !== undefined && todaysTotal > limitMl;
  const undoTarget = todaysAdds.at(-1);

  useEffect(() => {
    let active = true;
    readVesselSizes().catch(() => DEFAULT_VESSEL_SIZES).then((sizes) => {
      if (active) setVesselSizes(sizes);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    readHydrationPreferences().then(
      (value) => {
        if (active) {
          setPreferences(value);
          setPreferencesError(false);
        }
      },
      () => { if (active) setPreferencesError(true); },
    );
    return () => { active = false; };
  }, [preferencesAttempt]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    function checkDay() {
      clearTimeout(timer);
      const now = new Date();
      setDay(localDay(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(checkDay, Math.min(midnight.getTime() - now.getTime(), 60_000));
    }

    checkDay();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkDay();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    readWaterDay(day).then(
      (water) => {
        if (active) setSnapshot({ day, water });
      },
      () => {
        if (active) setFailure({ day, message: 'Couldn’t load today’s water log.' });
      },
    );
    return () => {
      active = false;
    };
  }, [day]);

  useEffect(() => {
    if (!coolingDown) return;
    const timer = setTimeout(() => setCoolingDown(false), ADD_COOLDOWN_MS);
    return () => clearTimeout(timer);
  }, [coolingDown]);

  async function addWater(vessel: Vessel) {
    const amountMl = vesselSizes?.[vessel];
    // Once today's total goes past the limit, no more drinks can be added (Undo still works).
    if (amountMl === undefined || limitReached) return;
    // Checked against a ref so two taps in the same frame cannot both pass.
    const now = Date.now();
    if (now - lastAddAt.current < ADD_COOLDOWN_MS) return;
    lastAddAt.current = now;
    setCoolingDown(true);
    const tappedAt = new Date();
    const tapDay = localDay(tappedAt);
    setDay(tapDay);

    try {
      const { entry, ...water } = await logWater(tappedAt, amountMl);
      if (tapDay === localDay(new Date())) {
        setSnapshot({ day: tapDay, water, added: true });
        setAddedStack((stack) => [...stack.filter((drink) => drink.day === tapDay), { day: tapDay, id: entry.id, vessel }]);
        setFailure(undefined);
      }
    } catch {
      if (tapDay === localDay(new Date())) {
        lastAddAt.current = 0;
        setFailure({ day: tapDay, message: 'Couldn’t save this drink. Tap it again to retry.' });
      }
    }
  }

  async function correctEntry(id: string, correction: EntryCorrection) {
    const water = await correctWaterEntry(day, id, correction);
    if (correction.action === 'delete') {
      setAddedStack((stack) => stack.filter((drink) => !(drink.day === day && drink.id === id)));
    }
    if (day === localDay(new Date())) {
      setSnapshot({ day, water });
      setFailure(undefined);
    }
  }

  async function undoWater() {
    if (!undoTarget || undoing.current) return;
    undoing.current = true;
    const entryDay = day;
    try {
      await correctEntry(undoTarget.id, { action: 'delete' });
    } catch {
      if (entryDay === localDay(new Date())) {
        setFailure({ day: entryDay, message: 'Couldn’t undo this drink. Tap Undo to try again.' });
      }
    } finally {
      undoing.current = false;
    }
  }

  async function updateVesselSizes(sizes: VesselSizes) {
    await saveVesselSizes(sizes);
    setVesselSizes(sizes);
  }

  async function setDailyGoal(goalMl: number, goalMode: GoalMode = 'custom') {
    const today = localDay(new Date());
    setPreferences(await saveHydrationPreference({ goal: { day: today, goalMl }, goalMode }));
    setDay(localDay(new Date()));
    setPreferencesError(false);
  }

  async function setUnit(unit: WaterUnit) {
    setPreferences(await saveHydrationPreference({ unit }));
    setPreferencesError(false);
  }

  async function updateProfile(profile: Profile) {
    let next = await saveHydrationPreference({ profile });
    // A personalized goal follows the profile, so age, weight or activity changes update it.
    if (next.goalMode === 'personal') {
      next = await saveHydrationPreference({ goal: { day: localDay(new Date()), goalMl: personalTarget(next.profile).goalMl } });
      setDay(localDay(new Date()));
    }
    setPreferences(next);
  }

  async function completeSetup(profile: Profile, goalMl: number, goalMode: GoalMode) {
    const today = localDay(new Date());
    setPreferences(await saveHydrationPreference({ profile, goal: { day: today, goalMl }, setupComplete: true, goalMode }));
    setDay(localDay(new Date()));
  }

  const water = snapshot?.day === day ? snapshot.water : undefined;
  return {
    day,
    total: water?.total,
    animatePoseEntry: snapshot?.day === day && snapshot.added === true,
    entries: water?.entries,
    error: failure?.day === day ? failure.message : undefined,
    addWater,
    lastAdded: lastAddedDrink(undoTarget, water),
    undoCount: todaysAdds.length,
    undoWater,
    coolingDown,
    correctEntry,
    vesselSizes,
    updateVesselSizes,
    goalMl,
    limitMl,
    limitReached,
    preferences,
    preferencesError,
    retryPreferences: () => setPreferencesAttempt((attempt) => attempt + 1),
    unit: preferences?.unit ?? 'mL',
    setDailyGoal,
    setUnit,
    updateProfile,
    completeSetup,
  };
}

function lastAddedDrink(target: AddedDrink | undefined, water: WaterDay | undefined) {
  const amountMl = target && water?.entries.find((entry) => entry.id === target.id)?.amountMl;
  return target && amountMl !== undefined ? { id: target.id, vessel: target.vessel, amountMl } : undefined;
}
