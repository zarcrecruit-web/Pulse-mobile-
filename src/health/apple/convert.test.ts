// Apple Health → Health Connect record shapes: plain sample objects, no native module.
import { describe, expect, it } from "vitest";

import { ExerciseType, MenstruationFlow, mapSleep, mapSteps, OvulationTestResult, SleepStageType } from "@/health/import";
import { APPLE_TYPES, convertFor, toHeartRate, toSleepSessions, unitFor } from "./convert";
import { APPLE_SLEEP, type AppleSample, type AppleWorkout } from "./types";

const TZ = "Asia/Qatar"; // UTC+03:00, no daylight saving
const at = (day: string, time: string) => new Date(`${day}T${time}+03:00`);
const ZEPP = { bundleIdentifier: "com.huami.watch", name: "Zepp" };
const HEALTH = { bundleIdentifier: "com.apple.health", name: "Health" };

let n = 0;
const sample = (source: AppleSample["source"], start: Date, end: Date, extra: Partial<AppleSample> = {}): AppleSample => ({
  uuid: `u${++n}`,
  typeId: "",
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

describe("convertFor", () => {
  const one = (q: number) => [sample(ZEPP, at("2026-12-01", "03:00:00"), at("2026-12-01", "03:00:00"), { quantity: q })];

  it("turns an oxygen saturation fraction into percent", () => {
    expect(convertFor("OxygenSaturation", one(0.97))[0].percentage).toBeCloseTo(97);
  });

  it("turns a body fat fraction into percent", () => {
    expect(convertFor("BodyFat", one(0.18))[0].percentage).toBeCloseTo(18);
  });

  it("reads HRV from SDNN in milliseconds", () => {
    expect(APPLE_TYPES.HeartRateVariabilityRmssd?.ids).toEqual(["HKQuantityTypeIdentifierHeartRateVariabilitySDNN"]);
    expect(convertFor("HeartRateVariabilityRmssd", one(42))[0].heartRateVariabilityMillis).toBe(42);
  });

  it("keeps each source's steps so the minute takes the larger, not the sum", () => {
    const iphone = { bundleIdentifier: "com.apple.health.3F2A", name: "iPhone" };
    const t0 = at("2026-12-01", "09:00:00");
    const t1 = at("2026-12-01", "09:01:00");
    const records = convertFor("Steps", [sample(iphone, t0, t1, { quantity: 80 }), sample(ZEPP, t0, t1, { quantity: 95 })]);
    expect(new Set(records.map((r) => r.metadata?.dataOrigin)).size).toBe(2);
    const minutes = mapSteps(records);
    expect(minutes).toHaveLength(1);
    expect(minutes[0].v).toBe(95);
  });

  it("carries energy in kilocalories and distance in metres", () => {
    const kcal = convertFor("ActiveCaloriesBurned", one(120))[0].energy;
    expect(kcal.inKilocalories).toBe(120);
    expect(kcal.inCalories).toBe(120_000);
    const m = convertFor("Distance", one(1500))[0].distance;
    expect(m.inMeters).toBe(1500);
    expect(m.inKilometers).toBeCloseTo(1.5);
  });

  it("carries weight in kilograms and keeps the scalar vitals as they are", () => {
    expect(convertFor("Weight", one(72.5))[0].weight.inKilograms).toBe(72.5);
    expect(convertFor("RestingHeartRate", one(54))[0].beatsPerMinute).toBe(54);
    expect(convertFor("RespiratoryRate", one(14.5))[0].rate).toBe(14.5);
    expect(convertFor("Vo2Max", one(44))[0].vo2MillilitersPerMinuteKilogram).toBe(44);
  });

  it("maps workout activity types", () => {
    const w = (activityType: number): AppleWorkout => ({ ...sample(ZEPP, at("2026-12-01", "07:00:00"), at("2026-12-01", "07:40:00")), activityType });
    const [run, other] = convertFor("ExerciseSession", [w(37), w(9999)]);
    expect(run.exerciseType).toBe(ExerciseType.RUNNING);
    expect(other.exerciseType).toBe(ExerciseType.OTHER_WORKOUT);
    expect(run.title).toBeUndefined();
  });

  it("returns nothing for a type with no Apple mapping", () => {
    expect(APPLE_TYPES.ElevationGained).toBeUndefined();
    expect(convertFor("ElevationGained", one(1))).toEqual([]);
  });
});

describe("more Apple Health types", () => {
  it("reads the sleeping wrist temperature as the night's skin temperature", () => {
    const start = new Date("2026-12-06T22:00:00Z");
    const [r] = convertFor("SkinTemperature", [sample(ZEPP, start, new Date("2026-12-07T06:00:00Z"), { typeId: "HKQuantityTypeIdentifierAppleSleepingWristTemperature", quantity: 34.6 })]);
    expect(APPLE_TYPES.SkinTemperature?.ids).toEqual(["HKQuantityTypeIdentifierAppleSleepingWristTemperature"]);
    expect(r.baseline).toBeUndefined();
    expect(r.deltas.map((d) => d.delta.inCelsius)).toEqual([34.6]);
    expect(r.startTime).toBe(start.toISOString());
  });

  const noon = (day: string) => at(day, "12:00:00"); // the same civil day in every time zone from UTC-9 to UTC+14
  const q = (typeId: string, start: Date, quantity: number, source = ZEPP, end = start) => sample(source, start, end, { typeId, quantity });
  const cat = (typeId: string, start: Date, value: number, source = ZEPP) => sample(source, start, start, { typeId, value });
  const T = at("2026-12-01", "08:00:00");

  it("reads the identifiers and units the brief names", () => {
    expect(APPLE_TYPES.Hydration).toEqual({ kind: "quantity", ids: ["HKQuantityTypeIdentifierDietaryWater"], unit: "mL" });
    expect(APPLE_TYPES.Nutrition?.ids).toEqual([
      "HKQuantityTypeIdentifierDietaryEnergyConsumed",
      "HKQuantityTypeIdentifierDietaryProtein",
      "HKQuantityTypeIdentifierDietaryCarbohydrates",
      "HKQuantityTypeIdentifierDietaryFatTotal",
    ]);
    expect(unitFor(APPLE_TYPES.Nutrition as never, "HKQuantityTypeIdentifierDietaryEnergyConsumed")).toBe("kcal");
    expect(unitFor(APPLE_TYPES.Nutrition as never, "HKQuantityTypeIdentifierDietaryProtein")).toBe("g");
    expect(APPLE_TYPES.BloodPressure?.unit).toBe("mmHg");
    expect(APPLE_TYPES.FloorsClimbed?.ids).toEqual(["HKQuantityTypeIdentifierFlightsClimbed"]);
    expect(APPLE_TYPES.MenstruationPeriod?.ids).toEqual(["HKCategoryTypeIdentifierMenstrualFlow"]);
  });

  it("turns water in millilitres into litres", () => {
    const [r] = convertFor("Hydration", [q("HKQuantityTypeIdentifierDietaryWater", T, 250)]);
    expect(r.volume.inLiters).toBe(0.25);
    expect(r.volume.inMilliliters).toBe(250);
    expect(r.startTime).toBe(T.toISOString());
  });

  it("reads glucose in mmol/L and carries mg/dL for the importer", () => {
    const [r] = convertFor("BloodGlucose", [q("HKQuantityTypeIdentifierBloodGlucose", T, 5.5)]);
    expect(r.level.inMillimolesPerLiter).toBe(5.5);
    expect(r.level.inMilligramsPerDeciliter).toBeCloseTo(99.1, 1);
  });

  it("reads body temperature in degrees Celsius and flights as floors", () => {
    expect(convertFor("BodyTemperature", [q("HKQuantityTypeIdentifierBodyTemperature", T, 36.8)])[0].temperature.inCelsius).toBe(36.8);
    const [f] = convertFor("FloorsClimbed", [q("HKQuantityTypeIdentifierFlightsClimbed", T, 4, ZEPP, at("2026-12-01", "08:10:00"))]);
    expect(f.floors).toBe(4);
    expect(f.endTime).toBe(at("2026-12-01", "08:10:00").toISOString());
  });

  describe("blood pressure", () => {
    const SYS = "HKQuantityTypeIdentifierBloodPressureSystolic";
    const DIA = "HKQuantityTypeIdentifierBloodPressureDiastolic";

    it("pairs systolic and diastolic of one start time and source into one record", () => {
      const rs = convertFor("BloodPressure", [q(DIA, T, 80), q(SYS, T, 120)]);
      expect(rs).toHaveLength(1);
      expect(rs[0].systolic.inMillimetersOfMercury).toBe(120);
      expect(rs[0].diastolic.inMillimetersOfMercury).toBe(80);
      expect(rs[0].time).toBe(T.toISOString());
      expect(rs[0].metadata?.dataOrigin).toBe("com.huami.watch");
    });

    it("drops a lone systolic, and one whose diastolic came from another source", () => {
      expect(convertFor("BloodPressure", [q(SYS, T, 120)])).toEqual([]);
      expect(convertFor("BloodPressure", [q(SYS, T, 120, ZEPP), q(DIA, T, 80, HEALTH)])).toEqual([]);
    });
  });

  describe("nutrition", () => {
    const four = (t: Date, source = ZEPP) => [
      q("HKQuantityTypeIdentifierDietaryEnergyConsumed", t, 520, source),
      q("HKQuantityTypeIdentifierDietaryProtein", t, 30, source),
      q("HKQuantityTypeIdentifierDietaryCarbohydrates", t, 60, source),
      q("HKQuantityTypeIdentifierDietaryFatTotal", t, 15, source),
    ];

    it("makes one record of four samples at the same time and source", () => {
      const rs = convertFor("Nutrition", four(T));
      expect(rs).toHaveLength(1);
      expect(rs[0].energy?.inKilocalories).toBe(520);
      expect(rs[0].protein?.inGrams).toBe(30);
      expect(rs[0].totalCarbohydrate?.inGrams).toBe(60);
      expect(rs[0].totalFat?.inGrams).toBe(15);
      expect(rs[0].startTime).toBe(T.toISOString());
    });

    it("makes two records for two times, or for two sources", () => {
      expect(convertFor("Nutrition", [...four(T), ...four(at("2026-12-01", "13:00:00"))])).toHaveLength(2);
      expect(convertFor("Nutrition", [...four(T), ...four(T, HEALTH)])).toHaveLength(2);
    });

    it("sums the samples of one nutrient at the same time and source (several items of one meal)", () => {
      const rs = convertFor("Nutrition", [
        q("HKQuantityTypeIdentifierDietaryProtein", T, 30),
        q("HKQuantityTypeIdentifierDietaryProtein", T, 12.5),
        q("HKQuantityTypeIdentifierDietaryEnergyConsumed", T, 400),
        q("HKQuantityTypeIdentifierDietaryEnergyConsumed", T, 150),
      ]);
      expect(rs).toHaveLength(1);
      expect(rs[0].protein?.inGrams).toBeCloseTo(42.5);
      expect(rs[0].energy?.inKilocalories).toBe(550);
      expect(rs[0].totalFat).toBeUndefined();
    });

    it("ends at the latest end of the group and leaves out a nutrient it lacks", () => {
      const end = at("2026-12-01", "08:05:00");
      const [r] = convertFor("Nutrition", [q("HKQuantityTypeIdentifierDietaryEnergyConsumed", T, 100), q("HKQuantityTypeIdentifierDietaryProtein", T, 5, ZEPP, end)]);
      expect(r.endTime).toBe(end.toISOString());
      expect(r.totalFat).toBeUndefined();
    });
  });

  describe("cycle data", () => {
    const FLOW = "HKCategoryTypeIdentifierMenstrualFlow";
    const flow = (day: string, value: number) => cat(FLOW, noon(day), value);
    const midnight = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime(); // the device's own midnight

    it("maps flow values, dropping none", () => {
      const rs = convertFor("MenstruationFlow", [flow("2026-12-01", 2), flow("2026-12-02", 3), flow("2026-12-03", 4), flow("2026-12-04", 1), flow("2026-12-05", 5)]);
      expect(rs.map((r) => r.flow)).toEqual([MenstruationFlow.LIGHT, MenstruationFlow.MEDIUM, MenstruationFlow.HEAVY, MenstruationFlow.UNKNOWN]);
      expect(rs[0].time).toBe(noon("2026-12-01").toISOString());
    });

    it("joins flow on Dec 1, 2 and 4 into one period from Dec 1 to the end of Dec 4", () => {
      const rs = convertFor("MenstruationPeriod", [flow("2026-12-01", 2), flow("2026-12-02", 3), flow("2026-12-04", 2)]);
      expect(rs).toHaveLength(1);
      expect(Date.parse((rs[0] as unknown as { startTime: string }).startTime)).toBe(midnight(2026, 12, 1));
      expect(Date.parse((rs[0] as unknown as { endTime: string }).endTime)).toBe(midnight(2026, 12, 5));
    });

    it("splits flow on Dec 1 and Dec 5 into two periods, and ignores a none day", () => {
      expect(convertFor("MenstruationPeriod", [flow("2026-12-01", 2), flow("2026-12-05", 2)])).toHaveLength(2);
      expect(convertFor("MenstruationPeriod", [flow("2026-12-01", 2), flow("2026-12-02", 5), flow("2026-12-03", 5), flow("2026-12-04", 5), flow("2026-12-05", 2)])).toHaveLength(2);
      expect(convertFor("MenstruationPeriod", [flow("2026-12-01", 5)])).toEqual([]);
    });

    it("carries intermenstrual bleeding as an instant", () => {
      const [r] = convertFor("IntermenstrualBleeding", [cat("HKCategoryTypeIdentifierIntermenstrualBleeding", T, 1)]);
      expect(r.time).toBe(T.toISOString());
    });

    it("maps ovulation test results", () => {
      const id = "HKCategoryTypeIdentifierOvulationTestResult";
      const rs = convertFor("OvulationTest", [cat(id, T, 1), cat(id, T, 2), cat(id, T, 4), cat(id, T, 3)]);
      const { NEGATIVE, POSITIVE, HIGH, INCONCLUSIVE } = OvulationTestResult;
      expect(rs.map((r) => r.result)).toEqual([NEGATIVE, POSITIVE, HIGH, INCONCLUSIVE]);
    });
  });
});
