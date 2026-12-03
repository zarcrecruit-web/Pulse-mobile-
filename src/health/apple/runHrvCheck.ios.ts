// iOS: the Apple HRV night summary for the data check, read past the scoring gate (hrvPolicy.ts) straight from HealthKit,
// with the nights from Apple Health's sleep as the import reads them.
import { readAll } from "@/health/connect";
import { addDays, localDay, localMidnight } from "@/lib/time";
import { APPLE_TYPES } from "./convert";
import { hrvReportText, summarizeHrvNights } from "./hrvCheck";
import { query } from "./query";

export async function appleHrvReport(timeZone: string, days = 14): Promise<string | null> {
  const now = new Date();
  const today = localDay(Math.floor(now.getTime() / 1000), timeZone);
  const list = Array.from({ length: days }, (_, i) => addDays(today, -i));
  const start = new Date((localMidnight(list[days - 1], timeZone) - 86_400) * 1000);
  const read = APPLE_TYPES.HeartRateVariabilityRmssd;
  const hrv = read ? await query(read.kind, read.ids[0], read.unit, { start, end: now }, 0) : [];
  const sleeps = await readAll("SleepSession", { start, end: now });
  return hrvReportText(summarizeHrvNights(hrv, sleeps, timeZone, list));
}
