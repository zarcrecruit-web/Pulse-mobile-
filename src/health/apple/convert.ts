// Apple Health samples → the Health Connect record shapes src/health/import.ts maps, so the iOS build reuses the whole
// import, pipeline and engine. Pure: no native import (react-native-health-connect is referenced for its types only).
import type { RecordResult } from "react-native-health-connect";

import type { ReadType } from "@/health/connect";
import { ExerciseType, MenstruationFlow, OvulationTestResult, SleepStageType, Vo2MaxMeasurementMethod, type ExerciseTypeName } from "@/health/import";
import { APPLE_SLEEP, type AppleSample, type AppleWorkout } from "./types";

const iso = (d: Date) => d.toISOString();

/** Health Connect metadata for a sample: its uuid, the writing app's bundle id as the origin, its end as the change time. */
export function metadataFor(s: AppleSample): { id: string; dataOrigin: string; lastModifiedTime: string } {
  return { id: s.uuid, dataOrigin: s.source.bundleIdentifier, lastModifiedTime: iso(s.endDate) };
}

// ───────────────────────────── sleep ─────────────────────────────

/** Samples of one source closer than this belong to one night. */
const SLEEP_GAP_MS = 60 * 60 * 1000;

const STAGE_FOR: Record<number, number> = {
  [APPLE_SLEEP.asleepUnspecified]: SleepStageType.SLEEPING,
  [APPLE_SLEEP.awake]: SleepStageType.AWAKE,
  [APPLE_SLEEP.asleepCore]: SleepStageType.LIGHT,
  [APPLE_SLEEP.asleepDeep]: SleepStageType.DEEP,
  [APPLE_SLEEP.asleepREM]: SleepStageType.REM,
};

type SleepRecord = RecordResult<"SleepSession">;
type Chain = { source: string; start: number; end: number; samples: AppleSample[] };

/** Sessions with deep, light or REM stages rank above unstaged ones, then the longer first. */
const staged = (r: SleepRecord) => (r.stages ?? []).some((s) => s.stage === SleepStageType.LIGHT || s.stage === SleepStageType.DEEP || s.stage === SleepStageType.REM);
const span = (r: SleepRecord) => Date.parse(r.endTime) - Date.parse(r.startTime);
const overlaps = (a: SleepRecord, b: SleepRecord) => Date.parse(a.startTime) < Date.parse(b.endTime) && Date.parse(b.startTime) < Date.parse(a.endTime);

/**
 * One session per source and night: a source's samples chain while each starts within an hour of the chain's latest
 * end. Stages are the non-in-bed samples. Where nights from different sources overlap (Zepp's staged night and the
 * Health app's sleep-schedule "in bed"), only the best is kept: staged before unstaged, then the longer. Health
 * Connect gets one night from its source too, and mapSleep would make the longest session of a day the main sleep.
 */
export function toSleepSessions(samples: AppleSample[]): SleepRecord[] {
  const bySource = new Map<string, AppleSample[]>();
  for (const s of samples) {
    const k = s.source.bundleIdentifier;
    bySource.set(k, [...(bySource.get(k) ?? []), s]);
  }

  const chains: Chain[] = [];
  for (const [source, xs] of bySource) {
    let cur: Chain | null = null;
    for (const s of [...xs].sort((a, b) => a.startDate.getTime() - b.startDate.getTime())) {
      const start = s.startDate.getTime();
      const end = s.endDate.getTime();
      if (cur && start <= cur.end + SLEEP_GAP_MS) {
        cur.samples.push(s);
        cur.end = Math.max(cur.end, end);
      } else {
        cur = { source, start, end, samples: [s] };
        chains.push(cur);
      }
    }
  }

  const sessions: SleepRecord[] = chains.map((c) => ({
    metadata: { ...metadataFor(c.samples[0]), lastModifiedTime: new Date(c.end).toISOString() },
    startTime: new Date(c.start).toISOString(),
    endTime: new Date(c.end).toISOString(),
    stages: c.samples
      .filter((s) => s.value !== undefined && STAGE_FOR[s.value] !== undefined)
      .map((s) => ({ startTime: iso(s.startDate), endTime: iso(s.endDate), stage: STAGE_FOR[s.value as number] })),
  }));

  const ranked = [...sessions].sort((a, b) => Number(staged(b)) - Number(staged(a)) || span(b) - span(a));
  const kept: SleepRecord[] = [];
  for (const s of ranked) {
    if (!kept.some((k) => k.metadata?.dataOrigin !== s.metadata?.dataOrigin && overlaps(k, s))) kept.push(s);
  }
  return kept.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
}

