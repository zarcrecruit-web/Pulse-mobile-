import type { GymSet } from "@/data/types";
import { addDays, fromWall } from "@/lib/time";
import { BEST_WINDOW_DAYS, BODYWEIGHT_INTENSITY, INTENSITY_MAX, INTENSITY_MIN, PRIMARY_W, SECONDARY_W, SESSION_HOUR } from "./constants";
import { HALF_LIFE_H, isMuscle, type Muscle } from "./muscles";

/** Effective sets per muscle for one gym day; `ts` is SESSION_HOUR local, in epoch seconds. */
export type SessionLoad = { day: string; ts: number; byMuscle: Partial<Record<Muscle, number>> };

export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

export function sessionLoads(sets: GymSet[], timeZone: string): SessionLoad[] {
  const days = [...new Set(sets.map((s) => s.day))].sort();
  // Best e1RM per exercise per day, for the 90-day look-back.
  const bestByDay = new Map<string, Map<string, number>>();
  for (const s of sets) {
    if (!(s.kg > 0)) continue;
    const m = bestByDay.get(s.day) ?? new Map<string, number>();
    m.set(s.exerciseKey, Math.max(m.get(s.exerciseKey) ?? 0, e1rm(s.kg, s.reps)));
    bestByDay.set(s.day, m);
  }
  return days.map((day) => {
    const from = addDays(day, -BEST_WINDOW_DAYS);
    const best = new Map<string, number>();
    for (const [d, m] of bestByDay) {
      if (d >= from && d < day) for (const [k, v] of m) best.set(k, Math.max(best.get(k) ?? 0, v));
    }
    const byMuscle: Partial<Record<Muscle, number>> = {};
    for (const s of sets.filter((x) => x.day === day)) {
      let intensity: number;
      if (!(s.kg > 0)) intensity = BODYWEIGHT_INTENSITY;
      else {
        const prior = best.get(s.exerciseKey);
        intensity = prior ? Math.min(INTENSITY_MAX, Math.max(INTENSITY_MIN, e1rm(s.kg, s.reps) / prior)) : 1;
      }
      for (const [ids, w] of [[s.primary, PRIMARY_W], [s.secondary, SECONDARY_W]] as const) {
        for (const id of ids) if (isMuscle(id)) byMuscle[id] = (byMuscle[id] ?? 0) + w * intensity;
      }
    }
    const hh = String(SESSION_HOUR).padStart(2, "0");
    return { day, ts: fromWall(`${day}T${hh}:00`, timeZone), byMuscle };
  });
}

export function loadAt(sessions: SessionLoad[], muscle: Muscle, ts: number): number {
  const h = HALF_LIFE_H[muscle];
  let sum = 0;
  for (const s of sessions) {
    const eff = s.byMuscle[muscle];
    if (eff && s.ts <= ts) sum += eff * 0.5 ** ((ts - s.ts) / 3600 / h);
  }
  return sum;
}
