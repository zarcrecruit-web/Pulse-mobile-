// The iOS health module over a mocked HealthKit: the HRV gate, a refused query read as empty, the conversion, the
// permission state HealthKit lets Pulse know, and the change feed that always re-reads.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authorizationStatusFor, deleteObjects, isProtectedDataAvailableAsync, queryCategorySamples, queryQuantitySamples, requestAuthorization, saveWorkoutSample } from "@kingstinct/react-native-healthkit";
import { appleActivityFor, ASKED_KEY, askPermissions, deleteExercise, ensureInitialized, exerciseWriteAllowed, getChanges, permissionState, readAll, REQUESTED_KEY, saveExercise } from "./connect.ios";
import { READ_TYPES } from "./connectShared";
import { APPLE_ACTIVITY, APPLE_TYPES } from "./apple/convert";
import { ExerciseType } from "./import";

vi.mock("react-native", () => ({ Platform: { OS: "ios" }, Linking: { openURL: vi.fn() } }));
const storage = new Map<string, string>();
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(async (k: string) => storage.get(k) ?? null), setItem: vi.fn(async (k: string, v: string) => void storage.set(k, v)) },
}));
vi.mock("@kingstinct/react-native-healthkit", () => ({
  isHealthDataAvailableAsync: vi.fn(async () => true),
  isProtectedDataAvailableAsync: vi.fn(async () => true),
  requestAuthorization: vi.fn(async () => true),
  queryQuantitySamples: vi.fn(async () => []),
  queryCategorySamples: vi.fn(async () => []),
  queryWorkoutSamples: vi.fn(async () => []),
  authorizationStatusFor: vi.fn(() => 2),
  AuthorizationStatus: { notDetermined: 0, sharingDenied: 1, sharingAuthorized: 2 },
  saveWorkoutSample: vi.fn(async () => ({ uuid: "hk-1" })),
  deleteObjects: vi.fn(async () => 1),
  WorkoutActivityType: { walking: 52, running: 37, cycling: 13, traditionalStrengthTraining: 50, highIntensityIntervalTraining: 63, other: 3000 },
}));

const quantity = vi.mocked(queryQuantitySamples);
const category = vi.mocked(queryCategorySamples);
const day = { start: new Date("2026-12-01T00:00:00+03:00"), end: new Date("2026-12-02T00:00:00+03:00") };
const zepp = { source: { name: "Zepp", bundleIdentifier: "com.huami.watch" } };

beforeEach(() => {
  storage.clear();
  quantity.mockReset();
  quantity.mockResolvedValue([]);
  category.mockReset();
  category.mockResolvedValue([]);
  vi.mocked(isProtectedDataAvailableAsync).mockResolvedValue(true);
});

describe("readAll", () => {
  it("returns no HRV while Apple HRV is kept out of scoring", async () => {
    expect(await readAll("HeartRateVariabilityRmssd", day)).toEqual([]);
    expect(quantity).not.toHaveBeenCalled();
  });

  it("reads a refused query as empty", async () => {
    quantity.mockRejectedValue(new Error("Authorization not determined"));
    expect(await readAll("RestingHeartRate", day)).toEqual([]);
  });

  it("fails a read when the phone locks mid-sync instead of reading it as empty", async () => {
    quantity.mockRejectedValue(new Error("Protected health data is inaccessible"));
    vi.mocked(isProtectedDataAvailableAsync).mockResolvedValue(false);
    await expect(readAll("RestingHeartRate", day)).rejects.toThrow();
  });

  it("converts steps through the Apple mapping, asking for the whole range with no limit", async () => {
    const start = new Date("2026-12-01T09:00:00+03:00");
    const end = new Date("2026-12-01T09:01:00+03:00");
    quantity.mockResolvedValue([{ uuid: "a1", startDate: start, endDate: end, quantity: 95, sourceRevision: zepp }] as never);
    const records = await readAll("Steps", day);
    expect(records).toEqual([{ metadata: { id: "a1", dataOrigin: "com.huami.watch", lastModifiedTime: end.toISOString() }, startTime: start.toISOString(), endTime: end.toISOString(), count: 95 }]);
    const [id, opts] = quantity.mock.calls[0] as unknown as [string, { limit: number; unit: string; filter: { date: { startDate: Date; endDate: Date } } }];
    expect(id).toBe("HKQuantityTypeIdentifierStepCount");
    expect(opts.limit).toBe(0);
    expect(opts.unit).toBe("count");
    expect(opts.filter.date).toEqual({ startDate: day.start, endDate: day.end });
  });

  it("reads nothing for a type Pulse does not read on iOS", async () => {
    expect(await readAll("ElevationGained", day)).toEqual([]);
    expect(quantity).not.toHaveBeenCalled();
  });
});

