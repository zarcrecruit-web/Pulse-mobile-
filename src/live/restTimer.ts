// The rest timer between sets: a countdown kept as "ends at", so it stays right while the phone is locked or Pulse is
// in the background. Pure; the screen (src/screens/workout/RestTimer.tsx) plays the chime and the reminder.

/** The lengths offered, in seconds. */
export const REST_CHOICES = [60, 90, 120, 180] as const;
/** What the "+15 s" button adds. */
export const REST_STEP_S = 15;
/** The longest a rest can be stretched to. */
export const REST_MAX_S = 15 * 60;

export type Rest = { endsAt: number; lengthS: number } | null;

export function startRest(lengthS: number, now: number): Rest {
  const s = Math.max(1, Math.min(REST_MAX_S, Math.round(lengthS)));
  return { endsAt: now + s * 1000, lengthS: s };
}

/** Adds `stepS` seconds to a running rest, up to REST_MAX_S from now. */
export function extendRest(rest: Rest, now: number, stepS = REST_STEP_S): Rest {
  if (!rest) return null;
  const endsAt = Math.min(now + REST_MAX_S * 1000, Math.max(rest.endsAt, now) + stepS * 1000);
  return { endsAt, lengthS: rest.lengthS + stepS };
}

/** Whole seconds left, rounded up so the display reaches 0 exactly when the rest ends. */
export function remainingS(rest: Rest, now: number): number {
  return rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
}

/** The share of the rest still to go, 1 at the start to 0 at the end, for the ring. */
export function remainingShare(rest: Rest, now: number): number {
  if (!rest) return 0;
  return Math.max(0, Math.min(1, (rest.endsAt - now) / (rest.lengthS * 1000)));
}

/** "1:30" for 90 seconds. */
export function restClock(s: number): string {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
