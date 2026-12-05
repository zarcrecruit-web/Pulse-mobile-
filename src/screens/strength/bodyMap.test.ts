import { describe, expect, it } from "vitest";
import { MUSCLES } from "@/core/strength/muscles";
import { bodySide, fillFor, MM_SKIP, pathCounts } from "./bodyMap";

describe("fillFor", () => {
  it("gives each freshness level its data colour and no level the muted one", () => {
    expect(fillFor("fresh")).toBe("optimal");
    expect(fillFor("recovering")).toBe("warning");
    expect(fillFor("loaded")).toBe("recovery-red");
    expect(fillFor(null)).toBe("muted");
  });
});

describe("body map", () => {
  for (const sex of ["male", "female"] as const) {
    it(`has paths for every one of the 15 muscles (${sex})`, () => {
      const counts = pathCounts(sex);
      expect(MUSCLES).toHaveLength(15);
      for (const m of MUSCLES) expect(counts[m], m).toBeGreaterThan(0);
    });

    it(`skips Gym Coach's sub-regions and draws the rotator cuff as upper back (${sex})`, () => {
      for (const side of ["front", "back"] as const) {
        const parts = bodySide(sex, side).parts;
        expect(parts.some((p) => MM_SKIP.has(p.id))).toBe(false);
        const cuff = parts.find((p) => p.id === "rotator-cuff");
        if (cuff) expect(cuff.muscle).toBe("upper-back");
        expect(parts.filter((p) => p.muscle === null).every((p) => p.kind !== "muscle")).toBe(true);
      }
    });
  }
});
