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

describe("forIos and the band's app", () => {
  it("names Zepp where the copy names Fitbit as the source, and leaves the Android-only Fitbit Air alone", () => {
    const out = forIos({
      a: "Pulse reads your Fitbit data from Health Connect.",
      b: "Start or log the workout in the Fitbit app.",
      c: "In Google Health, open your Fitbit Air › Connections.",
    });
    expect(out.a).toBe("Pulse reads your Zepp data from Apple Health.");
    expect(out.b).toBe("Start or log the workout in the Zepp app.");
    expect(out.c).toContain("Fitbit Air");
  });

  it("calls the device itself the band: Zepp is the app", () => {
    const out = forIos({ a: "Measured by your Fitbit.", b: "Your Fitbit, scored every morning", c: "Until your Fitbit syncs, from your Fitbit’s heart rate." });
    expect(out).toEqual({ a: "Measured by your band.", b: "Your band, scored every morning", c: "Until your band syncs, from your band’s heart rate." });
  });

  it("drops the claims that blood oxygen isn't shared, which Apple Health does share", () => {
    const out = forIos({
      note: "The morning reading from the Fitbit app (Google Health doesn’t share blood oxygen with Health Connect).",
      rec: "There is no score rather than a guess. Blood oxygen is not used: Fitbit does not share it with Health Connect. Recovery is an estimate.",
    });
    expect(out.note).toBe("The morning reading from the Zepp app.");
    expect(out.rec).toBe("There is no score rather than a guess. Blood oxygen is not used. Recovery is an estimate.");
  });
});

describe("live heart rate on iOS", () => {
  it("points to Zepp's Heart Rate Broadcast and iOS's Bluetooth setting", () => {
    const out = forIos({ a: "Pulse needs the Nearby devices permission.", b: "Allow it in Android settings › Apps › Pulse › Permissions.", c: "Turn on Share heart rate in Google Health." });
    expect(out).toEqual({ a: "Pulse needs the Bluetooth permission.", b: "Allow it in Settings › Pulse › Bluetooth.", c: "Turn on Heart Rate Broadcast in Zepp." });
  });
});
