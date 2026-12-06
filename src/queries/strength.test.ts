// Strength view models on MemoryStore over the demo seed (which has no gym rows) plus gym days written here.
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryStore } from "@/data/memory";
import { seedDemo } from "@/data/seed";
import type { Exercise, GymDay, GymSet, Profile } from "@/data/types";
import { addDays } from "@/lib/time";
import { runPipeline } from "@/pipeline";
import { getActivities } from "./activities";
import type { QueryCtx } from "./ctx";
import { getHome } from "./home";
import { getStrain } from "./strain";
import type { ActivityItem, TimelineItem } from "./types";
import { getExerciseProgress, getGymDay, getMuscleLoad, getStrengthProgress, getTrainingCard, joinedWorkout } from "./strength";

const TZ = "Asia/Kolkata";
const TODAY = "2026-10-02";
const NOW = Date.parse("2026-10-02T14:00:00+05:30") / 1000;
const PROFILE: Profile = { birthDate: "1990-01-01", sex: "male", maxHr: 183, heightCm: 178, timeZone: TZ };
const DAY = addDays(TODAY, -1);

const ex = (id: string, type: string, min: number, day = DAY): Exercise => ({ id, day, startTs: 1000, endTs: 1000 + min * 60, type, name: null, calories: null, distanceM: null });
const set = (day: string, ord: number, key: string, kg: number, reps: number, primary: string[] = ["chest"], secondary: string[] = []): GymSet =>
  ({ day, ord, exerciseKey: key, exerciseName: key.toUpperCase(), primary, secondary, kg, reps });
const gymDay = (day: string): GymDay => ({ day, plan: "training", makeUpOf: null, fetchedTs: NOW });

let store: MemoryStore;
let ctx: QueryCtx;
const mkCtx = (s: MemoryStore): QueryCtx => ({ store: s, profile: PROFILE, timeZone: TZ, today: TODAY, now: NOW, sync: { lastSyncTs: NOW, firstDay: addDays(TODAY, -179), lastError: null } });

beforeAll(async () => {
  store = new MemoryStore();
  await seedDemo(store, { today: TODAY, timeZone: TZ, now: NOW });
  await runPipeline(store, PROFILE, { today: TODAY });
  ctx = mkCtx(store);
}, 120_000);

const withGym = async (): Promise<QueryCtx> => {
  const s = new MemoryStore();
  await seedDemo(s, { today: TODAY, timeZone: TZ, now: NOW });
  await runPipeline(s, PROFILE, { today: TODAY });
  const old = addDays(TODAY, -8);
  // DAY: 8 exercises, 5.7 t, all chest/triceps (push). Older day: bench at a lower e1RM.
  const sets = [
    set(old, 0, "bench", 80, 8),
    ...Array.from({ length: 8 }, (_, i) => set(DAY, i, `ex${i}`, i === 0 ? 100 : 50, 10, i === 0 ? ["chest"] : ["triceps"])),
    set(DAY, 8, "ex0", 100, 12),
  ];
  await s.replaceGymDays(addDays(TODAY, -30), TODAY, [gymDay(old), gymDay(DAY)], sets);
  return mkCtx(s);
};

describe("joinedWorkout", () => {
  it("picks the longest strength row of the day", () => {
    expect(joinedWorkout(DAY, [ex("a", "STRENGTH_TRAINING", 40), ex("b", "STRENGTH_TRAINING", 65), ex("c", "RUNNING", 90)])?.id).toBe("b");
  });
  it("is null with only a run, or only another day", () => {
    expect(joinedWorkout(DAY, [ex("c", "RUNNING", 90)])).toBeNull();
    expect(joinedWorkout(DAY, [ex("a", "STRENGTH_TRAINING", 40, "2026-01-01")])).toBeNull();
  });
});

