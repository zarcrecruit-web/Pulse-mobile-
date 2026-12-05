// HealthKit queries as Apple samples (src/health/apple/types.ts), for connect.ios.ts and the iOS HRV check. Imports the
// native library, so only iOS code reaches it.
import { isProtectedDataAvailableAsync, queryCategorySamples, queryQuantitySamples, queryWorkoutSamples } from "@kingstinct/react-native-healthkit";

import type { Range } from "../connectShared";
import type { AppleSample, AppleWorkout } from "./types";

type Raw = { uuid: string; startDate: Date; endDate: Date; quantity?: number; value?: number; sourceRevision?: { source?: { bundleIdentifier?: string; name?: string } } };

const toSample = (r: Raw, typeId: string): AppleSample => ({
  uuid: r.uuid,
  typeId,
  startDate: new Date(r.startDate),
  endDate: new Date(r.endDate),
  source: { bundleIdentifier: r.sourceRevision?.source?.bundleIdentifier ?? "unknown", name: r.sourceRevision?.source?.name ?? "" },
  quantity: r.quantity,
  value: r.value,
});

/**
 * One identifier's samples in the range; a refused or failed query is read as none. A query that fails because the phone
 * is locked throws instead: an empty read there would erase what the sync replaces.
 */
export async function query(kind: "quantity" | "category" | "workout", id: string, unit: string | undefined, range: Range, limit: number): Promise<AppleSample[]> {
  const filter = { date: { startDate: range.start, endDate: range.end } };
  try {
    if (kind === "quantity") return ((await queryQuantitySamples(id as never, { filter, limit, ascending: true, unit } as never)) as unknown as Raw[]).map((r) => toSample(r, id));
    if (kind === "category") return ((await queryCategorySamples(id as never, { filter, limit, ascending: true } as never)) as unknown as Raw[]).map((r) => toSample(r, id));
    const workouts = (await queryWorkoutSamples({ filter, limit, ascending: true } as never)) as unknown as (Raw & { workoutActivityType: number })[];
    return workouts.map((w): AppleWorkout => ({ ...toSample(w, id), activityType: Number(w.workoutActivityType) }));
  } catch (e) {
    if (!(await isProtectedDataAvailableAsync().catch(() => true))) throw e;
    return [];
  }
}

