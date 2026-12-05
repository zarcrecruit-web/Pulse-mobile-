import { describe, expect, it } from "vitest";
import { GymError } from "./error";
import { parseGymPayload } from "./payload";

const MUSCLES = ["chest", "deltoids", "biceps", "triceps", "forearm", "abs", "obliques", "quadriceps", "adductors", "hamstring", "gluteal", "calves", "trapezius", "upper-back", "lower-back"];
const spec = () => ({
  ok: true, v: 1, from: "2026-11-01", to: "2026-12-05", tz: "Asia/Qatar", muscles: MUSCLES,
  days: [{ date: "2026-11-29", plan: "training", make_up_of: "Friday's workout (missed on 2026-11-27)",
    exercises: [{ key: "chestpress", name: "Machine chest press", primary: ["chest"], secondary: ["deltoids", "triceps"], sets: [[35, 12], [42, 12], [49, 12]] }] }],
  updated: "2026-12-05T10:12:00Z",
});
const withSets = (sets: unknown[], extra: object = {}) => {
  const j = spec();
  Object.assign(j.days[0]!.exercises[0]!, { sets, ...extra });
  return j;
};

describe("parseGymPayload", () => {
  it("maps the spec example", () => {
    const p = parseGymPayload(spec(), 1000);
    expect(p.from).toBe("2026-11-01");
    expect(p.to).toBe("2026-12-05");
    expect(p.days).toHaveLength(1);
    expect(p.days[0]!.day).toEqual({ day: "2026-11-29", plan: "training", makeUpOf: "2026-11-27", fetchedTs: 1000 });
    const sets = p.days[0]!.sets;
    expect(sets.map((s) => s.ord)).toEqual([0, 1, 2]);
    expect(sets[1]).toEqual({ day: "2026-11-29", ord: 1, exerciseKey: "chestpress", exerciseName: "Machine chest press", primary: ["chest"], secondary: ["deltoids", "triceps"], kg: 42, reps: 12 });
  });

  it("numbers sets across the whole day and keeps float weights and a null plan", () => {
    const j = spec();
    j.days[0]!.plan = null as never;
    (j.days[0]!.make_up_of as unknown) = null;
    j.days[0]!.exercises.push({ key: "curl", name: "Curl", primary: ["biceps"], secondary: [], sets: [[8.8, 12], [8.8, 10]] });
    const p = parseGymPayload(j, 1);
    expect(p.days[0]!.day.plan).toBeNull();
    expect(p.days[0]!.day.makeUpOf).toBeNull();
    expect(p.days[0]!.sets.map((s) => s.ord)).toEqual([0, 1, 2, 3, 4]);
    expect(p.days[0]!.sets[3]!.kg).toBe(8.8);
  });

  it("keeps make_up_of only as the ISO date in Gym Coach's text", () => {
    // The exact string Gym Coach's pulse-lib.php sends for a make-up day with a missed date.
    expect(parseGymPayload(spec(), 1).days[0]!.day.makeUpOf).toBe("2026-11-27");
    for (const text of ["Friday's workout", "Saturday", "", "missed on 2026-99-99", 42]) {
      const j = spec();
      (j.days[0]!.make_up_of as unknown) = text;
      expect(parseGymPayload(j, 1).days[0]!.day.makeUpOf).toBeNull();
    }
  });

  it("drops a set with fewer than one rep", () => {
    const p = parseGymPayload(withSets([[100, 0], [0, 0], [35, 0.5], [35, 12]]), 1);
    expect(p.days[0]!.sets).toHaveLength(1);
    expect(p.days[0]!.sets[0]).toMatchObject({ ord: 0, kg: 35, reps: 12 });
    expect(parseGymPayload(withSets([[100, 0]]), 1).days).toEqual([]);
  });

  it("keeps a bodyweight set at 0 kg", () => {
    expect(parseGymPayload(withSets([[0, 30]]), 1).days[0]!.sets[0]).toMatchObject({ kg: 0, reps: 30 });
  });

  it("rejects another version", () => {
    expect(() => parseGymPayload({ ...spec(), v: 2 }, 1)).toThrow(GymError);
    try {
      parseGymPayload({ ...spec(), v: 2 }, 1);
    } catch (e) {
      expect((e as GymError).code).toBe("bad_payload");
    }
    expect(() => parseGymPayload(null, 1)).toThrow(GymError);
    expect(() => parseGymPayload({ ...spec(), days: "x" }, 1)).toThrow(GymError);
  });

  it("drops a muscle outside the 15", () => {
    const p = parseGymPayload(withSets([[35, 12]], { primary: ["chest", "wings"], secondary: ["pecs"] }), 1);
    expect(p.days[0]!.sets[0]!.primary).toEqual(["chest"]);
    expect(p.days[0]!.sets[0]!.secondary).toEqual([]);
  });

  it("drops a set with negative or non-number kg or reps", () => {
    const p = parseGymPayload(withSets([[-1, 12], [35, -2], ["35", 12], [35, "12"], [35], [35, 12]]), 1);
    expect(p.days[0]!.sets).toHaveLength(1);
    expect(p.days[0]!.sets[0]!.ord).toBe(0);
  });

  it("drops a day with no valid sets, no exercises or a bad date", () => {
    expect(parseGymPayload(withSets([[-1, 12], ["x", 1]]), 1).days).toEqual([]);
    expect(parseGymPayload(withSets([]), 1).days).toEqual([]);
    const j = spec();
    j.days[0]!.exercises = [];
    expect(parseGymPayload(j, 1).days).toEqual([]);
    delete (j.days[0] as { exercises?: unknown }).exercises;
    expect(parseGymPayload(j, 1).days).toEqual([]);
    for (const date of ["bad", "", "2026-1-5"]) {
      const k = spec();
      k.days[0]!.date = date;
      expect(parseGymPayload(k, 1).days).toEqual([]);
    }
  });

  it("merges a repeated date into one day with ords continuing", () => {
    const j = spec();
    j.days.push({ ...structuredClone(j.days[0]!), plan: "rest" });
    const p = parseGymPayload(j, 1);
    expect(p.days).toHaveLength(1);
    expect(p.days[0]!.day.plan).toBe("training");
    expect(p.days[0]!.sets.map((s) => s.ord)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
