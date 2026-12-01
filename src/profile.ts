import type { Companion } from './hydration-scene';
import type { Activity, Condition } from './hydration-target';

export type Gender = 'female' | 'male' | 'prefer-not-to-say';
export type ProfileField = 'age' | 'weightKg' | 'heightCm';
export type Profile = Partial<Record<ProfileField, number>> & {
  name?: string;
  gender?: Gender;
  companion?: Companion;
  activity?: Activity;
  condition?: Condition;
};

export function companionForGender(gender?: Gender): Companion {
  return gender === 'male' ? 'male' : 'female';
}

export function companionForProfile(profile?: Profile): Companion {
  return profile?.companion ?? companionForGender(profile?.gender);
}

// A blank value clears the optional field. Null signals invalid input.
export function parseProfileValue(field: ProfileField, input: string): number | undefined | null {
  const text = input.trim();
  if (!text) return undefined;
  const amount = Number(text.replace(',', '.'));
  if (field === 'age') return /^\d+$/.test(text) && Number.isSafeInteger(amount) ? amount : null;
  return /^\d+(?:[.,]\d+)?$/.test(text) && Number.isFinite(amount) && amount > 0 ? amount : null;
}
