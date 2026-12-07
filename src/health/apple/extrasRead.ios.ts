// Reads the Apple Health extras (src/health/apple/extras.ts) live, for the Apple Health data screen. Raw samples, not
// HealthKit's statistics: a statistics option a type doesn't support raises a native exception, a sample query never does.
// Nothing is stored. A type that fails or was refused reads as no data.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { areObjectTypesAvailableAsync, queryCategorySamples, queryQuantitySamples, requestAuthorization } from "@kingstinct/react-native-healthkit";

import { EXTRA_TYPES, summarize, type ExtraSample, type ExtraSummary, type ExtraType } from "./extras";

const ASKED_KEY = "pulse.apple.extrasAsked";
const DAYS = 30;
const BATCH = 6;

/** The extras this iPhone's iOS knows (newer types are missing on older versions, and asking for one would fail). */
async function available(): Promise<ExtraType[]> {
  const ok = await areObjectTypesAvailableAsync(EXTRA_TYPES.map((t) => t.id) as never).catch(() => null);
  return ok ? EXTRA_TYPES.filter((t) => (ok as Record<string, boolean>)[t.id]) : [];
}

export const extrasSupported = true;

/** Whether Pulse has shown the sheet for the extras. */
export async function extrasAsked(): Promise<boolean> {
  return (await AsyncStorage.getItem(ASKED_KEY).catch(() => null)) === "1";
}

/** Shows Apple Health's sheet for every extra (iOS lists only those not yet answered). */
export async function askExtras(): Promise<void> {
  const types = await available();
  if (types.length > 0) await requestAuthorization({ toRead: types.map((t) => t.id) as never });
  await AsyncStorage.setItem(ASKED_KEY, "1").catch(() => {});
}

type Raw = { startDate: Date; endDate: Date; quantity?: number; unit?: string };

async function readOne(t: ExtraType, now: number): Promise<ExtraSummary | null> {
  const filter = { date: { startDate: new Date(now - DAYS * 86_400_000), endDate: new Date(now) } };
  try {
    const raw = (
      t.kind === "quantity"
        ? await queryQuantitySamples(t.id as never, { filter, limit: 0, ascending: true } as never)
        : await queryCategorySamples(t.id as never, { filter, limit: 0, ascending: true } as never)
    ) as unknown as Raw[];
    const samples: ExtraSample[] = raw.map((r) => ({ start: new Date(r.startDate).getTime(), end: new Date(r.endDate).getTime(), value: r.quantity }));
    return summarize(t, samples, raw[0]?.unit ?? null, now, new Date(now).getTimezoneOffset());
  } catch {
    return null;
  }
}

/** The extras with data in the last 30 days, a few queries at a time. */
export async function readExtras(now: number): Promise<ExtraSummary[]> {
  const types = await available();
  const out: ExtraSummary[] = [];
  for (let i = 0; i < types.length; i += BATCH) {
    const part = await Promise.all(types.slice(i, i + BATCH).map((t) => readOne(t, now)));
    for (const s of part) if (s) out.push(s);
  }
  return out;
}
