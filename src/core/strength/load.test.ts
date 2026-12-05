import { describe, expect, it } from "vitest";
import type { GymSet } from "@/data/types";
import { loadAt, sessionLoads, type SessionLoad } from "./load";

const TZ = "Asia/Qatar";
const set = (day: string, kg: number, reps: number, o: Partial<GymSet> = {}): GymSet => ({
  day, ord: 0, exerciseKey: "chestpress", exerciseName: "Chest press", primary: ["chest"], secondary: ["deltoids", "triceps"], kg, reps, ...o,
});

describe("sessionLoads", () => {
  it("first set has intensity 1, secondaries half", () => {
    const [s] = sessionLoads([set("2026-01-01", 49, 12)], TZ);
    expect(s.byMuscle).toEqual({ chest: 1, deltoids: 0.5, triceps: 0.5 });
  });
  it("lighter set scales by e1RM ratio", () => {
    const out = sessionLoads([set("2026-01-01", 49, 12), set("2026-01-02", 35, 12)], TZ);
    expect(out[1].byMuscle.chest).toBeCloseTo(0.714, 3);
  });
  it("clamps to the minimum", () => {
    const out = sessionLoads([set("2026-01-01", 49, 12), set("2026-01-02", 10, 12)], TZ);
    expect(out[1].byMuscle.chest).toBe(0.6);
  });
  it("same-day sets do not raise each other's best", () => {
    const [s] = sessionLoads([set("2026-01-01", 49, 12), set("2026-01-01", 35, 12)], TZ);
    expect(s.byMuscle.chest).toBe(2);
  });
  it("bodyweight set is 0.8", () => {
    const [s] = sessionLoads([set("2026-01-01", 0, 75, { exerciseKey: "plank", primary: ["abs"], secondary: [] })], TZ);
    expect(s.byMuscle.abs).toBeCloseTo(0.8);
  });
  it("empty primary adds nothing; unknown ids ignored", () => {
    const [s] = sessionLoads([set("2026-01-01", 20, 10, { primary: [], secondary: [] }), set("2026-01-01", 20, 10, { primary: ["wing"], secondary: [] })], TZ);
    expect(s.byMuscle).toEqual({});
  });
  it("session is 18:00 local", () => {
    const [s] = sessionLoads([set("2026-01-01", 49, 12)], TZ);
    expect(s.ts).toBe(Date.parse("2026-01-01T15:00:00Z") / 1000);
  });
});

describe("loadAt", () => {
  const s: SessionLoad = { day: "2026-01-01", ts: 1_000_000, byMuscle: { chest: 3 } };
  it("decays by half-life", () => {
    expect(loadAt([s], "chest", s.ts + 48 * 3600)).toBeCloseTo(1.5, 4);
    expect(loadAt([s], "chest", s.ts + 24 * 3600)).toBeCloseTo(2.1213, 4);
  });
  it("ignores later sessions", () => {
    expect(loadAt([s], "chest", s.ts - 1)).toBe(0);
  });
});
