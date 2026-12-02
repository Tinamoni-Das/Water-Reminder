export type Companion = 'female' | 'male';

/** `limit` is the person's daily limit; going past it floods the beach and the companion goes under. */
export function hydrationPose(total: number, goal: number, limit: number) {
  // Even a sip past the limit floods the beach.
  if (total > limit) return 'drowning';
  if (total >= goal) return 'floating';
  if (total >= goal / 2) return 'waist';
  if (total >= goal / 4) return 'toes';
  return 'dry';
}
