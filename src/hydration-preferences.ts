import type { Profile } from './profile';

export const DEFAULT_DAILY_GOAL_ML = 2000;

export type WaterUnit = 'mL' | 'oz';
/** 'personal' follows the profile-based target; 'custom' keeps the number the user typed. */
export type GoalMode = 'personal' | 'custom';
export type HydrationPreferences = {
  unit: WaterUnit;
  goals: Record<string, number>;
  profile: Profile;
  setupComplete?: boolean;
  goalMode?: GoalMode;
};

const mlPerOunce = 29.5735295625;
const amountFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export function goalForDay(goals: HydrationPreferences['goals'], day: string): number {
  let effectiveDay = '';
  for (const date of Object.keys(goals)) {
    if (date <= day && date > effectiveDay) effectiveDay = date;
  }
  return goals[effectiveDay] ?? DEFAULT_DAILY_GOAL_ML;
}

export function amountInUnit(amountMl: number, unit: WaterUnit): number {
  return unit === 'oz' ? amountMl / mlPerOunce : amountMl;
}

export function formatWaterAmount(amountMl: number, unit: WaterUnit): string {
  return `${amountFormat.format(amountInUnit(amountMl, unit))} ${unit}`;
}

export function waterAmountInput(amountMl: number, unit: WaterUnit): string {
  return String(Number(amountInUnit(amountMl, unit).toFixed(2)));
}

export function parseWaterAmount(value: string, unit: WaterUnit = 'mL'): number | undefined {
  const text = value.trim();
  const pattern = unit === 'oz' ? /^(?:[0-9]+(?:[.,][0-9]{1,2})?|[.,][0-9]{1,2})$/ : /^[0-9]+$/;
  if (!pattern.test(text)) return;
  const amount = Number(text.replace(',', '.'));
  const amountMl = unit === 'oz' ? Math.round(amount * mlPerOunce) : amount;
  if (Number.isSafeInteger(amountMl) && amountMl > 0) return amountMl;
}

export function waterAmountError(unit: WaterUnit): string {
  return unit === 'oz' ? 'Enter a positive amount with up to two decimal places.' : 'Enter a whole number greater than 0.';
}
