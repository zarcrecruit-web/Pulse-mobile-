// The iOS health module: Metro picks this file over connect.ts on iOS. It has connect.ts's exports (connectContract.ts
// fails tsc when they drift) but reads Apple Health, converting HealthKit samples into Health Connect's record shapes
// (src/health/apple/convert.ts) so the import, pipeline and engine run unchanged. It writes one thing back, as Android
// does: the workout recorded in Pulse (saveExercise), which then returns through the import like any other workout.
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  authorizationStatusFor,
  AuthorizationStatus,
  deleteObjects,
  isHealthDataAvailableAsync,
  isProtectedDataAvailableAsync,
  requestAuthorization,
  saveWorkoutSample,
  WorkoutActivityType,
} from "@kingstinct/react-native-healthkit";
import { ExerciseType } from "@/health/import";
import { Linking } from "react-native";
import type { getChanges as hcGetChanges, RecordResult } from "react-native-health-connect";

import { APPLE_TYPES, convertFor, unitFor } from "./apple/convert";
import { APPLE_HRV_FOR_SCORING } from "./apple/hrvPolicy";
import { query } from "./apple/query";
import type { AppleSample } from "./apple/types";
import { READ_TYPES, type Availability, type PermissionState, type Range, type ReadOptions, type ReadType } from "./connectShared";

export { READ_TYPES, skippedTypes, skippedWarning } from "./connectShared";
export type { Availability, PermissionState, Range, ReadOptions, ReadType } from "./connectShared";

/** "1" once Pulse has shown Apple Health's permission sheet (written by every build; read only to recognise an older one). */
export const ASKED_KEY = "pulse.apple.asked";
/** The HealthKit identifiers Pulse has asked to read, as a JSON list of strings. */
export const REQUESTED_KEY = "pulse.apple.requested";
/**
 * What a build that wrote only ASKED_KEY had asked for (before water, food, blood pressure, glucose, temperature, floors
 * and cycle data). Such an install counts these as asked and the rest as missing, so it is asked again for the rest.
 */
const LEGACY_IDS = [
  "HKCategoryTypeIdentifierSleepAnalysis", "HKQuantityTypeIdentifierHeartRate", "HKQuantityTypeIdentifierRestingHeartRate",
  "HKQuantityTypeIdentifierHeartRateVariabilitySDNN", "HKQuantityTypeIdentifierRespiratoryRate", "HKQuantityTypeIdentifierOxygenSaturation",
  "HKQuantityTypeIdentifierStepCount", "HKQuantityTypeIdentifierDistanceWalkingRunning", "HKQuantityTypeIdentifierActiveEnergyBurned",
  "HKQuantityTypeIdentifierBasalEnergyBurned", "HKQuantityTypeIdentifierVO2Max", "HKQuantityTypeIdentifierBodyMass",
  "HKQuantityTypeIdentifierBodyFatPercentage", "HKWorkoutTypeIdentifier",
];

export async function availability(): Promise<Availability> {
  return (await isHealthDataAvailableAsync().catch(() => false)) ? "available" : "unavailable";
}

/**
 * HealthKit needs no client set-up, but it can't be read while the phone is locked (a background run usually is). sync.ts
 * calls this before it clears or reads anything, so a locked run fails and leaves the store and lastSyncTs as they were.
 */
export async function ensureInitialized(): Promise<boolean> {
  if (!(await isProtectedDataAvailableAsync().catch(() => true))) throw new Error("healthLocked");
  return true;
}

const MAPPED = READ_TYPES.filter((t) => APPLE_TYPES[t] !== undefined);

/** The identifiers Pulse has asked for: the stored list, else an older build's set when it had asked, else none. */
async function requestedIds(): Promise<Set<string>> {
  const [list, asked] = await Promise.all([AsyncStorage.getItem(REQUESTED_KEY).catch(() => null), AsyncStorage.getItem(ASKED_KEY).catch(() => null)]);
  try {
    const ids: unknown = list ? JSON.parse(list) : null;
    if (Array.isArray(ids)) return new Set(ids.filter((id): id is string => typeof id === "string"));
  } catch {
    // A damaged list counts as never asked: asking again is harmless.
  }
  return new Set(asked === "1" ? LEGACY_IDS : []);
}

/**
 * HealthKit never tells an app whether a read was allowed (a refused type just returns nothing), so a type counts as
 * granted once Pulse has asked for every identifier it reads, and as missing until then. A type added in a later build
 * is therefore missing on an install that asked before it existed, and the "more permissions" callout asks again.
 * Types with no Apple mapping are neither granted nor missing: no sheet could grant them, so they must not keep the
 * callout up. History has no 30-day cap and a closed app may read when iOS wakes it.
 */
export async function permissionState(): Promise<PermissionState> {
  const requested = await requestedIds();
  const asked = (t: ReadType) => (APPLE_TYPES[t]?.ids ?? []).every((id) => requested.has(id));
  return {
    granted: MAPPED.filter(asked),
    missing: MAPPED.filter((t) => !asked(t)),
    history: true,
    background: true,
  };
}