// ───────────────────────────── heart rate ─────────────────────────────

/** One Health Connect heart-rate record per Apple sample, holding that one reading. */
export function toHeartRate(samples: AppleSample[]): RecordResult<"HeartRate">[] {
  return samples
    .filter((s) => s.quantity !== undefined)
    .map((s) => ({
      metadata: metadataFor(s),
      startTime: iso(s.startDate),
      endTime: iso(s.endDate),
      samples: [{ time: iso(s.startDate), beatsPerMinute: s.quantity as number }],
    }));
}

// ───────────────────────────── quantities and workouts ─────────────────────────────

type AppleRead = { kind: "quantity" | "category" | "workout"; ids: string[]; unit?: string; /** Per-identifier units where one read spans several (Nutrition), over `unit`. */ units?: Record<string, string> };

/** The unit to ask HealthKit for when reading `id` as part of `read`. */
export const unitFor = (read: AppleRead, id: string): string | undefined => read.units?.[id] ?? read.unit;

const ID = {
  energy: "HKQuantityTypeIdentifierDietaryEnergyConsumed",
  protein: "HKQuantityTypeIdentifierDietaryProtein",
  carbs: "HKQuantityTypeIdentifierDietaryCarbohydrates",
  fat: "HKQuantityTypeIdentifierDietaryFatTotal",
  systolic: "HKQuantityTypeIdentifierBloodPressureSystolic",
  diastolic: "HKQuantityTypeIdentifierBloodPressureDiastolic",
  flow: "HKCategoryTypeIdentifierMenstrualFlow",
} as const;

/** HealthKit identifiers read for each Pulse ReadType, with the unit asked for; types absent here are not read on iOS. */
export const APPLE_TYPES: Partial<Record<ReadType, AppleRead>> = {
  SleepSession: { kind: "category", ids: ["HKCategoryTypeIdentifierSleepAnalysis"] },
  HeartRate: { kind: "quantity", ids: ["HKQuantityTypeIdentifierHeartRate"], unit: "count/min" },
  RestingHeartRate: { kind: "quantity", ids: ["HKQuantityTypeIdentifierRestingHeartRate"], unit: "count/min" },
  // Apple Health keeps HRV as SDNN only; Zepp writes the Helio's there (src/health/apple/hrvPolicy.ts gates its use).
  HeartRateVariabilityRmssd: { kind: "quantity", ids: ["HKQuantityTypeIdentifierHeartRateVariabilitySDNN"], unit: "ms" },
  RespiratoryRate: { kind: "quantity", ids: ["HKQuantityTypeIdentifierRespiratoryRate"], unit: "count/min" },
  OxygenSaturation: { kind: "quantity", ids: ["HKQuantityTypeIdentifierOxygenSaturation"], unit: "%" },
  Steps: { kind: "quantity", ids: ["HKQuantityTypeIdentifierStepCount"], unit: "count" },
  Distance: { kind: "quantity", ids: ["HKQuantityTypeIdentifierDistanceWalkingRunning"], unit: "m" },
  ActiveCaloriesBurned: { kind: "quantity", ids: ["HKQuantityTypeIdentifierActiveEnergyBurned"], unit: "kcal" },
  TotalCaloriesBurned: { kind: "quantity", ids: ["HKQuantityTypeIdentifierActiveEnergyBurned", "HKQuantityTypeIdentifierBasalEnergyBurned"], unit: "kcal" },
  Vo2Max: { kind: "quantity", ids: ["HKQuantityTypeIdentifierVO2Max"], unit: "ml/(kg*min)" },
  Weight: { kind: "quantity", ids: ["HKQuantityTypeIdentifierBodyMass"], unit: "kg" },
  BodyFat: { kind: "quantity", ids: ["HKQuantityTypeIdentifierBodyFatPercentage"], unit: "%" },
  ExerciseSession: { kind: "workout", ids: ["HKWorkoutTypeIdentifier"] },
  Hydration: { kind: "quantity", ids: ["HKQuantityTypeIdentifierDietaryWater"], unit: "mL" },
  Nutrition: {
    kind: "quantity",
    ids: [ID.energy, ID.protein, ID.carbs, ID.fat],
    unit: "g",
    units: { [ID.energy]: "kcal" },
  },
  BloodPressure: { kind: "quantity", ids: [ID.systolic, ID.diastolic], unit: "mmHg" },
  // The library's own spelling of the unit (types/Units.ts): mmol/L at glucose's molar mass.
  BloodGlucose: { kind: "quantity", ids: ["HKQuantityTypeIdentifierBloodGlucose"], unit: "mmol<180.15588000005408>/l" },
  BodyTemperature: { kind: "quantity", ids: ["HKQuantityTypeIdentifierBodyTemperature"], unit: "degC" },
  // The wrist temperature Apple Health keeps per night of sleep (absolute °C), for the illness signal and Recovery.
  SkinTemperature: { kind: "quantity", ids: ["HKQuantityTypeIdentifierAppleSleepingWristTemperature"], unit: "degC" },
  FloorsClimbed: { kind: "quantity", ids: ["HKQuantityTypeIdentifierFlightsClimbed"], unit: "count" },
  MenstruationFlow: { kind: "category", ids: [ID.flow] },
  MenstruationPeriod: { kind: "category", ids: [ID.flow] },
  IntermenstrualBleeding: { kind: "category", ids: ["HKCategoryTypeIdentifierIntermenstrualBleeding"] },
  OvulationTest: { kind: "category", ids: ["HKCategoryTypeIdentifierOvulationTestResult"] },
};