describe("permissions", () => {
  it("reads each Nutrition identifier in its own unit, and a refused new query as empty", async () => {
    await readAll("Nutrition", day);
    const units = Object.fromEntries(quantity.mock.calls.map(([id, o]) => [id, (o as unknown as { unit: string }).unit]));
    expect(units).toEqual({
      HKQuantityTypeIdentifierDietaryEnergyConsumed: "kcal",
      HKQuantityTypeIdentifierDietaryProtein: "g",
      HKQuantityTypeIdentifierDietaryCarbohydrates: "g",
      HKQuantityTypeIdentifierDietaryFatTotal: "g",
    });
    quantity.mockRejectedValue(new Error("Authorization not determined"));
    category.mockRejectedValue(new Error("Authorization not determined"));
    expect(await readAll("Hydration", day)).toEqual([]);
    expect(await readAll("MenstruationFlow", day)).toEqual([]);
    vi.mocked(isProtectedDataAvailableAsync).mockResolvedValue(false);
    await expect(readAll("BloodGlucose", day)).rejects.toThrow();
  });

  it("converts water and flow end to end", async () => {
    const t = new Date("2026-12-01T08:00:00+03:00");
    quantity.mockResolvedValue([{ uuid: "w1", startDate: t, endDate: t, quantity: 300, sourceRevision: zepp }] as never);
    expect((await readAll("Hydration", day))[0].volume.inMilliliters).toBe(300);
    category.mockResolvedValue([{ uuid: "f1", startDate: t, endDate: t, value: 3, sourceRevision: zepp }] as never);
    expect((await readAll("MenstruationFlow", day))[0].flow).toBe(2);
  });

  it("are the mapped types missing before Pulse asks", async () => {
    expect((await permissionState()).missing).toEqual(READ_TYPES.filter((t) => APPLE_TYPES[t]));
  });

  it("are all missing before Pulse asks and every mapped type after", async () => {
    expect((await permissionState()).granted).toEqual([]);
    await askPermissions();
    expect(vi.mocked(requestAuthorization)).toHaveBeenCalledOnce();
    const state = await permissionState();
    const mapped = READ_TYPES.filter((t) => APPLE_TYPES[t]);
    expect(state.granted).toEqual(mapped);
    expect(state.granted).toEqual(expect.arrayContaining(["Hydration", "BloodPressure", "MenstruationFlow"]));
    expect(state.granted).toContain("SkinTemperature");
    expect(state.granted).not.toContain("ElevationGained");
    // Types Apple Health has no mapping for are neither granted nor missing: no sheet could grant them.
    expect(state.missing).toEqual([]);
    expect(state.granted.length + state.missing.length).toBeLessThan(READ_TYPES.length);
    expect(state.history).toBe(true);
    expect(state.background).toBe(true);
  });
});

describe("permissions for types added later", () => {
  const NEW = ["Hydration", "Nutrition", "BloodPressure", "BloodGlucose", "BodyTemperature", "FloorsClimbed", "MenstruationFlow"];

  it("an install that asked before the new types existed reports them missing, and nothing after asking", async () => {
    storage.set(ASKED_KEY, "1"); // an older build: asked, with no list of what
    const before = await permissionState();
    const mapped = READ_TYPES.filter((t) => APPLE_TYPES[t]);
    expect(before.granted).toEqual(expect.arrayContaining(["SleepSession", "HeartRate", "Steps", "TotalCaloriesBurned", "ExerciseSession"]));
    expect(before.missing).toEqual(expect.arrayContaining(NEW.filter((t) => mapped.includes(t as never))));
    expect(before.missing.length).toBeGreaterThan(0);
    expect([...before.granted, ...before.missing].sort()).toEqual([...mapped].sort());

    const after = await askPermissions();
    expect(after.missing).toEqual([]);
    expect(after.granted).toEqual(mapped);
    expect(JSON.parse(storage.get(REQUESTED_KEY)!)).toEqual(expect.arrayContaining(["HKQuantityTypeIdentifierDietaryWater"]));
  });

  it("a stored list missing one identifier reports that type missing", async () => {
    const all = READ_TYPES.flatMap((t) => APPLE_TYPES[t]?.ids ?? []);
    storage.set(ASKED_KEY, "1");
    storage.set(REQUESTED_KEY, JSON.stringify(all.filter((id) => id !== "HKQuantityTypeIdentifierBasalEnergyBurned")));
    expect((await permissionState()).missing).toEqual(["TotalCaloriesBurned"]);
  });
});