/** Shows Apple Health's sheet for every type Pulse reads (iOS lists only those not yet answered) and records them. */
export async function askPermissions(): Promise<PermissionState> {
  const toRead = [...new Set(MAPPED.flatMap((t) => APPLE_TYPES[t]?.ids ?? []))];
  await requestAuthorization({ toRead: toRead as never });
  await AsyncStorage.setItem(REQUESTED_KEY, JSON.stringify(toRead)).catch(() => {});
  await AsyncStorage.setItem(ASKED_KEY, "1").catch(() => {});
  return permissionState();
}

export async function askBackgroundPermission(): Promise<PermissionState> {
  return permissionState();
}

/** Opens the Health app (Sharing › Apps › Pulse is where reads are changed). */
export async function openHealthConnectSettings(): Promise<void> {
  await Linking.openURL("x-apple-health://").catch(() => {});
}

/**
 * Apple Health has no change feed Pulse uses yet: every token is current and every read reports one change and one
 * deletion now. So a sync never takes the "nothing changed" shortcut, re-reads from three days before the last sync,
 * and replaces that window (sync.ts, replaceWindow): a night or workout Apple Health no longer returns, or that the
 * sleep overlap rule now drops, leaves the store. The deletion's id matches no stored record.
 */
export const getChanges = (async (req: { changesToken?: string }) =>
  req.changesToken === undefined
    ? { nextChangesToken: "apple" }
    : {
        changesTokenExpired: false,
        hasMore: false,
        deletionChanges: [{ recordId: "apple" }],
        nextChangesToken: "apple",
        upsertionChanges: [{ record: { startTime: new Date().toISOString() } }],
      }) as unknown as typeof hcGetChanges;

const WORKOUT = "HKWorkoutTypeIdentifier" as const;

/**
 * Whether Pulse may save workouts to Apple Health; with `ask`, shows the sheet first (iOS shows it only once, then
 * the switch lives in the Health app). Unlike reads, HealthKit does say whether writing was allowed.
 */
export async function exerciseWriteAllowed(ask: boolean): Promise<boolean> {
  try {
    if (ask) await requestAuthorization({ toShare: [WORKOUT] });
    return authorizationStatusFor(WORKOUT) === AuthorizationStatus.sharingAuthorized;
  } catch {
    return false;
  }
}

/** HealthKit's activity for a Health Connect exercise type: the round trip through convert.ts's APPLE_ACTIVITY. */
export function appleActivityFor(exerciseType: number): WorkoutActivityType {
  switch (exerciseType) {
    case ExerciseType.WALKING: return WorkoutActivityType.walking;
    case ExerciseType.RUNNING: return WorkoutActivityType.running;
    case ExerciseType.BIKING: return WorkoutActivityType.cycling;
    case ExerciseType.STRENGTH_TRAINING: return WorkoutActivityType.traditionalStrengthTraining;
    case ExerciseType.HIGH_INTENSITY_INTERVAL_TRAINING: return WorkoutActivityType.highIntensityIntervalTraining;
    default: return WorkoutActivityType.other;
  }
}

/**
 * Saves a workout recorded in Pulse to Apple Health and returns its uuid, the id the import gives it (convert.ts
 * metadataFor), so the recorder can read it back. Null without the write permission. Only the time and the type: the
 * band's heart rate and energy for that time are already in Apple Health and are read the usual way.
 */
export async function saveExercise(w: { clientRecordId: string; start: number; end: number; exerciseType: number; title: string }): Promise<string | null> {
  if (!(await exerciseWriteAllowed(false))) return null;
  const workout = await saveWorkoutSample(appleActivityFor(w.exerciseType), [], new Date(w.start), new Date(w.end), undefined, {
    HKExternalUUID: w.clientRecordId,
  });
  return workout.uuid ?? null;
}

/**
 * Deletes a workout Pulse saved (one the owner deleted in Pulse). Throws `healthPermission` without the write
 * permission, so the caller keeps its own copy and Delete can be tried again, as on Android.
 */
export async function deleteExercise(id: string): Promise<void> {
  if (!(await exerciseWriteAllowed(false))) throw new Error("healthPermission");
  await deleteObjects(WORKOUT, { uuid: id });
}

async function samplesOf(type: ReadType, range: Range, limit: number): Promise<AppleSample[]> {
  const read = APPLE_TYPES[type];
  if (!read) return [];
  if (type === "HeartRateVariabilityRmssd" && !APPLE_HRV_FOR_SCORING) return [];
  const parts = await Promise.all(read.ids.map((id) => query(read.kind, id, unitFor(read, id), range, limit)));
  return parts.flat();
}

/** Whether Apple Health holds any sample of `type` in the range that Pulse may read. */
export async function hasRecords(type: ReadType, range: Range): Promise<boolean> {
  return (await samplesOf(type, range, 1)).length > 0;
}

/** Every sample of `type` in the range as Health Connect records, ascending. `opts` is unused: HealthKit has no malformed-record failure. */
export async function readAll<T extends ReadType>(type: T, range: Range, _opts: ReadOptions = {}): Promise<RecordResult<T>[]> {
  return convertFor(type, await samplesOf(type, range, 0));
}
