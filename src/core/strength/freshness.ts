import { FRESH_BELOW, LOADED_ABOVE, TYPICAL_COUNT, TYPICAL_DEFAULT, TYPICAL_MIN_SESSIONS, TYPICAL_WINDOW_DAYS } from "./constants";
import { loadAt, type SessionLoad } from "./load";
import type { Muscle } from "./muscles";

export type Freshness = "fresh" | "recovering" | "loaded";

/** Median effective sets of the muscle's last sessions within the window before `ts`. */
export function typicalSession(sessions: SessionLoad[], muscle: Muscle, ts: number): number {
  const from = ts - TYPICAL_WINDOW_DAYS * 86_400;
  const vals = sessions
    .filter((s) => s.ts <= ts && s.ts >= from && (s.byMuscle[muscle] ?? 0) > 0)
    .sort((a, b) => a.ts - b.ts)
    .slice(-TYPICAL_COUNT)
    .map((s) => s.byMuscle[muscle] as number);
  if (vals.length < TYPICAL_MIN_SESSIONS) return TYPICAL_DEFAULT;
  vals.sort((a, b) => a - b);
  const mid = vals.length >> 1;
  return vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
}

/** Causal: only sessions at or before `ts` count. */
export function freshnessAt(sessions: SessionLoad[], muscle: Muscle, ts: number): { ratio: number; level: Freshness; lastDay: string | null } {
  const seen = sessions.filter((s) => s.ts <= ts);
  const typical = typicalSession(seen, muscle, ts) || TYPICAL_DEFAULT;
  const ratio = loadAt(seen, muscle, ts) / typical;
  const level: Freshness = ratio < FRESH_BELOW ? "fresh" : ratio > LOADED_ABOVE ? "loaded" : "recovering";
  let lastDay: string | null = null;
  for (const s of seen) if ((s.byMuscle[muscle] ?? 0) > 0 && (lastDay === null || s.day > lastDay)) lastDay = s.day;
  return { ratio, level, lastDay };
}