describe("ensureInitialized", () => {
  it("fails while the phone is locked, so a background sync clears nothing and counts as failed", async () => {
    vi.mocked(isProtectedDataAvailableAsync).mockResolvedValue(false);
    await expect(ensureInitialized()).rejects.toThrow("healthLocked");
    vi.mocked(isProtectedDataAvailableAsync).mockResolvedValue(true);
    expect(await ensureInitialized()).toBe(true);
  });
});

describe("getChanges", () => {
  it("reports one change and one deletion now and never expires, so every sync replaces its recent window", async () => {
    const before = Date.now();
    const res = await getChanges({ changesToken: "apple" });
    expect(res.changesTokenExpired).toBe(false);
    expect(res.hasMore).toBe(false);
    // A deletion makes sync.ts replace the window (clearImported, scores kept): a night or workout Apple Health no
    // longer returns, or that the overlap rule now drops, leaves the store.
    expect(res.deletionChanges).toHaveLength(1);
    const t = Date.parse((res.upsertionChanges[0].record as { startTime: string }).startTime);
    expect(t).toBeGreaterThanOrEqual(before);
    expect((await getChanges({ recordTypes: ["Steps"] })).nextChangesToken).toBe("apple");
  });
});

describe("workouts saved to Apple Health", () => {
  const w = { clientRecordId: "ios-abc", start: Date.parse("2026-12-01T18:00:00Z"), end: Date.parse("2026-12-01T19:00:00Z"), exerciseType: 70, title: "Strength" };

  beforeEach(() => {
    vi.mocked(authorizationStatusFor).mockReturnValue(2 as never);
    vi.mocked(saveWorkoutSample).mockClear();
    vi.mocked(deleteObjects).mockClear();
    vi.mocked(requestAuthorization).mockClear();
  });

  it("asks only for writing workouts, and reads the answer HealthKit gives", async () => {
    expect(await exerciseWriteAllowed(true)).toBe(true);
    expect(requestAuthorization).toHaveBeenCalledWith({ toShare: ["HKWorkoutTypeIdentifier"] });
    vi.mocked(authorizationStatusFor).mockReturnValue(1 as never);
    expect(await exerciseWriteAllowed(false)).toBe(false);
  });

  it("saves the time and type and returns the uuid the import will give it", async () => {
    expect(await saveExercise(w)).toBe("hk-1");
    expect(saveWorkoutSample).toHaveBeenCalledWith(50, [], new Date(w.start), new Date(w.end), undefined, { HKExternalUUID: "ios-abc" });
  });

  it("saves nothing without the write permission", async () => {
    vi.mocked(authorizationStatusFor).mockReturnValue(1 as never);
    expect(await saveExercise(w)).toBeNull();
    expect(saveWorkoutSample).not.toHaveBeenCalled();
  });

  it("maps each Pulse workout type to the activity convert.ts reads back", () => {
    for (const [hc, hk] of [[79, 52], [56, 37], [8, 13], [70, 50], [36, 63], [0, 3000]] as const) {
      expect(appleActivityFor(hc)).toBe(hk);
      if (hk !== 3000) expect(ExerciseType[APPLE_ACTIVITY[hk]]).toBe(hc);
    }
  });

  it("deletes by uuid, and refuses without the permission so Pulse keeps its copy", async () => {
    await deleteExercise("hk-1");
    expect(deleteObjects).toHaveBeenCalledWith("HKWorkoutTypeIdentifier", { uuid: "hk-1" });
    vi.mocked(authorizationStatusFor).mockReturnValue(1 as never);
    await expect(deleteExercise("hk-1")).rejects.toThrow("healthPermission");
  });
});
