// Apple Health → Health Connect record shapes: plain sample objects, no native module.
import { describe, expect, it } from "vitest";

import { mapSleep, SleepStageType } from "@/health/import";
import { toHeartRate, toSleepSessions } from "./convert";
import { APPLE_SLEEP, type AppleSample } from "./types";

const TZ = "Asia/Qatar"; // UTC+03:00, no daylight saving
const at = (day: string, time: string) => new Date(`${day}T${time}+03:00`);
const ZEPP = { bundleIdentifier: "com.huami.watch", name: "Zepp" };
const HEALTH = { bundleIdentifier: "com.apple.health", name: "Health" };

let n = 0;
const sample = (source: AppleSample["source"], start: Date, end: Date, extra: Partial<AppleSample> = {}): AppleSample => ({
  uuid: `u${++n}`,
  startDate: start,
  endDate: end,
  source,
  ...extra,
});
const sleep = (source: AppleSample["source"], day1: string, from: string, day2: string, to: string, value: number) =>
  sample(source, at(day1, from), at(day2, to), { value });

/** A Zepp night: in bed 22:40 → 06:50, staged core / deep / REM / awake / core. */
const zeppNight = () => [
  sleep(ZEPP, "2026-11-30", "22:40:00", "2026-12-01", "06:50:00", APPLE_SLEEP.inBed),
  sleep(ZEPP, "2026-11-30", "23:00:00", "2026-12-01", "01:00:00", APPLE_SLEEP.asleepCore),
  sleep(ZEPP, "2026-12-01", "01:00:00", "2026-12-01", "02:00:00", APPLE_SLEEP.asleepDeep),
  sleep(ZEPP, "2026-12-01", "02:00:00", "2026-12-01", "03:00:00", APPLE_SLEEP.asleepREM),
  sleep(ZEPP, "2026-12-01", "03:00:00", "2026-12-01", "03:05:00", APPLE_SLEEP.awake),
  sleep(ZEPP, "2026-12-01", "03:05:00", "2026-12-01", "06:40:00", APPLE_SLEEP.asleepCore),
];

describe("toSleepSessions", () => {
  it("groups one source's samples into one session", () => {
    const [s, ...rest] = toSleepSessions(zeppNight());
    expect(rest).toHaveLength(0);
    expect(new Date(s.startTime).getTime()).toBe(at("2026-11-30", "22:40:00").getTime());
    expect(new Date(s.endTime).getTime()).toBe(at("2026-12-01", "06:50:00").getTime());
    const { LIGHT, DEEP, REM, AWAKE } = SleepStageType;
    expect(s.stages?.map((x) => x.stage)).toEqual([LIGHT, DEEP, REM, AWAKE, LIGHT]);
    expect(s.metadata?.dataOrigin).toBe("com.huami.watch");
  });

  it("keeps only the staged source when two sources record the same night", () => {
    const healthInBed = sleep(HEALTH, "2026-11-30", "22:30:00", "2026-12-01", "07:00:00", APPLE_SLEEP.inBed);
    const sessions = toSleepSessions([healthInBed, ...zeppNight()]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].metadata?.dataOrigin).toBe("com.huami.watch");
  });

  it("keeps an unstaged source's night when no other source covers it", () => {
    const healthInBed = sleep(HEALTH, "2026-12-01", "22:30:00", "2026-12-02", "07:00:00", APPLE_SLEEP.inBed);
    const sessions = toSleepSessions([...zeppNight(), healthInBed]);
    expect(sessions.map((s) => s.metadata?.dataOrigin)).toEqual(["com.huami.watch", "com.apple.health"]);
    expect(sessions[1].stages).toEqual([]);
  });

  it("splits a source's samples at a gap over 60 minutes", () => {
    const nap = sleep(ZEPP, "2026-12-01", "14:00:00", "2026-12-01", "14:40:00", APPLE_SLEEP.asleepCore);
    expect(toSleepSessions([...zeppNight(), nap])).toHaveLength(2);
  });

  it("maps asleepUnspecified to SLEEPING", () => {
    const [s] = toSleepSessions([sleep(ZEPP, "2026-11-30", "23:00:00", "2026-12-01", "06:00:00", APPLE_SLEEP.asleepUnspecified)]);
    expect(s.stages?.map((x) => x.stage)).toEqual([SleepStageType.SLEEPING]);
  });

  it("maps a night across midnight to the wake day", () => {
    const { sessions } = mapSleep(toSleepSessions(zeppNight()), TZ);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].day).toBe("2026-12-01");
    expect(sessions[0].isMain).toBe(true);
  });
});

describe("toHeartRate", () => {
  it("makes one record per sample", () => {
    const xs = [60, 62, 58].map((bpm, i) => sample(ZEPP, at("2026-12-01", `10:0${i}:00`), at("2026-12-01", `10:0${i}:00`), { quantity: bpm }));
    const records = toHeartRate(xs);
    expect(records).toHaveLength(3);
    expect(records[1].samples).toEqual([{ time: at("2026-12-01", "10:01:00").toISOString(), beatsPerMinute: 62 }]);
    expect(records[1].startTime).toBe(at("2026-12-01", "10:01:00").toISOString());
    expect(records[1].metadata?.dataOrigin).toBe("com.huami.watch");
  });
});