describe("no gym data (demo)", () => {
  it("answers null or empty", async () => {
    expect(await getTrainingCard(ctx)).toBeNull();
    expect(await getGymDay(DAY, ctx)).toBeNull();
    expect((await getMuscleLoad(ctx)).hasData).toBe(false);
    expect((await getStrengthProgress(ctx)).hasData).toBe(false);
    expect(await getExerciseProgress("bench", ctx)).toBeNull();
    expect((await getActivities(30, ctx)).groups.flatMap((g) => g.items).some((i) => i.kind === "activity" && i.gym)).toBe(false);
  });
});

describe("with gym days", () => {
  it("getGymDay: exercises, top set, e1RM, new best, no workout", async () => {
    const c = await withGym();
    expect(await getGymDay(addDays(TODAY, -3), c)).toBeNull();
    const vm = (await getGymDay(DAY, c))!;
    expect(vm.exercises).toHaveLength(8);
    expect(vm.sets).toBe(9);
    expect(vm.exercises[0]).toMatchObject({ key: "ex0", topSet: [100, 12], newBest: false, volumeKg: 2200 });
    expect(vm.exercises[0].e1rm).toBeCloseTo(140, 5);
    expect(vm.title).toBe("Push · 8 exercises · 5.7 t");
    expect(vm.plan).toBe("training");
  });

  it("getGymDay joins the day's strength workout with its strain", async () => {
    const c = await withGym();
    await c.store.upsertExercises([ex("w1", "STRENGTH_TRAINING", 65, DAY)]);
    const vm = (await getGymDay(DAY, c))!;
    expect(vm.workout).toMatchObject({ id: "w1" });
    expect(vm.workout!.strain.value !== null || vm.workout!.strain.reason !== null).toBe(true);
  });

  it("getTrainingCard: verdict from today's Recovery, null reason when unscored", async () => {
    const c = await withGym();
    const card = (await getTrainingCard(c))!;
    expect(card.last.day).toBe(DAY);
    expect(card.last.exercises).toBe(8);
    if (card.recovery.value !== null) expect(card.readiness.verdict).not.toBeNull();
  });

  it("getTrainingCard without a scored Recovery gives verdict null and reason no_recovery", async () => {
    const s = new MemoryStore(); // no seed: no Recovery row for today
    await s.replaceGymDays(addDays(TODAY, -30), TODAY, [gymDay(DAY)], [set(DAY, 0, "bench", 80, 8)]);
    const card = (await getTrainingCard(mkCtx(s)))!;
    expect(card.recovery.value).toBeNull();
    expect(card.readiness).toMatchObject({ verdict: null, reason: "no_recovery" });
  });

  it("unmapped muscles: sets and volume still show, no muscle load, no-group title", async () => {
    const s = new MemoryStore();
    const sets = [set(DAY, 0, "mystery", 20, 10, []), set(DAY, 1, "odd", 30, 10, ["not-a-muscle"])];
    await s.replaceGymDays(addDays(TODAY, -30), TODAY, [gymDay(DAY)], sets);
    const c = mkCtx(s);
    const vm = (await getGymDay(DAY, c))!;
    expect(vm.exercises.map((e) => e.key)).toEqual(["mystery", "odd"]);
    expect(vm.volumeKg).toBe(500);
    expect(vm.muscles).toEqual([]);
    expect(vm.title).toBe("2 exercises · 0.5 t");
    const load = await getMuscleLoad(c);
    expect(load.muscles.every((m) => m.weekSets === 0 && m.ratio === 0 && m.lastDay === null)).toBe(true);
  });

  it("getGymDay keeps a make-up day's date only, even from a row stored as Gym Coach's text", async () => {
    const s = new MemoryStore();
    const row = (makeUpOf: string | null): GymDay => ({ ...gymDay(DAY), makeUpOf });
    await s.replaceGymDays(addDays(TODAY, -30), TODAY, [row("Friday's workout (missed on 2026-11-27)")], [set(DAY, 0, "bench", 100, 10)]);
    expect((await getGymDay(DAY, mkCtx(s)))!.makeUpOf).toBe("2026-11-27");
    await s.replaceGymDays(addDays(TODAY, -30), TODAY, [row("Friday's workout")], [set(DAY, 0, "bench", 100, 10)]);
    expect((await getGymDay(DAY, mkCtx(s)))!.makeUpOf).toBeNull();
  });

  it("an unmapped exercise adds to the day's volume beside a mapped one", async () => {
    const s = new MemoryStore();
    await s.replaceGymDays(addDays(TODAY, -30), TODAY, [gymDay(DAY)], [set(DAY, 0, "bench", 100, 10), set(DAY, 1, "mystery", 20, 10, [])]);
    const vm = (await getGymDay(DAY, mkCtx(s)))!;
    expect(vm.volumeKg).toBe(1200);
    expect(vm.title).toBe("Push · 2 exercises · 1.2 t");
    expect(vm.muscles).toEqual([{ muscle: "chest", sets: 1 }]);
  });

  it("getTrainingCard is null when the last gym day is older than 56 days", async () => {
    const s = new MemoryStore();
    await s.replaceGymDays("2026-01-01", TODAY, [gymDay("2026-07-01")], [set("2026-07-01", 0, "bench", 80, 8)]);
    expect(await getTrainingCard(mkCtx(s))).toBeNull();
  });

  it("getMuscleLoad: per-muscle level, ratio, lastDay and this week's sets; four weekly rows", async () => {
    const m = await getMuscleLoad(await withGym());
    expect(m.hasData).toBe(true);
    expect(m.weeks).toHaveLength(4);
    expect(m.range).toEqual([10, 20]);
    const chest = m.muscles.find((x) => x.muscle === "chest")!;
    expect(chest.lastDay).toBe(DAY);
    expect(chest.ratio).toBeGreaterThan(0);
    expect(m.muscles.find((x) => x.muscle === "quadriceps")!.lastDay).toBeNull();
  });

  it("getStrengthProgress: 12 weekly volumes, exercises by last trained", async () => {
    const p = await getStrengthProgress(await withGym());
    expect(p.weeks).toHaveLength(12);
    expect(p.exercises[0].lastDay).toBe(DAY);
    expect(p.exercises[p.exercises.length - 1].key).toBe("bench");
  });

  it("getExerciseProgress: history oldest first; unknown key null", async () => {
    const c = await withGym();
    const e = (await getExerciseProgress("bench", c))!;
    expect(e.history).toHaveLength(1);
    expect(e.bestE1rm).toBeCloseTo(80 * (1 + 8 / 30), 5);
    expect(await getExerciseProgress("nope", c)).toBeNull();
  });

  it("activities: a gym day without a workout adds a timeless row", async () => {
    const c = await withGym();
    const items = (await getActivities(30, c)).groups.find((g) => g.day === DAY)!.items;
    const row = items.find((i) => i.kind === "activity" && i.gym)!;
    expect(row.kind === "activity" && row.gym).toMatchObject({ day: DAY, exercises: 8, title: "Push · 8 exercises · 5.7 t" });
    expect(row.start).toBe(row.end);
  });

  it("activities: a gym day with a workout is one row carrying gym", async () => {
    const c = await withGym();
    await c.store.upsertExercises([ex("w1", "STRENGTH_TRAINING", 600, DAY)]);
    const items = (await getActivities(30, c)).groups.find((g) => g.day === DAY)!.items.filter((i) => i.kind === "activity" && i.gym);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: "w1", gym: { day: DAY } });
    expect(items[0].end).toBeGreaterThan(items[0].start);
  });

  it("activities: two strength workouts on a gym day: the longest carries gym, the other stays a plain row", async () => {
    const c = await withGym();
    await c.store.upsertExercises([ex("short", "STRENGTH_TRAINING", 400, DAY), ex("long", "STRENGTH_TRAINING", 650, DAY)]);
    const items = (await getActivities(30, c)).groups.find((g) => g.day === DAY)!.items;
    const withGymRows = items.filter((i) => i.kind === "activity" && i.gym);
    expect(withGymRows).toHaveLength(1);
    expect(withGymRows[0].id).toBe("long");
    expect(items.some((i) => i.id.startsWith("gym:"))).toBe(false);
    const short = items.find((i) => i.id === "short")!;
    expect(short.kind === "activity" && short.gym).toBeUndefined();
  });
});

