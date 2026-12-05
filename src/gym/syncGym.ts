// The Gym Coach import as one step of the sync run: ask for the days since the last good sync (a year on the first),
// replace exactly that range in the store, and note when it worked. A failure is a warning code, never an error:
// the sync run goes on to scoring without it.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Store } from "@/data/store";
import { log, report } from "@/lib/telemetry";
import { addDays, localDay } from "@/lib/time";
import { GymError } from "./error";
import { fetchGym } from "./fetchGym";
import { getGymKey } from "./key";

export const LAST_SYNC_KEY = "pulse.gym.lastSync";
export const LAST_ERROR_KEY = "pulse.gym.lastError";
/** The first import reaches back this far; a later one re-reads this many days before the last good sync. */
const FIRST_DAYS = 399;
const OVERLAP_DAYS = 14;

export type GymSyncResult = { ran: boolean; days: number; warning?: string };

export async function syncGym(store: Store, opts: { now: Date; timeZone: string }): Promise<GymSyncResult> {
  const key = await getGymKey();
  if (!key) return { ran: false, days: 0 };
  const nowS = Math.floor(opts.now.getTime() / 1000);
  const to = localDay(nowS, opts.timeZone);
  const last = Number(await AsyncStorage.getItem(LAST_SYNC_KEY).catch(() => null));
  const from = Number.isFinite(last) && last > 0 ? addDays(localDay(last, opts.timeZone), -OVERLAP_DAYS) : addDays(to, -FIRST_DAYS);
  try {
    const payload = await fetchGym(key, from, to);
    // Remove may have run while the request was out: with the key gone, write nothing (no days, no sync mark).
    if (!(await getGymKey())) return { ran: false, days: 0 };
    await store.replaceGymDays(from, to, payload.days.map((d) => d.day), payload.days.flatMap((d) => d.sets));
    await AsyncStorage.setItem(LAST_SYNC_KEY, String(nowS));
    await AsyncStorage.removeItem(LAST_ERROR_KEY).catch(() => {});
    void log("info", "gym.sync.ok", { days: payload.days.length });
    return { ran: true, days: payload.days.length };
  } catch (e) {
    const code = e instanceof GymError ? e.code : "unknown";
    await AsyncStorage.setItem(LAST_ERROR_KEY, code).catch(() => {});
    void report("gym.sync.failed", { reason: code });
    return { ran: false, days: 0, warning: `gym:${code}` };
  }
}

/** For Settings: whether a key is saved, when the last import worked (epoch s) and the last failure's code. */
export async function gymStatus(): Promise<{ connected: boolean; lastSync: number | null; lastError: string | null }> {
  const [key, sync, error] = await Promise.all([getGymKey(), AsyncStorage.getItem(LAST_SYNC_KEY).catch(() => null), AsyncStorage.getItem(LAST_ERROR_KEY).catch(() => null)]);
  const n = Number(sync);
  return { connected: !!key, lastSync: sync && Number.isFinite(n) && n > 0 ? n : null, lastError: error || null };
}

/** After the store's rows are cleared: the next sync starts from the full window again. The key stays. */
export async function forgetGymSync(): Promise<void> {
  await AsyncStorage.multiRemove([LAST_SYNC_KEY, LAST_ERROR_KEY]).catch(() => {});
}
