import { describe, expect, it } from "vitest";
import { APPLE_TYPES } from "./convert";
import { EXTRA_TYPES, displayName, displayUnit, groupOf, summarize, type ExtraType } from "./extras";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 7, 12);
const type = (name: string): ExtraType => {
  const t = EXTRA_TYPES.find((x) => x.name === name);
  if (!t) throw new Error(name);
  return t;
};

describe("Apple Health extras", () => {
  it("leaves out every type the engine already reads", () => {
    const engine = new Set(Object.values(APPLE_TYPES).flatMap((r) => r?.ids ?? []));
    expect(EXTRA_TYPES.some((t) => engine.has(t.id))).toBe(false);
    expect(EXTRA_TYPES.length).toBeGreaterThan(150);
    expect(new Set(EXTRA_TYPES.map((t) => t.id)).size).toBe(EXTRA_TYPES.length);
  });

  it("groups and names types", () => {
    expect(groupOf("DietaryCaffeine")).toBe("nutrition");
    expect(groupOf("WalkingHeartRateAverage")).toBe("heart");
    expect(groupOf("DistanceCycling")).toBe("activity");
    expect(groupOf("Headache")).toBe("symptoms");
    expect(groupOf("WalkingSpeed")).toBe("mobility");
    expect(displayName("DietaryVitaminB12")).toBe("Vitamin B12");
    expect(displayName("WalkingHeartRateAverage")).toBe("Walking Heart Rate Average");
    expect(type("DietaryCaffeine").cumulative).toBe(true);
    expect(type("WalkingSpeed").cumulative).toBe(false);
  });

  it("summarizes a reading: the newest value and the mean", () => {
    const s = summarize(type("WalkingSpeed"), [{ start: NOW - 2 * DAY, end: NOW - 2 * DAY, value: 1 }, { start: NOW - DAY, end: NOW - DAY, value: 2 }], "m/s", NOW, 0);
    expect(s).toMatchObject({ latest: 2, average: 1.5, count: null, unit: "m/s", latestAt: NOW - DAY });
  });

  it("summarizes a total: today's sum and the mean of days with data", () => {
    const s = summarize(type("DietaryCaffeine"), [
      { start: NOW - DAY, end: NOW - DAY, value: 100 },
      { start: NOW - 1000, end: NOW - 1000, value: 50 },
      { start: NOW - 2000, end: NOW - 2000, value: 30 },
    ], "mg", NOW, 0);
    expect(s).toMatchObject({ latest: 80, average: 90 });
  });

  it("counts category entries, and mindful sessions in minutes", () => {
    expect(summarize(type("Headache"), [{ start: NOW - DAY, end: NOW - DAY }, { start: NOW - 5, end: NOW - 5 }], null, NOW, 0)).toMatchObject({ count: 2, latest: null });
    expect(summarize(type("MindfulSession"), [{ start: NOW - 600_000, end: NOW }], null, NOW, 0)).toMatchObject({ count: 10 });
  });

  it("has no summary without data, never a zero", () => {
    expect(summarize(type("WalkingSpeed"), [], "m/s", NOW, 0)).toBeNull();
    expect(summarize(type("WalkingSpeed"), [{ start: NOW - DAY, end: NOW - DAY }], "m/s", NOW, 0)).toBeNull();
  });

  it("writes Apple Health's units", () => {
    expect(displayUnit("%")).toEqual({ label: "%", factor: 100 });
    expect(displayUnit("count/min").label).toBe("/min");
    expect(displayUnit(null).label).toBe("");
  });
});
