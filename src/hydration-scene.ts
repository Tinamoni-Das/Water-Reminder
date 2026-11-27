export type Companion = 'female' | 'male';

export function hydrationPose(total: number, goal: number) {
  if (total >= goal) return 'floating';
  if (total >= goal / 2) return 'waist';
  if (total >= goal / 4) return 'toes';
  return 'dry';
}
