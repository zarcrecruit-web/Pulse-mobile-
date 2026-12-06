import { describe, expect, it } from "vitest";
import { barFraction, vitalParts } from "./hero";

describe("Home hero helpers", () => {
  it("barFraction fills at 100 and clamps", () => {
    expect(barFraction(null)).toBe(0);
    expect(barFraction(45)).toBe(0.45);
    expect(barFraction(112)).toBe(1);
    expect(barFraction(-3)).toBe(0);
  });
  it("vitalParts leaves out a missing vital and rounds", () => {
    expect(
      vitalParts([
        { key: "hrv", metric: { value: 61.6, reason: null, provisional: false }, usual: 55 },
        { key: "rhr", metric: { value: null, reason: "no_data", provisional: false }, usual: 54 },
      ]),
    ).toEqual([{ key: "hrv", value: 62, usual: 55 }]);
    expect(vitalParts([])).toEqual([]);
  });
});
