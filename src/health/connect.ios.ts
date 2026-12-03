// The iOS health module: Metro picks this file over connect.ts on iOS. It has connect.ts's exports (connectContract.ts
// fails tsc when they drift) but reads Apple Health, converting HealthKit samples into Health Connect's record shapes
// (src/health/apple/convert.ts) so the import, pipeline and engine run unchanged. It writes nothing back.
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  isHealthDataAvailableAsync,
  queryCategorySamples,
  queryQuantitySamples,
  queryWorkoutSamples,
  requestAuthorization,
} from "@kingstinct/react-native-healthkit";
import { Linking } from "react-native";
import type { getChanges as hcGetChanges, RecordResult } from "react-native-health-connect";

import { APPLE_TYPES, convertFor } from "./apple/convert";
import { APPLE_HRV_FOR_SCORING } from "./apple/hrvPolicy";
import type { AppleSample, AppleWorkout } from "./apple/types";
import { READ_TYPES, type Availability, type PermissionState, type Range, type ReadOptions, type ReadType } from "./connectShared";

export { READ_TYPES, skippedTypes, skippedWarning } from "./connectShared";
export type { Availability, PermissionState, Range, ReadOptions, ReadType } from "./connectShared";

/** "1" once Pulse has shown Apple Health's permission sheet. */
export const ASKED_KEY = "pulse.apple.asked";

export async function availability(): Promise<Availability> {
  return (await isHealthDataAvailableAsync().catch(() => false)) ? "available" : "unavailable";
}

/** HealthKit needs no client set-up. */
export function ensureInitialized(): Promise<boolean> {
  return Promise.resolve(true);
}

const MAPPED = READ_TYPES.filter((t) => APPLE_TYPES[t] !== undefined);

/**
 * HealthKit never tells an app whether a read was allowed (a refused type just returns nothing), so once Pulse has
 * asked, every type it reads on iOS counts as granted; the rest are missing. History has no 30-day cap and a closed
 * app may read when iOS wakes it.
 */
export async function permissionState(): Promise<PermissionState> {
  const asked = (await AsyncStorage.getItem(ASKED_KEY).catch(() => null)) === "1";
  return {
    granted: asked ? [...MAPPED] : [],
    missing: asked ? READ_TYPES.filter((t) => !MAPPED.includes(t)) : [...READ_TYPES],
    history: true,
    background: true,
  };
}

/** Shows Apple Health's sheet for every type Pulse reads. Returns the state after it. */
export async function askPermissions(): Promise<PermissionState> {
  const toRead = MAPPED.flatMap((t) => APPLE_TYPES[t]?.ids ?? []);
  await requestAuthorization({ toRead: [...new Set(toRead)] as never });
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
 * Apple Health has no change feed Pulse uses yet: every token is current and every read reports one change now, so a
 * sync never takes the "nothing changed" shortcut and re-reads from three days before the last sync (sync.ts).
 */
export const getChanges = (async (req: { changesToken?: string }) =>
  req.changesToken === undefined
    ? { nextChangesToken: "apple" }
    : {
        changesTokenExpired: false,
        hasMore: false,
        deletionChanges: [],
        nextChangesToken: "apple",
        upsertionChanges: [{ record: { startTime: new Date().toISOString() } }],
      }) as unknown as typeof hcGetChanges;

/** iOS writes nothing back: a workout recorded in Pulse is not offered on iOS (src/lib/features.ts). */
export async function exerciseWriteAllowed(_ask: boolean): Promise<boolean> {
  return false;
}

export async function saveExercise(_w: { clientRecordId: string; start: number; end: number; exerciseType: number; title: string }): Promise<string | null> {
  return null;
}

export async function deleteExercise(_id: string): Promise<void> {}

type Raw = { uuid: string; startDate: Date; endDate: Date; quantity?: number; value?: number; sourceRevision?: { source?: { bundleIdentifier?: string; name?: string } } };

const toSample = (r: Raw): AppleSample => ({
  uuid: r.uuid,
  startDate: new Date(r.startDate),
  endDate: new Date(r.endDate),
  source: { bundleIdentifier: r.sourceRevision?.source?.bundleIdentifier ?? "unknown", name: r.sourceRevision?.source?.name ?? "" },
  quantity: r.quantity,
  value: r.value,
});

/** One identifier's samples in the range; a refused or failed query is read as none. */
async function query(kind: "quantity" | "category" | "workout", id: string, unit: string | undefined, range: Range, limit: number): Promise<AppleSample[]> {
  const filter = { date: { startDate: range.start, endDate: range.end } };
  try {
    if (kind === "quantity") return ((await queryQuantitySamples(id as never, { filter, limit, ascending: true, unit } as never)) as unknown as Raw[]).map(toSample);
    if (kind === "category") return ((await queryCategorySamples(id as never, { filter, limit, ascending: true } as never)) as unknown as Raw[]).map(toSample);
    const workouts = (await queryWorkoutSamples({ filter, limit, ascending: true } as never)) as unknown as (Raw & { workoutActivityType: number })[];
    return workouts.map((w): AppleWorkout => ({ ...toSample(w), activityType: Number(w.workoutActivityType) }));
  } catch {
    return [];
  }
}

async function samplesOf(type: ReadType, range: Range, limit: number): Promise<AppleSample[]> {
  const read = APPLE_TYPES[type];
  if (!read) return [];
  if (type === "HeartRateVariabilityRmssd" && !APPLE_HRV_FOR_SCORING) return [];
  const parts = await Promise.all(read.ids.map((id) => query(read.kind, id, read.unit, range, limit)));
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
