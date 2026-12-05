export const MUSCLES = ["chest", "deltoids", "biceps", "triceps", "forearm", "abs", "obliques", "quadriceps", "adductors", "hamstring", "gluteal", "calves", "trapezius", "upper-back", "lower-back"] as const;
export type Muscle = (typeof MUSCLES)[number];

/** Hours for a muscle's load to halve. */
export const HALF_LIFE_H: Record<Muscle, 36 | 48 | 60> = {
  biceps: 36, triceps: 36, forearm: 36, calves: 36, abs: 36, obliques: 36, deltoids: 36,
  chest: 48, trapezius: 48, "upper-back": 48,
  quadriceps: 60, hamstring: 60, gluteal: 60, "lower-back": 60, adductors: 60,
};

export const isMuscle = (id: string): id is Muscle => (MUSCLES as readonly string[]).includes(id);
