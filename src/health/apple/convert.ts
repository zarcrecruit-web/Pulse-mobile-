// Apple Health samples → the Health Connect record shapes src/health/import.ts maps, so the iOS build reuses the whole
// import, pipeline and engine. Pure: no native import (react-native-health-connect is referenced for its types only).
import type { RecordResult } from "react-native-health-connect";

import type { ReadType } from "@/health/connect";
import { ExerciseType, SleepStageType, Vo2MaxMeasurementMethod, type ExerciseTypeName } from "@/health/import";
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

type AppleRead = { kind: "quantity" | "category" | "workout"; ids: string[]; unit?: string };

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

/** Samples of `type`'s Apple identifiers (in APPLE_TYPES' units) as Health Connect records of that type. */
export function convertFor<T extends ReadType>(type: T, samples: AppleSample[] | AppleWorkout[]): RecordResult<T>[] {
  const qs = (samples as AppleSample[]).filter((s) => s.quantity !== undefined && Number.isFinite(s.quantity));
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
