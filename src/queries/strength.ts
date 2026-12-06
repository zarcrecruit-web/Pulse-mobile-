// Strength view models over the Gym Coach days in the Store (Pulse-only: halo has no gym data, so this lives in its own
// file and activities.ts calls it through one small hook). Demo mode stores no gym rows (runSync skips the import), so
// every query here answers null or empty there.
import { STRENGTH_TYPES } from "@/core/engine/strain";
import { freshnessAt } from "@/core/strength/freshness";
import { sessionLoads, type SessionLoad } from "@/core/strength/load";
import { MUSCLES, type Muscle } from "@/core/strength/muscles";
import { exerciseHistory, weeklySets, weeklyVolume, WEEKLY_SETS_RANGE, type ExerciseDay } from "@/core/strength/progress";
import { GROUPS, readiness, type Group, type Readiness } from "@/core/strength/readiness";
import type { Exercise, GymSet } from "@/data/types";
import { makeUpDate } from "@/gym/payload";
import { i18n } from "@/i18n/config";
import { addDays, localMidnight } from "@/lib/time";
import type { Metric } from "@/lib/reasons";
import { activityItem, loadDays, recoveryMetric, type QueryCtx } from "./common";
import type { TimelineItem } from "./types";

/** Days of sets read for loads and freshness: the 90-day best-e1RM look-back plus the 56-day typical-session window. */
const LOAD_DAYS = 150;
/** Days of sets read for exercise history, so "new best" and the exercise lists see a year back. */
const HISTORY_DAYS = 400;
/** The training card shows only when a gym day falls within this many days. */
const CARD_DAYS = 56;
const WEEKS_SHOWN = 4;
const VOLUME_WEEKS = 12;

// ── View-model types ────────────────────────────────────────────────────

/** A gym day as one line of the activities list: "Push · 8 exercises · 5.6 t". */
export type GymRow = { day: string; title: string; exercises: number; volumeKg: number };

export type TrainingCardVM = {
  day: string;
  /** Verdict (null with reason "no_recovery" when today's Recovery is not scored), muscle lists and suggested group. */
  readiness: Readiness;
  /** Today's Recovery as the Recovery screen shows it. */
  recovery: Metric<number>;
  /** The latest gym day in the window. */
  last: GymRow;
};

export type MuscleLoadVM = {
  /** False when there are no gym sets to judge from; `muscles` is then empty and nothing is shown as fresh. */
  hasData: boolean;
  muscles: { muscle: Muscle; level: "fresh" | "recovering" | "loaded"; ratio: number; lastDay: string | null; weekSets: number }[];
  /** Four weekly effective-sets rows, oldest first; the last is this week. */
  weeks: { weekStart: string; byMuscle: Partial<Record<Muscle, number>> }[];
  /** Healthy weekly sets per muscle, [low, high]. */
  range: readonly [number, number];
};

export type GymExerciseVM = {
  key: string;
  name: string;
  sets: { kg: number; reps: number }[];
  volumeKg: number;
  /** [kg, reps] of the best set (heaviest by e1RM; most reps when unweighted). */
  topSet: [number, number];
  /** Best estimated one-rep max that day; null for unweighted exercises. */
  e1rm: number | null;
  newBest: boolean;
};

export type GymDayVM = {
  day: string;
  /** Gym Coach's plan for the day, null when it only has sets. */
  plan: "training" | "rest" | null;
  /** The missed day this session made up for, as YYYY-MM-DD; null when Gym Coach named no date. */
  makeUpOf: string | null;
  title: string;
  volumeKg: number;
  /** Sets logged that day, all exercises. */
  sets: number;
  exercises: GymExerciseVM[];
  /** Effective sets per muscle that day, most worked first. */
  muscles: { muscle: Muscle; sets: number }[];
  /** The Helio strength workout of the same day, or null; `strain` is that workout's own Strain. */
  workout: { id: string; startTs: number; endTs: number; strain: Metric<number> } | null;
};

export type StrengthProgressVM = {
  hasData: boolean;
  /** 12 weeks, oldest first. */
  weeks: { weekStart: string; volumeKg: number }[];
  /** Most recently trained first. */
  exercises: { key: string; name: string; lastDay: string; sessions: number; bestE1rm: number | null }[];
};

export type ExerciseProgressVM = {
  key: string;
  name: string;
  /** Oldest first. */
  history: ExerciseDay[];
  bestE1rm: number | null;
};

// ── Helpers ─────────────────────────────────────────────────────────────

