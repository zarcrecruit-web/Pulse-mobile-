// Gym Coach's pulse.php answer (version 1) as Pulse's own rows. Pure: the day's sets are numbered across the whole day
// in order, a muscle outside Gym Coach's 15 is dropped, and a set with a negative or non-number weight, or fewer than one
// rep, is dropped. `make_up_of` is kept only as the ISO date it names: Gym Coach sends prose such as
// "Friday's workout (missed on 2026-11-27)", so the first real date in it is taken, and none means null.
import type { GymDay, GymSet } from "@/data/types";
import { GymError } from "./error";

export type GymPayload = { from: string; to: string; days: { day: GymDay; sets: GymSet[] }[] };

const MUSCLES = new Set([
  "chest", "deltoids", "biceps", "triceps", "forearm", "abs", "obliques", "quadriceps", "adductors",
  "hamstring", "gluteal", "calves", "trapezius", "upper-back", "lower-back",
]);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const muscles = (v: unknown): string[] => (Array.isArray(v) ? v.filter((m): m is string => typeof m === "string" && MUSCLES.has(m)) : []);
/** A finite number of at least zero (a bodyweight set is 0 kg). */
const amount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
/** At least one rep: a 0-rep set (a failed attempt, or Gym Coach's [0, 0] for a malformed set) is not training. */
const reps = (v: unknown): v is number => amount(v) && v >= 1;

/** A real calendar date in YYYY-MM-DD form. */
export const isIsoDate = (v: string): boolean => {
  if (!DATE.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v;
};

/** The first real YYYY-MM-DD date in Gym Coach's `make_up_of` text, else null. */
export function makeUpDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  for (const m of v.matchAll(/\d{4}-\d{2}-\d{2}/g)) if (isIsoDate(m[0])) return m[0];
  return null;
}

/** Throws GymError("bad_payload") when the answer is not version 1 or its days are not a list. */
export function parseGymPayload(json: unknown, fetchedTs: number): GymPayload {
  if (!isRecord(json) || json.ok !== true || json.v !== 1 || !Array.isArray(json.days)) throw new GymError("bad_payload");
  const from = str(json.from);
  const to = str(json.to);
  if (from === null || to === null) throw new GymError("bad_payload");

  const days: GymPayload["days"] = [];
  const byDate = new Map<string, GymPayload["days"][number]>();
  for (const d of json.days) {
    if (!isRecord(d)) continue;
    const date = str(d.date);
    if (date === null || !DATE.test(date)) continue;
    const plan = d.plan === "training" || d.plan === "rest" ? d.plan : null;
    const prior = byDate.get(date);
    const sets: GymSet[] = prior ? prior.sets : [];
    const before = sets.length;
    for (const ex of Array.isArray(d.exercises) ? d.exercises : []) {
      if (!isRecord(ex)) continue;
      const exerciseKey = str(ex.key);
      if (exerciseKey === null) continue;
      const exerciseName = str(ex.name) ?? exerciseKey;
      const primary = muscles(ex.primary);
      const secondary = muscles(ex.secondary);
      for (const s of Array.isArray(ex.sets) ? ex.sets : []) {
        if (!Array.isArray(s) || !amount(s[0]) || !reps(s[1])) continue;
        sets.push({ day: date, ord: sets.length, exerciseKey, exerciseName, primary, secondary, kg: s[0], reps: s[1] });
      }
    }
    if (sets.length === before) continue; // a day appears only with at least one set
    if (prior) {
      prior.day.plan ??= plan;
      prior.day.makeUpOf ??= makeUpDate(d.make_up_of);
    } else {
      const day: GymPayload["days"][number] = { day: { day: date, plan, makeUpOf: makeUpDate(d.make_up_of), fetchedTs }, sets };
      byDate.set(date, day);
      days.push(day);
    }
  }
  return { from, to, days };
}
