import type { GymSet } from "@/data/types";
import { addDays } from "@/lib/time";
import { e1rm, type SessionLoad } from "./load";
import type { Muscle } from "./muscles";

/** Healthy range of hard sets per muscle per week. */
export const WEEKLY_SETS_RANGE = [10, 20] as const;

export type ExerciseDay = { day: string; bestE1rm: number | null; topSet: [number, number]; volume: number; newBest: boolean };

export function exerciseHistory(sets: GymSet[], key: string): ExerciseDay[] {
  const byDay = new Map<string, GymSet[]>();
  for (const s of sets) if (s.exerciseKey === key) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  const out: ExerciseDay[] = [];
  let prior: number | null = null;
  for (const day of [...byDay.keys()].sort()) {
    const ds = byDay.get(day) as GymSet[];
    const weighted = ds.filter((s) => s.kg > 0);
    let bestE1rm: number | null = null;
    let top: GymSet | undefined;
    if (weighted.length) {
      for (const s of weighted) {
        const v = e1rm(s.kg, s.reps);
        if (bestE1rm === null || v > bestE1rm) { bestE1rm = v; top = s; }
      }
    } else {
      for (const s of ds) if (!top || s.reps > top.reps) top = s;
    }
    const newBest = bestE1rm !== null && prior !== null && bestE1rm > prior;
    if (bestE1rm !== null && (prior === null || bestE1rm > prior)) prior = bestE1rm;
    out.push({
      day,
      bestE1rm,
      topSet: top ? [top.kg, top.reps] : [0, 0],
      volume: ds.reduce((a, s) => a + s.kg * s.reps, 0),
      newBest,
    });
  }
  return out;
}

/** Monday of the week containing `day`. */
const weekStartOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

function weekStarts(weeks: number, today: string): string[] {
  const last = weekStartOf(today);
  return Array.from({ length: weeks }, (_, i) => addDays(last, -7 * (weeks - 1 - i)));
}

export function weeklyVolume(sets: GymSet[], weeks: number, today: string): { weekStart: string; volume: number }[] {
  const out = weekStarts(weeks, today).map((weekStart) => ({ weekStart, volume: 0 }));
  const idx = new Map(out.map((w, i) => [w.weekStart, i]));
  for (const s of sets) {
    if (s.day > today) continue;
    const i = idx.get(weekStartOf(s.day));
    if (i !== undefined) out[i].volume += s.kg * s.reps;
  }
  return out;
}

export function weeklySets(
  sessions: SessionLoad[],
  weeks: number,
  today: string,
  _timeZone: string,
): { weekStart: string; byMuscle: Partial<Record<Muscle, number>> }[] {
  const out = weekStarts(weeks, today).map((weekStart) => ({ weekStart, byMuscle: {} as Partial<Record<Muscle, number>> }));
  const idx = new Map(out.map((w, i) => [w.weekStart, i]));
  for (const s of sessions) {
    if (s.day > today) continue;
    const i = idx.get(weekStartOf(s.day));
    if (i === undefined) continue;
    for (const [m, v] of Object.entries(s.byMuscle) as [Muscle, number][]) out[i].byMuscle[m] = (out[i].byMuscle[m] ?? 0) + v;
  }
  return out;
}
