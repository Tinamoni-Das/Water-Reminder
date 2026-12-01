export type Companion = 'female' | 'male';

/** `limit` is the person's daily limit; reaching it pops the swim ring and the companion cries for help. */
export function hydrationPose(total: number, goal: number, limit: number) {
  if (total >= limit) return 'drowning';
  if (total >= goal) return 'floating';
  if (total >= goal / 2) return 'waist';
  if (total >= goal / 4) return 'toes';
  return 'dry';
}
