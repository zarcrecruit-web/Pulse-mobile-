import { describe, expect, it } from "vitest";
import { freshnessAt, typicalSession } from "./freshness";
import type { SessionLoad } from "./load";

const D = 86_400;
const T0 = 1_800_000_000;
const sess = (i: number, chest: number): SessionLoad => ({ day: `2026-01-${String(i + 1).padStart(2, "0")}`, ts: T0 + i * D, byMuscle: { chest } });

describe("typicalSession", () => {
  it("median of sessions when at least 3", () => {
    expect(typicalSession([sess(0, 4), sess(1, 8), sess(2, 6)], "chest", T0 + 3 * D)).toBe(6);
  });
  it("even count averages the middle two", () => {
    expect(typicalSession([sess(0, 4), sess(1, 8), sess(2, 6), sess(3, 10)], "chest", T0 + 4 * D)).toBe(7);
  });
  it("defaults to 6 under 3 sessions", () => {
    expect(typicalSession([sess(0, 1), sess(1, 1)], "chest", T0 + 3 * D)).toBe(6);
  });
});

describe("freshnessAt", () => {
  const at = (load: number) => {
    // one session at ts, no decay when asked at the same instant
    const s = [{ ...sess(0, load) }];
    return freshnessAt(s, "chest", s[0].ts);
  };
  it("levels against the default typical of 6", () => {
    expect(at(1.2).level).toBe("fresh");
    expect(at(1.2).ratio).toBeCloseTo(0.2);
    expect(at(2.4).level).toBe("recovering");
    expect(at(3.9).level).toBe("loaded");
  });
  it("lastDay and causality", () => {
    const s = [sess(0, 3), sess(5, 3)];
    expect(freshnessAt(s, "chest", T0 + 2 * D).lastDay).toBe("2026-01-01");
    expect(freshnessAt(s, "biceps", T0 + 2 * D).lastDay).toBeNull();
  });
});