describe("gym merge on Home and Strain", () => {
  const plain = async (): Promise<QueryCtx> => {
    const s = new MemoryStore();
    await seedDemo(s, { today: TODAY, timeZone: TZ, now: NOW });
    await runPipeline(s, PROFILE, { today: TODAY });
    return mkCtx(s);
  };
  const activitiesOf = (items: TimelineItem[]) => items.filter((i): i is ActivityItem => i.kind === "activity");

  it("getHome dials.vitals: hrv then rhr, usual from the baseline", async () => {
    const v = (await getHome(TODAY, ctx)).dials.vitals;
    expect(v.map((x) => x.key)).toEqual(["hrv", "rhr"]);
    for (const x of v) expect(x.usual === null || Number.isInteger(x.usual)).toBe(true);
    expect(v.some((x) => x.metric.value !== null && x.usual !== null)).toBe(true);
  });

  it("getHome: the day's longest strength workout carries gym; no second row", async () => {
    const c = await withGym();
    await c.store.upsertExercises([ex("short", "STRENGTH_TRAINING", 30, DAY), ex("long", "STRENGTH_TRAINING", 50, DAY)]);
    const items = activitiesOf((await getHome(DAY, c)).activities.items);
    const withGymRows = items.filter((i) => i.gym);
    expect(withGymRows).toHaveLength(1);
    expect(withGymRows[0].end - withGymRows[0].start).toBe(50 * 60_000);
    expect(items.some((i) => i.id === `gym:${DAY}`)).toBe(false);
  });

  it("getHome: a gym day without a Helio workout adds a row with no time", async () => {
    const c = await withGym();
    const row = (await getHome(DAY, c)).activities.items.find((i) => i.id === `gym:${DAY}`)!;
    expect(row.kind === "activity" && row.gym && row.start === row.end && row.strain.value === null && row.strain.reason === "no_data").toBe(true);
  });

  it("getStrain: joined row carries gym, gym-only row sorts last, strain unchanged", async () => {
    const withG = await withGym();
    const without = await plain();
    await withG.store.upsertExercises([ex("w1", "STRENGTH_TRAINING", 65, DAY)]);
    await without.store.upsertExercises([ex("w1", "STRENGTH_TRAINING", 65, DAY)]);
    const before = await getStrain(DAY, without);
    const after = await getStrain(DAY, withG);
    expect(after.strain).toEqual(before.strain);
    expect(after.summary).toEqual(before.summary);
    expect(after.activities.find((a) => a.id === "w1")!.gym).toMatchObject({ day: DAY });

    const gymOnly = await getStrain(DAY, await withGym());
    expect(gymOnly.activities[gymOnly.activities.length - 1].id).toBe(`gym:${DAY}`);
  });

  it("getStrain on today with strain so far: totals unchanged by gym data", async () => {
    const withG = await withGym();
    await withG.store.replaceGymDays(addDays(TODAY, -30), TODAY, [gymDay(TODAY)], [set(TODAY, 0, "bench", 80, 8)]);
    const without = await plain();
    const a = await getStrain(TODAY, withG);
    const b = await getStrain(TODAY, without);
    expect(a.strain).toEqual(b.strain);
    expect(a.summary).toEqual(b.summary);
    expect(a.activities.some((x) => x.gym)).toBe(true);
  });
});
