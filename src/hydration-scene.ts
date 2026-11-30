export type Companion = 'female' | 'male';

/** Past this much water in a day the swim ring bursts and the app warns about over-drinking. */
export const DAILY_LIMIT_ML = 5000;

export function hydrationPose(total: number, goal: number) {
  if (total > DAILY_LIMIT_ML) return 'burst';
  if (total >= goal) return 'floating';
  if (total >= goal / 2) return 'waist';
  if (total >= goal / 4) return 'toes';
  return 'dry';
}
