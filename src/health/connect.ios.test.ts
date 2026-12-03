// The iOS health module over a mocked HealthKit: the HRV gate, a refused query read as empty, the conversion, the
// permission state HealthKit lets Pulse know, and the change feed that always re-reads.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryCategorySamples, queryQuantitySamples, requestAuthorization } from "@kingstinct/react-native-healthkit";
import { askPermissions, getChanges, permissionState, readAll } from "./connect.ios";
import { READ_TYPES } from "./connectShared";
import { APPLE_TYPES } from "./apple/convert";

vi.mock("react-native", () => ({ Platform: { OS: "ios" }, Linking: { openURL: vi.fn() } }));
const storage = new Map<string, string>();
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(async (k: string) => storage.get(k) ?? null), setItem: vi.fn(async (k: string, v: string) => void storage.set(k, v)) },
}));
vi.mock("@kingstinct/react-native-healthkit", () => ({
  isHealthDataAvailableAsync: vi.fn(async () => true),
  requestAuthorization: vi.fn(async () => true),
  queryQuantitySamples: vi.fn(async () => []),
  queryCategorySamples: vi.fn(async () => []),
  queryWorkoutSamples: vi.fn(async () => []),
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
    expect(await readAll("Hydration", day)).toEqual([]);
    expect(quantity).not.toHaveBeenCalled();
  });
});

describe("permissions", () => {
  it("are all missing before Pulse asks and every mapped type after", async () => {
    expect((await permissionState()).granted).toEqual([]);
    await askPermissions();
    expect(vi.mocked(requestAuthorization)).toHaveBeenCalledOnce();
    const state = await permissionState();
    const mapped = READ_TYPES.filter((t) => APPLE_TYPES[t]);
    expect(state.granted).toEqual(mapped);
    expect(state.missing).toEqual(READ_TYPES.filter((t) => !APPLE_TYPES[t]));
    expect(state.history).toBe(true);
    expect(state.background).toBe(true);
  });
});

describe("getChanges", () => {
  it("reports one change now and never expires, so every sync re-reads its recent window", async () => {
    const before = Date.now();
    const res = await getChanges({ changesToken: "apple" });
    expect(res.changesTokenExpired).toBe(false);
    expect(res.hasMore).toBe(false);
    expect(res.deletionChanges).toEqual([]);
    const t = Date.parse((res.upsertionChanges[0].record as { startTime: string }).startTime);
    expect(t).toBeGreaterThanOrEqual(before);
    expect((await getChanges({ recordTypes: ["Steps"] })).nextChangesToken).toBe("apple");
  });
});