/** HKWorkoutActivityType raw value → Pulse exercise; anything else is OTHER_WORKOUT. */
export const APPLE_ACTIVITY: Record<number, ExerciseTypeName> = {
  13: "BIKING",
  16: "ELLIPTICAL",
  20: "STRENGTH_TRAINING",
  35: "ROWING_MACHINE",
  37: "RUNNING",
  46: "SWIMMING_POOL",
  48: "TENNIS",
  50: "STRENGTH_TRAINING",
  52: "WALKING",
  57: "YOGA",
  63: "HIGH_INTENSITY_INTERVAL_TRAINING",
};

const energy = (kcal: number) => ({ inKilocalories: kcal, inCalories: kcal * 1000, inJoules: kcal * 4184, inKilojoules: kcal * 4.184 });
const length = (m: number) => ({ inMeters: m, inKilometers: m / 1000, inMiles: m / 1609.344, inInches: m / 0.0254, inFeet: m / 0.3048 });
const mass = (kg: number) => ({
  inKilograms: kg,
  inGrams: kg * 1000,
  inMilligrams: kg * 1e6,
  inMicrograms: kg * 1e9,
  inOunces: kg * 35.27396195,
  inPounds: kg * 2.20462262,
});

const instant = (s: AppleSample) => ({ metadata: metadataFor(s), time: iso(s.startDate) });
const interval = (s: AppleSample) => ({ metadata: metadataFor(s), startTime: iso(s.startDate), endTime: iso(s.endDate) });

const volume = (ml: number) => ({ inLiters: ml / 1000, inMilliliters: ml, inFluidOuncesUs: ml / 29.5735295625 });
const GLUCOSE_MG_DL_PER_MMOL = 18.0156; // glucose is 180.156 g/mol: mg/dL = mmol/L x 18.0156

