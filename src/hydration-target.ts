import type { Profile } from './profile';

export type Activity = 'light' | 'active' | 'very-active';
export type Condition = 'none' | 'pregnant' | 'breastfeeding' | 'medical';

export const activities: { id: Activity; label: string; detail: string }[] = [
  { id: 'light', label: 'Mostly resting', detail: 'Desk job, little exercise' },
  { id: 'active', label: 'Active', detail: 'Walk or work out about 30–60 min a day' },
  { id: 'very-active', label: 'Very active', detail: 'Gym, sports or physical work most days' },
];

export const conditions: { id: Condition; label: string; detail: string }[] = [
  { id: 'none', label: 'None of these', detail: '' },
  { id: 'pregnant', label: 'Pregnant', detail: 'Needs a little extra water' },
  { id: 'breastfeeding', label: 'Breastfeeding', detail: 'Needs extra water for milk' },
  { id: 'medical', label: 'A health condition', detail: 'For example kidney, heart or liver problems' },
];

export type TargetPart = { label: string; ml: number };
export type PersonalTarget = {
  goalMl: number;
  /** How the number was built, shown to the user so the target makes sense. */
  parts: TargetPart[];
  /** Some conditions need a fluid limit, so the user should follow their doctor's number instead. */
  needsDoctor: boolean;
};

const HEALTHY_BMI = 22;

/**
 * Builds a daily drinking target from the profile instead of one number for everyone.
 *
 * Rules (general wellness guidance, not medical advice):
 * - Children under 14: typical drinking amounts for their age, a little more for boys from 9 to 13.
 * - Teens 14–17: 35 mL per kg of body weight, kept between 1.6 and 2.6 L.
 * - Adults: 35 mL per kg, or 30 mL per kg from age 65.
 * - Height corrects weight for heavier bodies (BMI over 30) and stands in for weight when it is missing.
 * - Extra for an active lifestyle, pregnancy (+300 mL) and breastfeeding (+700 mL).
 * - A medical condition flags the target so the app defers to the person's doctor.
 */
export function personalTarget(profile: Profile | undefined): PersonalTarget {
  const age = profile?.age;
  const gender = profile?.gender;
  const activity = profile?.activity ?? 'light';
  const condition = profile?.condition ?? 'none';
  const parts: TargetPart[] = [];
  let min = 1500;
  let max = 4000;
  let child = false;

  if (age !== undefined && age < 14) {
    child = true;
    const base = age < 4 ? 900 : age < 9 ? 1200 : gender === 'male' ? 1800 : gender === 'female' ? 1600 : 1700;
    parts.push({ label: `Typical for age ${age}`, ml: base });
    min = 700;
    max = 2500;
  } else {
    const teen = age !== undefined && age < 18;
    const perKg = age !== undefined && age >= 65 ? 30 : 35;
    const weight = bodyWeight(profile);
    if (weight) {
      parts.push({ label: `${weight.label} × ${perKg} mL`, ml: weight.kg * perKg });
    } else if (teen) {
      parts.push({ label: `Typical for age ${age}`, ml: gender === 'male' ? 2600 : gender === 'female' ? 1800 : 2200 });
    } else {
      parts.push({ label: 'Typical adult amount', ml: gender === 'male' ? 2500 : gender === 'female' ? 2000 : 2200 });
    }
    if (teen) {
      min = 1600;
      max = 2600;
    }
  }

  if (activity === 'active') parts.push({ label: 'Active lifestyle', ml: child ? 250 : 500 });
  if (activity === 'very-active') parts.push({ label: 'Very active / gym', ml: child ? 500 : 1000 });
  if (!child && condition === 'pregnant') parts.push({ label: 'Pregnancy', ml: 300 });
  if (!child && condition === 'breastfeeding') parts.push({ label: 'Breastfeeding', ml: 700 });

  const total = parts.reduce((sum, part) => sum + part.ml, 0);
  const goalMl = Math.round(Math.min(max, Math.max(min, total)) / 50) * 50;
  // Explain a clamp so the breakdown always adds up to the goal.
  if (Math.abs(goalMl - total) >= 50) {
    parts.push({ label: goalMl < total ? 'Capped at a safe amount for you' : 'Raised to a healthy minimum', ml: goalMl - total });
  }
  return { goalMl, parts, needsDoctor: condition === 'medical' };
}

/** The weight to plan around, corrected or estimated from height where that is fairer. */
function bodyWeight(profile: Profile | undefined): { kg: number; label: string } | undefined {
  const weight = profile?.weightKg;
  const heightM = profile?.heightCm ? profile.heightCm / 100 : undefined;
  if (weight && heightM) {
    const healthy = HEALTHY_BMI * heightM * heightM;
    // Fat tissue holds little water, so very heavy bodies plan around an adjusted weight.
    if (weight / (heightM * heightM) > 30) {
      const adjusted = Math.round(healthy + 0.4 * (weight - healthy));
      return { kg: adjusted, label: `${adjusted} kg (adjusted for height)` };
    }
  }
  if (weight) return { kg: weight, label: `${round(weight)} kg` };
  if (heightM) {
    const estimated = Math.round(HEALTHY_BMI * heightM * heightM);
    return { kg: estimated, label: `~${estimated} kg (from your height)` };
  }
  return undefined;
}

function round(value: number) {
  return Number.isInteger(value) ? value : Math.round(value * 10) / 10;
}

/**
 * The most water to log in one day before the app stops adding drinks. Smaller bodies and
 * older kidneys handle less, so it follows age and weight (general guidance, not medical advice).
 * It always leaves at least 1 L of room above the person's goal.
 */
export function dailyLimit(profile: Profile | undefined, goalMl: number): number {
  const age = profile?.age;
  let limit: number;
  if (age !== undefined && age < 4) limit = 1800;
  else if (age !== undefined && age < 9) limit = 2500;
  else if (age !== undefined && age < 14) limit = 3500;
  else {
    const weight = bodyWeight(profile)?.kg;
    const older = age !== undefined && age >= 65;
    const perKg = older ? 60 : 70;
    const [min, max] = older ? [3000, 5000] : age !== undefined && age < 18 ? [3500, 5000] : [3500, 6000];
    limit = weight ? Math.min(max, Math.max(min, weight * perKg)) : older ? 4000 : 5000;
  }
  return Math.round(Math.max(limit, goalMl + 1000) / 100) * 100;
}