/** The longest strength-type workout of the day (the first one on a tie), or null. `exercises` are that day's rows. */
export function joinedWorkout(day: string, exercises: Exercise[]): Exercise | null {
  let best: Exercise | null = null;
  for (const e of exercises) {
    if (e.day !== day || !STRENGTH_TYPES.test(e.type)) continue;
    if (!best || e.endTs - e.startTs > best.endTs - best.startTs) best = e;
  }
  return best;
}

const volumeOf = (sets: GymSet[]) => sets.reduce((a, s) => a + s.kg * s.reps, 0);
const groupKeys = Object.keys(GROUPS) as Group[];

/** The group with the most primary effective sets that day (ties in GROUPS order); null without muscle-mapped sets. */
function topGroup(load: SessionLoad | undefined): Group | null {
  let best: Group | null = null;
  let top = 0;
  for (const g of groupKeys) {
    const v = GROUPS[g].reduce((a, m) => a + (load?.byMuscle[m] ?? 0), 0);
    if (v > top) { top = v; best = g; }
  }
  return best;
}

function titleOf(group: Group | null, exercises: number, volumeKg: number): string {
  const tonnes = (volumeKg / 1000).toFixed(1);
  return group
    ? i18n.t("strength:dayTitle", { count: exercises, group: i18n.t(`strength:group.${group}`), tonnes })
    : i18n.t("strength:dayTitleNoGroup", { count: exercises, tonnes });
}

/** One GymRow per day that has sets in [from, to]. Primary-only loads (with the 90-day look-back) pick each day's group. */
async function gymRows(ctx: QueryCtx, from: string, to: string): Promise<Map<string, GymRow>> {
  const sets = await ctx.store.gymSets(addDays(from, -90), to);
  const primary = sessionLoads(sets.map((s) => ({ ...s, secondary: [] })), ctx.timeZone);
  const loads = new Map(primary.map((l) => [l.day, l]));
  const byDay = new Map<string, GymSet[]>();
  for (const s of sets) if (s.day >= from) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  const out = new Map<string, GymRow>();
  for (const [day, ds] of byDay) {
    const exercises = new Set(ds.map((s) => s.exerciseKey)).size;
    const volumeKg = volumeOf(ds);
    out.set(day, { day, title: titleOf(topGroup(loads.get(day)), exercises, volumeKg), exercises, volumeKg });
  }
  return out;
}

// ── The activities hook ─────────────────────────────────────────────────

/** Gym days in the activities window, for getActivities to join in. */
export const gymRowsFor = (ctx: QueryCtx, from: string, to: string) => gymRows(ctx, from, to);

/**
 * A day's activity rows with its gym day merged in: the joined Helio workout carries `gym` (no second row); a gym day
 * without one adds a row with `gym` and no time (start === end, at the day's local midnight, so it sorts last).
 */
export function mergeGym(items: TimelineItem[], day: string, exs: Exercise[], gym: GymRow | undefined, timeZone: string): TimelineItem[] {
  if (!gym) return items;
  const joined = joinedWorkout(day, exs);
  if (joined) return items.map((i) => (i.kind === "activity" && i.id === joined.id ? { ...i, gym } : i));
  const at = localMidnight(day, timeZone) * 1000;
  const row: TimelineItem = {
    kind: "activity", id: `gym:${day}`, day, name: gym.title, activityKind: "strength", strain: { value: null, reason: "no_data", provisional: false },
    start: at, end: at, distanceKm: null, paceS: null, gym,
  };
  return [...items, row];
}

// ── Queries ─────────────────────────────────────────────────────────────

export async function getTrainingCard(ctx: QueryCtx): Promise<TrainingCardVM | null> {
  const { today } = ctx;
  const [sets, rows] = await Promise.all([ctx.store.gymSets(addDays(today, -LOAD_DAYS), today), loadDays(ctx, today, today)]);
  const since = addDays(today, -CARD_DAYS);
  const lastDay = sets.reduce<string | null>((d, s) => (s.day >= since && (d === null || s.day > d) ? s.day : d), null);
  if (lastDay === null) return null;
  const recovery = recoveryMetric(rows.get(today), true);
  const last = (await gymRows(ctx, lastDay, lastDay)).get(lastDay) as GymRow;
  return { day: today, readiness: readiness(sessionLoads(sets, ctx.timeZone), recovery.value, today, ctx.timeZone), recovery, last };
}

