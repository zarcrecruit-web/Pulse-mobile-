// What the Health Connect module (connect.ts, Android) and the Apple Health module (connect.ios.ts) share: the record
// types Pulse reads, the permission and range types, and the sync's skipped-records warnings.
import type { RecordType } from "react-native-health-connect";

/** Record types Pulse reads, in the order the permission sheet lists them. */
export const READ_TYPES = [
  "SleepSession",
  "HeartRate",
  "RestingHeartRate",
  "HeartRateVariabilityRmssd",
  "RespiratoryRate",
  "OxygenSaturation",
  "SkinTemperature",
  "Steps",
  "Distance",
  "ExerciseSession",
  "TotalCaloriesBurned",
  "ActiveCaloriesBurned",
  "Vo2Max",
  "Weight",
  "BodyFat",
  // Extras the Fitbit app shows (floors, elevation, water, food, glucose, temperature) and the cycle log. Each is
  // optional: a type the person doesn't grant is skipped by the sync and listed as "Not allowed" in Settings.
  "FloorsClimbed",
  "ElevationGained",
  "Hydration",
  "Nutrition",
  "BloodGlucose",
  "BloodPressure",
  "BodyTemperature",
  "MenstruationPeriod",
  "MenstruationFlow",
  "IntermenstrualBleeding",
  "OvulationTest",
] as const satisfies readonly RecordType[];
export type ReadType = (typeof READ_TYPES)[number];

export type Availability = "available" | "update_required" | "unavailable";

export type PermissionState = {
  granted: ReadType[];
  missing: ReadType[];
  history: boolean;
  /** Background reads allowed (the background sync task needs it). */
  background: boolean;
};

export type Range = { start: Date; end: Date };

export type ReadOptions = {
  /** Told of each range left out because a record starting in it could not be read. */
  onSkipped?: (range: Range) => void;
};

/** The sync warning for a type with records readAll left out: `skipped_records:<Type>`. */
export const skippedWarning = (type: ReadType) => `skipped_records:${type}`;
/** The types a sync's warnings say had records left out. */
export const skippedTypes = (warnings: readonly string[]) => READ_TYPES.filter((t) => warnings.includes(skippedWarning(t)));
