// Apple Health samples → the Health Connect record shapes src/health/import.ts maps, so the iOS build reuses the whole
// import, pipeline and engine. Pure: no native import (react-native-health-connect is referenced for its types only).
import type { RecordResult } from "react-native-health-connect";

import { SleepStageType } from "@/health/import";
import { APPLE_SLEEP, type AppleSample } from "./types";

const iso = (d: Date) => d.toISOString();

/** Health Connect metadata for a sample: its uuid, the writing app's bundle id as the origin, its end as the change time. */
export function metadataFor(s: AppleSample): { id: string; dataOrigin: string; lastModifiedTime: string } {
  return { id: s.uuid, dataOrigin: s.source.bundleIdentifier, lastModifiedTime: iso(s.endDate) };
}

// ───────────────────────────── sleep ─────────────────────────────

/** Samples of one source closer than this belong to one night. */
const SLEEP_GAP_MS = 60 * 60 * 1000;

const STAGE_FOR: Record<number, number> = {
  [APPLE_SLEEP.asleepUnspecified]: SleepStageType.SLEEPING,
  [APPLE_SLEEP.awake]: SleepStageType.AWAKE,
  [APPLE_SLEEP.asleepCore]: SleepStageType.LIGHT,
  [APPLE_SLEEP.asleepDeep]: SleepStageType.DEEP,
  [APPLE_SLEEP.asleepREM]: SleepStageType.REM,
};

type SleepRecord = RecordResult<"SleepSession">;
type Chain = { source: string; start: number; end: number; samples: AppleSample[] };

/** Sessions with deep, light or REM stages rank above unstaged ones, then the longer first. */
const staged = (r: SleepRecord) => (r.stages ?? []).some((s) => s.stage === SleepStageType.LIGHT || s.stage === SleepStageType.DEEP || s.stage === SleepStageType.REM);
const span = (r: SleepRecord) => Date.parse(r.endTime) - Date.parse(r.startTime);
const overlaps = (a: SleepRecord, b: SleepRecord) => Date.parse(a.startTime) < Date.parse(b.endTime) && Date.parse(b.startTime) < Date.parse(a.endTime);

/**
 * One session per source and night: a source's samples chain while each starts within an hour of the chain's latest
 * end. Stages are the non-in-bed samples. Where nights from different sources overlap (Zepp's staged night and the
 * Health app's sleep-schedule "in bed"), only the best is kept: staged before unstaged, then the longer. Health
 * Connect gets one night from its source too, and mapSleep would make the longest session of a day the main sleep.
 */
export function toSleepSessions(samples: AppleSample[]): SleepRecord[] {
  const bySource = new Map<string, AppleSample[]>();
  for (const s of samples) {
    const k = s.source.bundleIdentifier;
    bySource.set(k, [...(bySource.get(k) ?? []), s]);
  }

  const chains: Chain[] = [];
  for (const [source, xs] of bySource) {
    let cur: Chain | null = null;
    for (const s of [...xs].sort((a, b) => a.startDate.getTime() - b.startDate.getTime())) {
      const start = s.startDate.getTime();
      const end = s.endDate.getTime();
      if (cur && start <= cur.end + SLEEP_GAP_MS) {
        cur.samples.push(s);
        cur.end = Math.max(cur.end, end);
      } else {
        cur = { source, start, end, samples: [s] };
        chains.push(cur);
      }
    }
  }

  const sessions: SleepRecord[] = chains.map((c) => ({
    metadata: { ...metadataFor(c.samples[0]), lastModifiedTime: new Date(c.end).toISOString() },
    startTime: new Date(c.start).toISOString(),
    endTime: new Date(c.end).toISOString(),
    stages: c.samples
      .filter((s) => s.value !== undefined && STAGE_FOR[s.value] !== undefined)
      .map((s) => ({ startTime: iso(s.startDate), endTime: iso(s.endDate), stage: STAGE_FOR[s.value as number] })),
  }));

  const ranked = [...sessions].sort((a, b) => Number(staged(b)) - Number(staged(a)) || span(b) - span(a));
  const kept: SleepRecord[] = [];
  for (const s of ranked) {
    if (!kept.some((k) => k.metadata?.dataOrigin !== s.metadata?.dataOrigin && overlaps(k, s))) kept.push(s);
  }
  return kept.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
}

// ───────────────────────────── heart rate ─────────────────────────────

/** One Health Connect heart-rate record per Apple sample, holding that one reading. */
export function toHeartRate(samples: AppleSample[]): RecordResult<"HeartRate">[] {
  return samples
    .filter((s) => s.quantity !== undefined)
    .map((s) => ({
      metadata: metadataFor(s),
      startTime: iso(s.startDate),
      endTime: iso(s.endDate),
      samples: [{ time: iso(s.startDate), beatsPerMinute: s.quantity as number }],
    }));
}
