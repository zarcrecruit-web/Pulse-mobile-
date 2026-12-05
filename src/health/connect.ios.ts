// The iOS health module: Metro picks this file over connect.ts on iOS. It has connect.ts's exports (connectContract.ts
// fails tsc when they drift) but reads Apple Health, converting HealthKit samples into Health Connect's record shapes
// (src/health/apple/convert.ts) so the import, pipeline and engine run unchanged. It writes nothing back.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { isHealthDataAvailableAsync, isProtectedDataAvailableAsync, requestAuthorization } from "@kingstinct/react-native-healthkit";
import { Linking } from "react-native";
import type { getChanges as hcGetChanges, RecordResult } from "react-native-health-connect";

import { APPLE_TYPES, convertFor, unitFor } from "./apple/convert";
import { APPLE_HRV_FOR_SCORING } from "./apple/hrvPolicy";
import { query } from "./apple/query";
import type { AppleSample } from "./apple/types";
import { READ_TYPES, type Availability, type PermissionState, type Range, type ReadOptions, type ReadType } from "./connectShared";

export { READ_TYPES, skippedTypes, skippedWarning } from "./connectShared";
export type { Availability, PermissionState, Range, ReadOptions, ReadType } from "./connectShared";

/** "1" once Pulse has shown Apple Health's permission sheet. */
export const ASKED_KEY = "pulse.apple.asked";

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

/**
 * HealthKit never tells an app whether a read was allowed (a refused type just returns nothing), so once Pulse has
 * asked, every type it reads on iOS counts as granted. Types with no Apple mapping are neither granted nor missing: no
 * sheet could grant them, so they must not keep the "more permissions" callout up. History has no 30-day cap and a
 * closed app may read when iOS wakes it.
 */
export async function permissionState(): Promise<PermissionState> {
  const asked = (await AsyncStorage.getItem(ASKED_KEY).catch(() => null)) === "1";
  return {
    granted: asked ? [...MAPPED] : [],
    missing: asked ? [] : [...MAPPED],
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

/** iOS writes nothing back: a workout recorded in Pulse is not offered on iOS (src/lib/platformFeatures.ts). */
export async function exerciseWriteAllowed(_ask: boolean): Promise<boolean> {
  return false;
}

export async function saveExercise(_w: { clientRecordId: string; start: number; end: number; exerciseType: number; title: string }): Promise<string | null> {
  return null;
}

export async function deleteExercise(_id: string): Promise<void> {}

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