export async function getMuscleLoad(ctx: QueryCtx): Promise<MuscleLoadVM> {
  const { today } = ctx;
  const sets = await ctx.store.gymSets(addDays(today, -LOAD_DAYS), today);
  const sessions = sessionLoads(sets, ctx.timeZone);
  const weeks = weeklySets(sessions, WEEKS_SHOWN, today, ctx.timeZone);
  if (!sessions.length) return { hasData: false, muscles: [], weeks, range: WEEKLY_SETS_RANGE };
  const thisWeek = weeks[weeks.length - 1].byMuscle;
  const muscles = MUSCLES.map((muscle) => {
    const f = freshnessAt(sessions, muscle, ctx.now);
    return { muscle, level: f.level, ratio: f.ratio, lastDay: f.lastDay, weekSets: thisWeek[muscle] ?? 0 };
  });
  return { hasData: true, muscles, weeks, range: WEEKLY_SETS_RANGE };
}

export async function getGymDay(day: string, ctx: QueryCtx): Promise<GymDayVM | null> {
  const [dayRow] = await ctx.store.gymDays(day, day);
  const sets = await ctx.store.gymSets(addDays(day, -HISTORY_DAYS), day);
  const today = sets.filter((s) => s.day === day).sort((a, b) => a.ord - b.ord);
  if (!today.length) return null;
  const keys = [...new Set(today.map((s) => s.exerciseKey))];
  const exercises: GymExerciseVM[] = keys.map((key) => {
    const ds = today.filter((s) => s.exerciseKey === key);
    const h = exerciseHistory(sets, key).find((x) => x.day === day) as ExerciseDay;
    return { key, name: ds[0].exerciseName, sets: ds.map((s) => ({ kg: s.kg, reps: s.reps })), volumeKg: h.volume, topSet: h.topSet, e1rm: h.bestE1rm, newBest: h.newBest };
  });
  const load = sessionLoads(sets, ctx.timeZone).find((l) => l.day === day);
  const muscles = (Object.entries(load?.byMuscle ?? {}) as [Muscle, number][]).map(([muscle, n]) => ({ muscle, sets: n })).sort((a, b) => b.sets - a.sets);
  const row = (await gymRows(ctx, day, day)).get(day) as GymRow;
  const [all, rows] = await Promise.all([ctx.store.allExercises(), loadDays(ctx, day, day)]);
  const joined = joinedWorkout(day, all.filter((e) => e.day === day));
  const workout = joined ? { id: joined.id, startTs: joined.startTs, endTs: joined.endTs, strain: activityItem(joined, rows.get(day)).strain } : null;
  // A row stored before the parser kept only the date may still hold Gym Coach's text.
  const makeUpOf = makeUpDate(dayRow?.makeUpOf);
  return { day, plan: dayRow?.plan ?? null, makeUpOf, title: row.title, volumeKg: row.volumeKg, sets: today.length, exercises, muscles, workout };
}

export async function getStrengthProgress(ctx: QueryCtx): Promise<StrengthProgressVM> {
  const { today } = ctx;
  const sets = await ctx.store.gymSets(addDays(today, -HISTORY_DAYS), today);
  const weeks = weeklyVolume(sets, VOLUME_WEEKS, today).map((w) => ({ weekStart: w.weekStart, volumeKg: w.volume }));
  const byKey = new Map<string, GymSet[]>();
  for (const s of sets) byKey.set(s.exerciseKey, [...(byKey.get(s.exerciseKey) ?? []), s]);
  const exercises = [...byKey].map(([key, ss]) => {
    const h = exerciseHistory(ss, key);
    const bests = h.map((x) => x.bestE1rm).filter((v): v is number => v !== null);
    return { key, name: ss[ss.length - 1].exerciseName, lastDay: h[h.length - 1].day, sessions: h.length, bestE1rm: bests.length ? Math.max(...bests) : null };
  }).sort((a, b) => b.lastDay.localeCompare(a.lastDay) || a.name.localeCompare(b.name));
  return { hasData: sets.length > 0, weeks, exercises };
}

export async function getExerciseProgress(key: string, ctx: QueryCtx): Promise<ExerciseProgressVM | null> {
  const sets = (await ctx.store.gymSets(addDays(ctx.today, -HISTORY_DAYS), ctx.today)).filter((s) => s.exerciseKey === key);
  if (!sets.length) return null;
  const history = exerciseHistory(sets, key);
  const bests = history.map((x) => x.bestE1rm).filter((v): v is number => v !== null);
  return { key, name: sets[sets.length - 1].exerciseName, history, bestE1rm: bests.length ? Math.max(...bests) : null };
}
