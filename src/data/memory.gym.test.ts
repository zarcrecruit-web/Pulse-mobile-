import { describe, expect, it } from "vitest";
import { openMemoryStore } from "./memory";
import type { GymDay, GymSet } from "./types";

const day = (d: string, plan: GymDay["plan"] = "training"): GymDay => ({ day: d, plan, makeUpOf: null, fetchedTs: 1000 });
const set = (d: string, ord: number, kg = 60): GymSet => ({
  day: d, ord, exerciseKey: "bench", exerciseName: "Bench Press", primary: ["chest"], secondary: ["triceps", "shoulders"], kg, reps: 8,
});

describe("gym days and sets", () => {
  it("round-trips arrays and orders sets by day then ord", async () => {
    const store = openMemoryStore();
    await store.replaceGymDays("2026-12-01", "2026-12-03", [day("2026-12-02"), day("2026-12-01", "rest")], [set("2026-12-02", 1), set("2026-12-01", 0), set("2026-12-02", 0)]);
    expect((await store.gymSets("2026-12-01", "2026-12-03")).map((s) => `${s.day}:${s.ord}`)).toEqual(["2026-12-01:0", "2026-12-02:0", "2026-12-02:1"]);
    expect((await store.gymSets("2026-12-02", "2026-12-02"))[0]).toEqual(set("2026-12-02", 0));
    expect((await store.gymDays("2026-12-01", "2026-12-03")).map((d) => d.day)).toEqual(["2026-12-01", "2026-12-02"]);
  });

  it("removes a day missing from a re-import with its sets, keeping days outside the range", async () => {
    const store = openMemoryStore();
    await store.replaceGymDays("2026-12-01", "2026-12-05", [day("2026-12-01"), day("2026-12-02"), day("2026-12-05")], [set("2026-12-01", 0), set("2026-12-02", 0), set("2026-12-05", 0)]);
    await store.replaceGymDays("2026-12-02", "2026-12-03", [day("2026-12-03")], [set("2026-12-03", 0)]);
    expect((await store.gymDays("2026-12-01", "2026-12-05")).map((d) => d.day)).toEqual(["2026-12-01", "2026-12-03", "2026-12-05"]);
    expect((await store.gymSets("2026-12-01", "2026-12-05")).map((s) => s.day)).toEqual(["2026-12-01", "2026-12-03", "2026-12-05"]);
  });

  it("gymDays excludes days outside the range", async () => {
    const store = openMemoryStore();
    await store.replaceGymDays("2026-11-30", "2026-12-04", ["2026-11-30", "2026-12-01", "2026-12-03", "2026-12-04"].map((d) => day(d)), []);
    expect((await store.gymDays("2026-12-01", "2026-12-03")).map((d) => d.day)).toEqual(["2026-12-01", "2026-12-03"]);
  });

  it("a full-range replace with nothing clears everything", async () => {
    const store = openMemoryStore();
    await store.replaceGymDays("2026-12-01", "2026-12-01", [day("2026-12-01")], [set("2026-12-01", 0)]);
    await store.replaceGymDays("0000-01-01", "9999-12-31", [], []);
    expect(await store.gymDays("0000-01-01", "9999-12-31")).toEqual([]);
    expect(await store.gymSets("0000-01-01", "9999-12-31")).toEqual([]);
  });

  it("clearImported leaves gym rows alone", async () => {
    const store = openMemoryStore();
    await store.replaceGymDays("2026-12-01", "2026-12-01", [day("2026-12-01")], [set("2026-12-01", 0)]);
    await store.clearImported({ from: "2026-01-01", to: "2026-12-31" }, 0, 2_000_000_000);
    expect(await store.gymDays("2026-12-01", "2026-12-01")).toHaveLength(1);
    expect(await store.gymSets("2026-12-01", "2026-12-01")).toHaveLength(1);
  });

  it("clearAll leaves no gym rows", async () => {
    const store = openMemoryStore();
    await store.replaceGymDays("2026-12-01", "2026-12-01", [day("2026-12-01")], [set("2026-12-01", 0)]);
    await store.clearAll();
    expect(await store.gymDays("0000-01-01", "9999-12-31")).toEqual([]);
    expect(await store.gymSets("0000-01-01", "9999-12-31")).toEqual([]);
  });
});