/** Samples with the same start time and source, in first-seen order. */
function groupBySlot(samples: AppleSample[]): AppleSample[][] {
  const groups = new Map<string, AppleSample[]>();
  for (const s of samples) {
    const k = `${s.startDate.getTime()}|${s.source.bundleIdentifier}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups.values()];
}

/**
 * Nutrition: the energy, protein, carbohydrate and fat samples of one time and source make one record. A food app
 * often writes several items of a meal at the same time, so the samples of one nutrient in a slot are summed.
 */
function toNutrition(qs: AppleSample[]): unknown[] {
  return groupBySlot(qs).map((g) => {
    const of = (id: string) => {
      const xs = g.filter((s) => s.typeId === id);
      return xs.length ? xs.reduce((sum, s) => sum + (s.quantity as number), 0) : undefined;
    };
    const [energyKcal, protein, carbs, fat] = [of(ID.energy), of(ID.protein), of(ID.carbs), of(ID.fat)];
    const end = Math.max(...g.map((s) => s.endDate.getTime()));
    return {
      metadata: { ...metadataFor(g[0]), lastModifiedTime: new Date(end).toISOString() },
      startTime: iso(g[0].startDate),
      endTime: new Date(end).toISOString(),
      ...(energyKcal !== undefined && { energy: energy(energyKcal) }),
      ...(protein !== undefined && { protein: mass(protein / 1000) }),
      ...(carbs !== undefined && { totalCarbohydrate: mass(carbs / 1000) }),
      ...(fat !== undefined && { totalFat: mass(fat / 1000) }),
    };
  });
}

/** Blood pressure: a systolic and a diastolic sample of one start time and source; an unpaired one is dropped. */
function toBloodPressure(qs: AppleSample[]): unknown[] {
  return groupBySlot(qs).flatMap((g) => {
    const sys = g.find((s) => s.typeId === ID.systolic);
    const dia = g.find((s) => s.typeId === ID.diastolic);
    if (!sys || !dia) return [];
    return [{ ...instant(sys), systolic: { inMillimetersOfMercury: sys.quantity }, diastolic: { inMillimetersOfMercury: dia.quantity } }];
  });
}

// HKCategoryValueMenstrualFlow: 1 unspecified, 2 light, 3 medium, 4 heavy, 5 none.
const FLOW_FOR: Record<number, number> = { 1: MenstruationFlow.UNKNOWN, 2: MenstruationFlow.LIGHT, 3: MenstruationFlow.MEDIUM, 4: MenstruationFlow.HEAVY };
// HKCategoryValueOvulationTestResult: 1 negative, 2 LH surge, 3 indeterminate, 4 estrogen surge.
const OVULATION_FOR: Record<number, number> = { 1: OvulationTestResult.NEGATIVE, 2: OvulationTestResult.POSITIVE, 3: OvulationTestResult.INCONCLUSIVE, 4: OvulationTestResult.HIGH };

/** Flow days (value 5, none, dropped) that follow within one missing day of each other are one period, local midnight to local midnight. */
function toMenstruationPeriods(cs: AppleSample[]): unknown[] {
  const dayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()); // device time zone, as the person's days
  const days = new Map<number, AppleSample>();
  for (const s of [...cs].sort((a, b) => a.startDate.getTime() - b.startDate.getTime())) {
    if (FLOW_FOR[s.value as number] === undefined) continue;
    const day = dayOf(s.startDate);
    if (!days.has(day.getTime())) days.set(day.getTime(), s);
  }
  const index = (ms: number) => Date.UTC(new Date(ms).getFullYear(), new Date(ms).getMonth(), new Date(ms).getDate()) / 86400000; // civil day number, DST-proof
  const sorted = [...days.keys()].sort((a, b) => a - b);
  const runs: number[][] = [];
  for (const ms of sorted) {
    const run = runs[runs.length - 1];
    if (run && index(ms) - index(run[run.length - 1]) <= 2) run.push(ms);
    else runs.push([ms]);
  }
  return runs.map((run) => {
    const first = days.get(run[0]) as AppleSample;
    const last = new Date(run[run.length - 1]);
    return {
      metadata: { id: `period-${first.uuid}`, dataOrigin: first.source.bundleIdentifier, lastModifiedTime: iso(first.endDate) },
      startTime: new Date(run[0]).toISOString(),
      endTime: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).toISOString(),
    };
  });
}

/** Samples of `type`'s Apple identifiers (in APPLE_TYPES' units) as Health Connect records of that type. */
export function convertFor<T extends ReadType>(type: T, samples: AppleSample[] | AppleWorkout[]): RecordResult<T>[] {
  const qs = (samples as AppleSample[]).filter((s) => s.quantity !== undefined && Number.isFinite(s.quantity));
  const cs = (samples as AppleSample[]).filter((s) => s.value !== undefined);
  const q = (s: AppleSample) => s.quantity as number;
  const out = (xs: unknown[]) => xs as RecordResult<T>[];
  switch (type as ReadType) {
    case "SleepSession":
      return out(toSleepSessions(samples));
    case "HeartRate":
      return out(toHeartRate(samples));
    case "RestingHeartRate":
      return out(qs.map((s) => ({ ...instant(s), beatsPerMinute: q(s) })));
    case "HeartRateVariabilityRmssd":
      return out(qs.map((s) => ({ ...instant(s), heartRateVariabilityMillis: q(s) })));
    case "RespiratoryRate":
      return out(qs.map((s) => ({ ...instant(s), rate: q(s) })));
    case "OxygenSaturation":
      return out(qs.map((s) => ({ ...instant(s), percentage: q(s) * 100 })));
    case "BodyFat":
      return out(qs.map((s) => ({ ...instant(s), percentage: q(s) * 100 })));
    case "Vo2Max":
      return out(qs.map((s) => ({ ...instant(s), vo2MillilitersPerMinuteKilogram: q(s), measurementMethod: Vo2MaxMeasurementMethod.OTHER })));
    case "Weight":
      return out(qs.map((s) => ({ ...instant(s), weight: mass(q(s)) })));
    case "Steps":
      return out(qs.map((s) => ({ ...interval(s), count: q(s) })));
    case "Distance":
      return out(qs.map((s) => ({ ...interval(s), distance: length(q(s)) })));
    case "ActiveCaloriesBurned":
    case "TotalCaloriesBurned":
      return out(qs.map((s) => ({ ...interval(s), energy: energy(q(s)) })));
    case "Hydration":
      return out(qs.map((s) => ({ ...interval(s), volume: volume(q(s)) })));
    case "Nutrition":
      return out(toNutrition(qs));
    case "BloodPressure":
      return out(toBloodPressure(qs));
    case "BloodGlucose":
      return out(qs.map((s) => ({ ...instant(s), level: { inMillimolesPerLiter: q(s), inMilligramsPerDeciliter: q(s) * GLUCOSE_MG_DL_PER_MMOL } })));
    case "BodyTemperature":
      return out(qs.map((s) => ({ ...instant(s), temperature: { inCelsius: q(s), inFahrenheit: q(s) * 1.8 + 32, inKelvin: q(s) + 273.15 } })));
    case "SkinTemperature":
      // One record per night: the absolute temperature as its one delta with no baseline, so the import stores it as
      // the night's value (baseline 0) and the engine judges it against its own rolling baseline, as with a source
      // that writes deltas only. Apple's own baseline isn't in Apple Health.
      return out(qs.map((s) => ({ ...interval(s), deltas: [{ time: iso(s.startDate), delta: { inCelsius: q(s), inFahrenheit: q(s) * 1.8 } }], measurementLocation: 1 })));
    case "FloorsClimbed":
      return out(qs.map((s) => ({ ...interval(s), floors: q(s) })));
    case "MenstruationFlow":
      return out(cs.filter((s) => FLOW_FOR[s.value as number] !== undefined).map((s) => ({ ...instant(s), flow: FLOW_FOR[s.value as number] })));
    case "MenstruationPeriod":
      return out(toMenstruationPeriods(cs));
    case "IntermenstrualBleeding":
      return out(cs.map((s) => instant(s)));
    case "OvulationTest":
      return out(cs.filter((s) => OVULATION_FOR[s.value as number] !== undefined).map((s) => ({ ...instant(s), result: OVULATION_FOR[s.value as number] })));
    case "ExerciseSession":
      return out(
        (samples as AppleWorkout[]).map((w) => {
          // No title: the screens name an untitled workout from its type, in the person's language.
          return { ...interval(w), exerciseType: ExerciseType[APPLE_ACTIVITY[w.activityType] ?? "OTHER_WORKOUT"] };
        }),
      );
    default:
      return [];
  }
}
