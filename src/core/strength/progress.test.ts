import { describe, expect, it } from "vitest";
import type { GymSet } from "@/data/types";
import type { SessionLoad } from "./load";
import { exerciseHistory, weeklySets, weeklyVolume, WEEKLY_SETS_RANGE } from "./progress";

const set = (day: string, kg: number, reps: number, key = "bench", ord = 0): GymSet => ({ day, ord, exerciseKey: key, exerciseName: key, primary: [], secondary: [], kg, reps });

describe("exerciseHistory", () => {
  it("flags a new best only when e1RM beats every earlier day", () => {
    const h = exerciseHistory([set("2026-03-01", 49, 12), set("2026-03-03", 50, 12), set("2026-03-05", 40, 10), set("2026-03-02", 20, 5, "other")], "bench");
    expect(h.map((d) => d.day)).toEqual(["2026-03-01", "2026-03-03", "2026-03-05"]);
    expect(h.map((d) => d.newBest)).toEqual([false, true, false]);
    expect(h[1].topSet).toEqual([50, 12]);
    expect(h[1].volume).toBe(600);
    expect(h[1].bestE1rm).toBeCloseTo(70);
  });
  it("bodyweight days have no e1RM and never a new best", () => {
    const h = exerciseHistory([set("2026-03-01", 0, 8), set("2026-03-01", 0, 12, "bench", 1), set("2026-03-02", 20, 5)], "bench");
    expect(h[0]).toEqual({ day: "2026-03-01", bestE1rm: null, topSet: [0, 12], volume: 0, newBest: false });
    expect(h[1].newBest).toBe(false);
  });
});

describe("weeklyVolume", () => {
  it("sums kg x reps in Monday-start weeks, empty weeks included", () => {
    // 2026-03-08 is a Sunday; 2026-03-09 a Monday
    const v = weeklyVolume([set("2026-03-08", 10, 10), set("2026-03-09", 20, 5), set("2026-03-10", 0, 20), set("2026-02-20", 100, 1)], 3, "2026-03-11");
    expect(v).toEqual([
      { weekStart: "2026-02-23", volume: 0 },
      { weekStart: "2026-03-02", volume: 100 },
      { weekStart: "2026-03-09", volume: 100 },
    ]);
  });
});

describe("weekly totals stop at today", () => {
  it("weeklyVolume skips sets after today", () => {
    const v = weeklyVolume([set("2026-03-10", 10, 10), set("2026-03-12", 10, 10)], 1, "2026-03-11");
    expect(v).toEqual([{ weekStart: "2026-03-09", volume: 100 }]);
  });
  it("weeklySets skips sessions after today", () => {
    const s: SessionLoad[] = [
      { day: "2026-03-10", ts: 1, byMuscle: { chest: 2 } },
      { day: "2026-03-12", ts: 2, byMuscle: { chest: 5 } },
    ];
    expect(weeklySets(s, 1, "2026-03-11", "Asia/Qatar")).toEqual([{ weekStart: "2026-03-09", byMuscle: { chest: 2 } }]);
  });
});

describe("weeklySets", () => {
  it("sums session byMuscle per week", () => {
    const s: SessionLoad[] = [
      { day: "2026-03-09", ts: 1, byMuscle: { chest: 3 } },
      { day: "2026-03-11", ts: 2, byMuscle: { chest: 2, biceps: 1 } },
      { day: "2026-03-05", ts: 0, byMuscle: { abs: 4 } },
    ];
    expect(weeklySets(s, 2, "2026-03-11", "Asia/Qatar")).toEqual([
      { weekStart: "2026-03-02", byMuscle: { abs: 4 } },
      { weekStart: "2026-03-09", byMuscle: { chest: 5, biceps: 1 } },
    ]);
    expect(WEEKLY_SETS_RANGE).toEqual([10, 20]);
  });
});
