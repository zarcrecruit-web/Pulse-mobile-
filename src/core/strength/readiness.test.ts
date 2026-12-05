import { describe, expect, it } from "vitest";
import { fromWall } from "@/lib/time";
import { readiness } from "./readiness";
import type { SessionLoad } from "./load";
import { MUSCLES, type Muscle } from "./muscles";

const TZ = "Asia/Qatar";
const DAY = "2026-03-10";
const at = (day: string, hh = "18:00") => fromWall(`${day}T${hh}`, TZ);
const sess = (day: string, muscles: Muscle[], n: number, hh?: string): SessionLoad => ({
  day,
  ts: at(day, hh),
  byMuscle: Object.fromEntries(muscles.map((m) => [m, n])),
});
const PUSH: Muscle[] = ["chest", "deltoids", "triceps"];
const PULL: Muscle[] = ["upper-back", "trapezius", "biceps", "forearm"];
const LEGS: Muscle[] = ["quadriceps", "hamstring", "gluteal", "calves", "adductors"];

describe("readiness", () => {
  it("maps recovery to a verdict", () => {
    expect(readiness([], 72, DAY, TZ).verdict).toBe("ready");
    expect(readiness([], 50, DAY, TZ).verdict).toBe("light");
    const rest = readiness([], 20, DAY, TZ);
    expect(rest.verdict).toBe("rest");
    expect(rest.suggest).toBeNull();
  });
  it("null recovery has no verdict but lists freshness", () => {
    const r = readiness([], null, DAY, TZ);
    expect(r.verdict).toBeNull();
    expect(r.reason).toBe("no_recovery");
    expect(r.recovery).toBeNull();
    expect(r.fresh).toEqual([...MUSCLES]);
    expect(r.suggest).toBeNull();
  });
  it("suggests the longest untrained group among fully fresh ones", () => {
    const s = [sess("2026-03-05", LEGS, 3), sess("2026-03-07", PULL, 3), sess("2026-03-08", ["abs"], 1), sess("2026-03-09", PUSH, 6)];
    const r = readiness(s, 80, DAY, TZ);
    expect(r.loaded.concat(r.recovering)).toEqual(expect.arrayContaining(["chest"]));
    expect(r.suggest).toBe("legs");
  });
  it("a never-trained group counts as oldest", () => {
    expect(readiness([sess("2026-03-01", PUSH, 3)], 80, DAY, TZ).suggest).toBe("pull");
  });
  it("suggests null when every group has a non-fresh primary", () => {
    const s = [sess("2026-03-09", [...PUSH, ...PULL, ...LEGS, "abs"], 6)];
    expect(readiness(s, 80, DAY, TZ).suggest).toBeNull();
  });
  it("ignores a session logged later the same day (causality)", () => {
    const s = [sess(DAY, PUSH, 10)];
    const r = readiness(s, 80, DAY, TZ);
    expect(r.fresh).toEqual([...MUSCLES]);
  });
});
