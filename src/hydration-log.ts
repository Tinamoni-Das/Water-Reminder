import AsyncStorage from '@react-native-async-storage/async-storage';

import { goalForDay, parseWaterAmount, type GoalMode, type HydrationPreferences, type WaterUnit } from './hydration-preferences';
import type { Profile } from './profile';

export const DEFAULT_WATER_AMOUNT_ML = 200;
const WATER_AMOUNT_KEY = 'hydration-preferred-amount-ml';
const VESSEL_SIZES_KEY = 'hydration-vessel-sizes';
const PREFERENCES_KEY = 'hydration-preferences';

export type WaterEntry = {
  id: string;
  amountMl: number;
  loggedAt: string;
};

type StoredWaterEntry = Omit<WaterEntry, 'id'> & { id?: string };

export type WaterDay = { entries: WaterEntry[]; total: number };
export type EntryCorrection = { action: 'edit'; amountMl: number } | { action: 'delete' };

let pendingOperation = Promise.resolve();
let entrySequence = 0;

export function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

async function readEntries(key: string): Promise<WaterEntry[]> {
  const stored = await AsyncStorage.getItem(key);
  if (stored === null) return [];
  const entries: StoredWaterEntry[] = JSON.parse(stored);
  const ids = new Set(entries.map((entry) => entry.id));
  return entries.map((entry, index) => {
    if (entry.id) return { ...entry, id: entry.id };
    // The next write saves legacy IDs before entry positions change.
    let id = `legacy:${index}`;
    while (ids.has(id)) id += ':';
    return { ...entry, id };
  });
}

function totalWater(entries: StoredWaterEntry[]): number {
  return entries.reduce((total, entry) => total + entry.amountMl, 0);
}

function summarizeDay(entries: WaterEntry[]): WaterDay {
  return { entries, total: totalWater(entries) };
}

function queueOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = pendingOperation.then(operation);
  pendingOperation = result.then(() => {}, () => {});
  return result;
}

export function readWaterDay(day: string): Promise<WaterDay> {
  return queueOperation(async () => summarizeDay(await readEntries(`hydration:${day}`)));
}

export function readWaterTotals(days: string[]): Promise<Record<string, number>> {
  return queueOperation(async () => {
    const pairs = await AsyncStorage.multiGet(days.map((day) => `hydration:${day}`));
    return Object.fromEntries(pairs.map(([key, stored]) => [
      key.slice('hydration:'.length),
      stored === null ? 0 : totalWater(JSON.parse(stored)),
    ]));
  });
}

async function loadHydrationPreferences(): Promise<HydrationPreferences> {
  const stored = await AsyncStorage.getItem(PREFERENCES_KEY);
  if (stored === null) return { unit: 'mL', goals: {}, profile: {} };
  const preferences: Omit<HydrationPreferences, 'profile'> & { profile?: Profile } = JSON.parse(stored);
  return { ...preferences, profile: preferences.profile ?? {} };
}

export function readHydrationPreferences(): Promise<HydrationPreferences> {
  return queueOperation(loadHydrationPreferences);
}

export function saveHydrationPreference(change: {
  goal?: { day: string; goalMl: number };
  unit?: WaterUnit;
  profile?: Profile;
  setupComplete?: true;
  goalMode?: GoalMode;
}) {
  return queueOperation(async () => {
    const current = await loadHydrationPreferences();
    const { goal, ...updates } = change;
    const next = { ...current, ...updates, profile: { ...current.profile, ...updates.profile } };
    if (goal && goalForDay(current.goals, goal.day) !== goal.goalMl) {
      next.goals = { ...current.goals, [goal.day]: goal.goalMl };
    }
    await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
    return next;
  });
}

export type Vessel = 'cup' | 'glass' | 'bottle';
export type VesselSizes = Record<Vessel, number>;
export const VESSELS: Vessel[] = ['cup', 'glass', 'bottle'];
export const DEFAULT_VESSEL_SIZES: VesselSizes = { cup: 150, glass: 250, bottle: 500 };

export async function readVesselSizes(): Promise<VesselSizes> {
  const [[, stored], [, legacyAmount]] = await AsyncStorage.multiGet([VESSEL_SIZES_KEY, WATER_AMOUNT_KEY]);
  const sizes = { ...DEFAULT_VESSEL_SIZES };
  // Carry an amount chosen before vessels existed over to the glass.
  const legacy = parseWaterAmount(legacyAmount ?? '');
  if (legacy !== undefined) sizes.glass = legacy;
  if (stored === null) return sizes;
  const saved: Partial<Record<Vessel, unknown>> = JSON.parse(stored);
  for (const vessel of VESSELS) {
    const amount = saved[vessel];
    if (typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0) sizes[vessel] = amount;
  }
  return sizes;
}

export function saveVesselSizes(sizes: VesselSizes): Promise<void> {
  return AsyncStorage.setItem(VESSEL_SIZES_KEY, JSON.stringify(sizes));
}

export function logWater(tappedAt: Date, amountMl: number) {
  const key = `hydration:${localDay(tappedAt)}`;
  const loggedAt = tappedAt.toISOString();

  // Queue each read and write together so rapid taps cannot overwrite one another.
  return queueOperation(async () => {
    const entries = await readEntries(key);
    let id: string;
    do {
      id = `${loggedAt}:${++entrySequence}`;
    } while (entries.some((entry) => entry.id === id));

    const entry: WaterEntry = { id, amountMl, loggedAt };
    entries.push(entry);
    await AsyncStorage.setItem(key, JSON.stringify(entries));
    return { entry, ...summarizeDay(entries) };
  });
}

export function correctWaterEntry(day: string, id: string, correction: EntryCorrection): Promise<WaterDay> {
  return queueOperation(async () => {
    const key = `hydration:${day}`;
    const entries = await readEntries(key);
    const index = entries.findIndex((entry) => entry.id === id);
    if (correction.action === 'edit') {
      if (index === -1) throw new Error('Water entry no longer exists.');
      entries[index] = { ...entries[index], amountMl: correction.amountMl };
    } else {
      if (index === -1) return summarizeDay(entries);
      entries.splice(index, 1);
    }
    await AsyncStorage.setItem(key, JSON.stringify(entries));
    return summarizeDay(entries);
  });
}
