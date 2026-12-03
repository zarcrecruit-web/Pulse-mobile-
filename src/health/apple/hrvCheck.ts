// The Apple HRV night summary for the data check on iOS: per wake day, how many SDNN readings the band's app wrote to
// Apple Health inside that night's main sleep (start through two minutes after its end, as the import counts a night)
// and in the morning (00:00–12:00 local) outside it. It tells the owner whether Recovery and Stress can rest on them
// (src/health/apple/hrvPolicy.ts). Pure: the readings come from runHrvCheck.ios.ts.
import type { RecordResult } from "react-native-health-connect";

import { mapSleep } from "@/health/import";
import { wall } from "@/lib/time";
import type { AppleSample } from "./types";

export type HrvNight = { day: string; inSleep: number; morning: number; values: number[]; sources: string[] };

const AFTER_WAKE_S = 120;

/** Per wake day in `days` (in that order): the readings inside the main sleep and the morning readings outside it. */
export function summarizeHrvNights(hrv: AppleSample[], sleeps: RecordResult<"SleepSession">[], tz: string, days: string[]): HrvNight[] {
  const main = new Map(mapSleep(sleeps, tz).sessions.filter((s) => s.isMain).map((s) => [s.day, s]));
  const nights = new Map(days.map((day): [string, HrvNight] => [day, { day, inSleep: 0, morning: 0, values: [], sources: [] }]));
  const sorted = [...hrv].filter((h) => h.quantity !== undefined).sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  for (const h of sorted) {
    const t = Math.floor(h.startDate.getTime() / 1000);
    const w = wall(t, tz);
    const sleepDay = [...main.values()].find((s) => t >= s.startTs && t <= s.endTs + AFTER_WAKE_S)?.day;
    const night = nights.get(sleepDay ?? w.day);
    if (!night) continue;
    if (sleepDay) night.inSleep += 1;
    else if (w.time < "12:00") night.morning += 1;
    else continue;
    night.values.push(h.quantity as number);
    if (!night.sources.includes(h.source.name)) night.sources.push(h.source.name);
  }
  return [...nights.values()];
}

/** The summary as plain text for the shared data check: one line per night. */
export function hrvReportText(nights: HrvNight[]): string {
  const lines = nights.map((n) => {
    const values = n.values.length ? ` · ${n.values.map((v) => Math.round(v)).join(", ")} ms` : "";
    const sources = n.sources.length ? ` · ${n.sources.join(", ")}` : "";
    return `${n.day}: ${n.inSleep} in sleep, ${n.morning} morning${values}${sources}`;
  });
  return ["Apple Health HRV (SDNN) per night", ...lines].join("\n");
}
