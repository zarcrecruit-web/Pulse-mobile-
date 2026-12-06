// iOS: Metro picks this file over index.ts. There is no native recorder on iOS, so the journal is kept in TypeScript
// (src/live/iosJournal.ts) in AsyncStorage, behind the same API workoutRecorder.ts calls. It records time, not heart
// rate: no strap is needed and no notification channel (those are the Android service's).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { acknowledgeWorkout, activeView, commandWorkout, EMPTY_JOURNAL, parseJournal, startWorkout, type JournalStart, type JournalState } from "../../src/live/iosJournal";

const KEY = "pulse.workouts.journal";

export const workoutNativeAvailable = true;
/** What starting a workout needs on this platform: iOS needs neither a live strap nor the notification channel. */
export const workoutNeeds = { strap: false, notification: false };

/** One read-modify-write at a time, so a poll and a tap never write over each other. */
let queue: Promise<unknown> = Promise.resolve();
function locked<T>(run: () => Promise<T>): Promise<T> {
  const next = queue.then(run, run);
  queue = next.catch(() => {});
  return next;
}
async function load(): Promise<JournalState> {
  return parseJournal(await AsyncStorage.getItem(KEY));
}
async function save(s: JournalState): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(s));
}
const newId = (now: number) => `ios-${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const workoutNative = {
  notificationsEnabled: async () => true,
  start: (config: unknown) => locked(async () => {
    const now = Date.now();
    const next = startWorkout(await load(), config as JournalStart, newId(now), now);
    await save(next);
    return JSON.stringify(next.active);
  }),
  command: (id: string, action: "pause" | "resume" | "finish") => locked(async () => {
    const [next, session] = commandWorkout(await load(), id, action, Date.now());
    await save(next);
    return JSON.stringify(session);
  }),
  active: () => locked(async () => {
    const view = activeView(await load(), Date.now());
    return view ? JSON.stringify(view) : null;
  }),
  pending: () => locked(async () => JSON.stringify((await load()).pending)),
  /** No heart-rate samples on iOS: every page is empty and final. */
  samples: async (_id: string, offset: number) => JSON.stringify({ samples: [], offset, more: false }),
  acknowledge: (id: string, revision: number) => locked(async () => { await save(acknowledgeWorkout(await load(), id, revision)); }),
  resetPending: async () => false,
  /** A reset of Pulse's data clears the journal too (workoutRecorder refuses one while a workout runs). */
  beginReset: () => locked(async () => { await save(EMPTY_JOURNAL); }),
  finishReset: async () => {},
};
