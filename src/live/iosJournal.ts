// The workout journal on iOS, where there is no native recorder (modules/pulse-workouts is an Android foreground
// service that owns the band's Bluetooth link). It is the same API in TypeScript over one stored JSON value: the
// running workout and the finished ones the recorder has not taken in yet. iOS stops JavaScript in the background, so
// the clock is kept as "active time so far" plus "running since", and a workout counts the time it spent in the
// background. It records no heart rate: on iOS the workout's heart rate comes back from Apple Health with the band's
// data. Pure: the caller passes the clock and the storage (modules/pulse-workouts/index.ios.ts).
import type { RecordedWorkout } from "./workout";

export type JournalState = {
  active: RecordedWorkout | null;
  /** When the running workout last started or resumed; null while paused. */
  runningSince: number | null;
  /** Finished workouts not yet acknowledged by the recorder. */
  pending: RecordedWorkout[];
};
export const EMPTY_JOURNAL: JournalState = { active: null, runningSince: null, pending: [] };

/** The start config workoutRecorder.ts sends: the calibration, the strain setup, the type and labels. */
export type JournalStart = Partial<RecordedWorkout> & Pick<RecordedWorkout, "type" | "timeZone">;

/** The active time up to `now`: the stored total plus the running stretch. */
export function activeMsAt(s: JournalState, now: number): number {
  if (!s.active) return 0;
  return s.active.activeMs + (s.runningSince !== null ? Math.max(0, now - s.runningSince) : 0);
}

/** The running workout as the recorder reads it: its active time brought up to `now`. */
export function activeView(s: JournalState, now: number): RecordedWorkout | null {
  return s.active ? { ...s.active, activeMs: activeMsAt(s, now) } : null;
}

export function startWorkout(s: JournalState, config: JournalStart, id: string, now: number): JournalState {
  if (s.active) throw new Error("activeWorkout");
  const active: RecordedWorkout = {
    schemaVersion: 1,
    id,
    type: config.type,
    status: "recording",
    startedAt: now,
    endedAt: null,
    updatedAt: now,
    activeMs: 0,
    revision: 1,
    seq: 0,
    epoch: 0,
    deviceId: config.deviceId || "none",
    deviceName: config.deviceName ?? null,
    timeZone: config.timeZone,
    restingHr: config.restingHr ?? null,
    maxHr: config.maxHr ?? null,
    sex: config.sex ?? null,
    estimatedMaxHr: config.estimatedMaxHr ?? false,
    algorithmVersion: 1,
    link: "off",
    lastBpm: null,
    lastSampleAt: null,
    error: null,
    ...(config.strainSetup ? { strainSetup: config.strainSetup } : {}),
    ...(config.target !== undefined ? { target: config.target } : {}),
    ...(config.body !== undefined ? { body: config.body } : {}),
  };
  return { ...s, active, runningSince: now };
}

/** Pause, resume or finish the running workout `id`. Returns the new state and the workout as it now stands. */
export function commandWorkout(s: JournalState, id: string, action: "pause" | "resume" | "finish", now: number): [JournalState, RecordedWorkout] {
  const a = s.active;
  if (!a || a.id !== id) {
    // Already finished (a second Finish, or one from an older screen): answer with it unchanged.
    const done = s.pending.find((w) => w.id === id);
    if (done) return [s, done];
    throw new Error("invalidSession");
  }
  const activeMs = activeMsAt(s, now);
  const bump = { activeMs, updatedAt: now, revision: a.revision + 1 };
  if (action === "pause") {
    if (a.status === "paused") return [s, activeView(s, now)!];
    const active: RecordedWorkout = { ...a, ...bump, status: "paused" };
    return [{ ...s, active, runningSince: null }, active];
  }
  if (action === "resume") {
    if (a.status === "recording") return [s, activeView(s, now)!];
    // A new segment, as the Android recorder starts one after a pause.
    const active: RecordedWorkout = { ...a, ...bump, status: "recording", epoch: a.epoch + 1 };
    return [{ ...s, active, runningSince: now }, active];
  }
  const done: RecordedWorkout = { ...a, ...bump, status: "completed", endedAt: now };
  return [{ active: null, runningSince: null, pending: [...s.pending.filter((w) => w.id !== id), done] }, done];
}

/** The recorder has stored a finished workout: forget it. */
export function acknowledgeWorkout(s: JournalState, id: string, revision: number): JournalState {
  return { ...s, pending: s.pending.filter((w) => !(w.id === id && w.revision <= revision)) };
}

/** Reads a stored journal; anything damaged reads as empty rather than throwing at every poll. */
export function parseJournal(raw: string | null): JournalState {
  if (!raw) return EMPTY_JOURNAL;
  try {
    const x = JSON.parse(raw) as Partial<JournalState>;
    return {
      active: x.active ?? null,
      runningSince: typeof x.runningSince === "number" ? x.runningSince : null,
      pending: Array.isArray(x.pending) ? x.pending : [],
    };
  } catch {
    return EMPTY_JOURNAL;
  }
}
