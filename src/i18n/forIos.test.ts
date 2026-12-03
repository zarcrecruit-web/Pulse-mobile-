import { describe, expect, it } from "vitest";
import { forIos } from "./forIos";
import { resources } from "./resources";

const strings = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(strings) : []);

describe("forIos", () => {
  it("leaves no English string naming Health Connect or Google Health", () => {
    const en = strings(forIos(resources).en);
    expect(en.length).toBeGreaterThan(100);
    expect(en.filter((s) => s.includes("Health Connect"))).toEqual([]);
    expect(en.filter((s) => s.includes("Google Health"))).toEqual([]);
  });

  it("keeps interpolation tokens", () => {
    expect(forIos({ a: "{{count}} records in Health Connect" })).toEqual({ a: "{{count}} records in Apple Health" });
  });

  it("names Zepp where the copy named Google Health", () => {
    expect(forIos({ a: "Open Google Health, then reconnect." }).a).toBe("Open Zepp, then reconnect.");
  });

  it("does not change the object it was given", () => {
    const input = { a: { b: "Health Connect" } };
    forIos(input);
    expect(input.a.b).toBe("Health Connect");
  });
});
