// The Apple HRV night summary: how many SDNN readings Zepp wrote inside each night's main sleep and in the morning.
import { describe, expect, it } from "vitest";

import { toSleepSessions } from "./convert";
import { hrvReportText, summarizeHrvNights } from "./hrvCheck";
import { APPLE_SLEEP, type AppleSample } from "./types";

const TZ = "Asia/Qatar";
const at = (day: string, time: string) => new Date(`${day}T${time}+03:00`);
const ZEPP = { bundleIdentifier: "com.huami.watch", name: "Zepp" };
const IPHONE = { bundleIdentifier: "com.apple.health.3F2A", name: "iPhone" };
let n = 0;
const s = (source: AppleSample["source"], start: Date, end: Date, extra: Partial<AppleSample>): AppleSample => ({ uuid: `h${++n}`, typeId: "", startDate: start, endDate: end, source, ...extra });
const hrv = (day: string, time: string, ms: number, source = ZEPP) => s(source, at(day, time), at(day, time), { quantity: ms });

/** A night 23:00 (Nov 30) → 07:00 (Dec 1). */
const night = toSleepSessions([s(ZEPP, at("2026-11-30", "23:00:00"), at("2026-12-01", "07:00:00"), { value: APPLE_SLEEP.asleepCore })]);
const DAYS = ["2026-12-02", "2026-12-01"];

describe("summarizeHrvNights", () => {
  it("counts samples inside the main sleep, through two minutes after it ends", () => {
    const [, dec1] = summarizeHrvNights([hrv("2026-12-01", "02:00:00", 41.4), hrv("2026-12-01", "07:01:00", 39)], night, TZ, DAYS);
    expect(dec1).toMatchObject({ day: "2026-12-01", inSleep: 2, morning: 0, values: [41.4, 39] });
  });

  it("counts morning samples outside the sleep separately", () => {
    const [, dec1] = summarizeHrvNights([hrv("2026-12-01", "09:30:00", 35)], night, TZ, DAYS);
    expect(dec1).toMatchObject({ inSleep: 0, morning: 1 });
  });

  it("reports a night with no samples as zero and zero", () => {
    const [dec2] = summarizeHrvNights([], night, TZ, DAYS);
    expect(dec2).toEqual({ day: "2026-12-02", inSleep: 0, morning: 0, values: [], sources: [] });
  });

  it("lists each source once per night", () => {
    const [, dec1] = summarizeHrvNights([hrv("2026-12-01", "02:00:00", 41), hrv("2026-12-01", "03:00:00", 44), hrv("2026-12-01", "08:00:00", 50, IPHONE)], night, TZ, DAYS);
    expect(dec1.sources).toEqual(["Zepp", "iPhone"]);
  });
});

describe("hrvReportText", () => {
  it("rounds values to whole milliseconds", () => {
    const text = hrvReportText(summarizeHrvNights([hrv("2026-12-01", "02:00:00", 41.4), hrv("2026-12-01", "03:00:00", 38.6)], night, TZ, DAYS));
    expect(text).toContain("2026-12-01");
    expect(text).toContain("41, 39");
    expect(text).not.toContain("41.4");
  });
});
