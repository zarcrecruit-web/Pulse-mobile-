import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = new Map<string, string>();
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (k: string) => storage.get(k) ?? null,
    setItem: async (k: string, v: string) => void storage.set(k, v),
    removeItem: async (k: string) => void storage.delete(k),
    multiRemove: async (ks: string[]) => ks.forEach((k) => storage.delete(k)),
  },
}));
vi.mock("./key", () => ({ getGymKey: vi.fn() }));
vi.mock("./fetchGym", () => ({ fetchGym: vi.fn() }));
vi.mock("@/lib/telemetry", () => ({ log: vi.fn(async () => {}), report: vi.fn(async () => {}) }));

import { openMemoryStore } from "@/data/memory";
import type { GymDay, GymSet } from "@/data/types";
import { report } from "@/lib/telemetry";
import { GymError } from "./error";
import { fetchGym } from "./fetchGym";
import { getGymKey } from "./key";
import { forgetGymSync, gymStatus, syncGym } from "./syncGym";

const TZ = "Asia/Qatar";
const NOW = new Date("2026-12-05T10:00:00Z");
const day = (d: string): GymDay => ({ day: d, plan: "training", makeUpOf: null, fetchedTs: 1 });
const set = (d: string): GymSet => ({ day: d, ord: 0, exerciseKey: "a", exerciseName: "A", primary: ["chest"], secondary: [], kg: 10, reps: 5 });
const payload = (...ds: string[]) => ({ from: "x", to: "y", days: ds.map((d) => ({ day: day(d), sets: [set(d)] })) });
const fetchMock = vi.mocked(fetchGym);

beforeEach(() => {
  storage.clear();
  vi.clearAllMocks();
  vi.mocked(getGymKey).mockResolvedValue("k");
});

describe("syncGym", () => {
  it("does nothing without a key", async () => {
    vi.mocked(getGymKey).mockResolvedValue(null);
    expect(await syncGym(openMemoryStore(), { now: NOW, timeZone: TZ })).toEqual({ ran: false, days: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("writes nothing when the key is removed while the request is out", async () => {
    const store = openMemoryStore();
    fetchMock.mockImplementationOnce(async () => {
      vi.mocked(getGymKey).mockResolvedValue(null); // Remove ran during the fetch
      return payload("2026-12-04") as never;
    });
    expect(await syncGym(store, { now: NOW, timeZone: TZ })).toEqual({ ran: false, days: 0 });
    expect(await store.gymDays("2025-01-01", "2026-12-31")).toEqual([]);
    expect(await store.gymSets("2025-01-01", "2026-12-31")).toEqual([]);
    expect(storage.has("pulse.gym.lastSync")).toBe(false);
    expect(storage.has("pulse.gym.lastError")).toBe(false);
  });

  it("asks 399 days back the first time, then 14 days before the last sync's local day", async () => {
    const store = openMemoryStore();
    fetchMock.mockResolvedValue(payload("2026-12-04"));
    expect(await syncGym(store, { now: NOW, timeZone: TZ })).toEqual({ ran: true, days: 1 });
    expect(fetchMock).toHaveBeenLastCalledWith("k", "2025-11-01", "2026-12-05");
    expect(storage.get("pulse.gym.lastSync")).toBe(String(Math.floor(NOW.getTime() / 1000)));
    // 21:30 UTC on the 9th is 00:30 on the 10th in Qatar.
    storage.set("pulse.gym.lastSync", String(Date.parse("2026-12-03T21:30:00Z") / 1000));
    await syncGym(store, { now: NOW, timeZone: TZ });
    expect(fetchMock).toHaveBeenLastCalledWith("k", "2026-11-20", "2026-12-05");
  });

  it("replaces exactly [from, to]", async () => {
    const store = openMemoryStore();
    storage.set("pulse.gym.lastSync", String(Date.parse("2026-12-01T00:00:00Z") / 1000));
    await store.replaceGymDays("2026-01-01", "2026-12-05", [day("2026-10-01"), day("2026-11-25")], [set("2026-10-01"), set("2026-11-25")]);
    fetchMock.mockResolvedValue(payload("2026-12-02"));
    await syncGym(store, { now: NOW, timeZone: TZ });
    expect((await store.gymDays("2026-01-01", "2026-12-05")).map((d) => d.day)).toEqual(["2026-10-01", "2026-12-02"]);
    expect((await store.gymSets("2026-01-01", "2026-12-05")).map((s) => s.day)).toEqual(["2026-10-01", "2026-12-02"]);
  });

  it("a failure warns, keeps the data and lastSync, records the code; a success clears it", async () => {
    const store = openMemoryStore();
    storage.set("pulse.gym.lastSync", "1000");
    await store.replaceGymDays("2026-12-01", "2026-12-01", [day("2026-12-01")], []);
    fetchMock.mockRejectedValueOnce(new GymError("unauthorized"));
    expect(await syncGym(store, { now: NOW, timeZone: TZ })).toEqual({ ran: false, days: 0, warning: "gym:unauthorized" });
    expect(await store.gymDays("2026-12-01", "2026-12-01")).toHaveLength(1);
    expect(storage.get("pulse.gym.lastSync")).toBe("1000");
    expect(storage.get("pulse.gym.lastError")).toBe("unauthorized");
    expect(report).toHaveBeenCalledWith("gym.sync.failed", { reason: "unauthorized" });
    expect(await gymStatus()).toEqual({ connected: true, lastSync: 1000, lastError: "unauthorized" });
    fetchMock.mockResolvedValueOnce(payload());
    await syncGym(store, { now: NOW, timeZone: TZ });
    expect(storage.has("pulse.gym.lastError")).toBe(false);
  });
});

describe("forgetGymSync", () => {
  it("drops lastSync and lastError, keeps the key and the next run asks the full window", async () => {
    storage.set("pulse.gym.lastSync", "1000");
    storage.set("pulse.gym.lastError", "offline");
    await forgetGymSync();
    expect(storage.size).toBe(0);
    fetchMock.mockResolvedValue(payload());
    await syncGym(openMemoryStore(), { now: NOW, timeZone: TZ });
    expect(fetchMock).toHaveBeenLastCalledWith("k", "2025-11-01", "2026-12-05");
  });
});
