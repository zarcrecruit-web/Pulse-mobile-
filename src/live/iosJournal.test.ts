import { describe, expect, it } from "vitest";
import { acknowledgeWorkout, activeView, commandWorkout, EMPTY_JOURNAL, parseJournal, startWorkout } from "./iosJournal";
import { parseRecordedWorkout } from "./workout";

const T0 = Date.parse("2026-12-06T18:00:00Z");
const min = 60_000;
const start = () => startWorkout(EMPTY_JOURNAL, { type: "strength", timeZone: "Asia/Qatar", restingHr: 55, maxHr: 185, sex: "male" }, "ios-abc", T0);

describe("the iOS workout journal", () => {
  it("starts a workout the recorder's parser accepts, with no strap", () => {
    const s = start();
    const w = parseRecordedWorkout(JSON.stringify(s.active));
    expect(w).toMatchObject({ id: "ios-abc", type: "strength", status: "recording", startedAt: T0, deviceId: "none", link: "off", maxHr: 185 });
  });

  it("refuses a second workout while one runs", () => {
    expect(() => startWorkout(start(), { type: "run", timeZone: "Asia/Qatar" }, "ios-def", T0)).toThrow("activeWorkout");
  });

  it("counts time while recording, including time in the background, and not while paused", () => {
    let s = start();
    expect(activeView(s, T0 + 10 * min)!.activeMs).toBe(10 * min);
    [s] = commandWorkout(s, "ios-abc", "pause", T0 + 10 * min);
    expect(activeView(s, T0 + 15 * min)!.activeMs).toBe(10 * min);
    [s] = commandWorkout(s, "ios-abc", "resume", T0 + 15 * min);
    expect(s.active!.epoch).toBe(1);
    expect(activeView(s, T0 + 25 * min)!.activeMs).toBe(20 * min);
  });

  it("finishes into the pending list until the recorder acknowledges it", () => {
    let s = start();
    const [done, w] = commandWorkout(s, "ios-abc", "finish", T0 + 30 * min);
    s = done;
    expect(s.active).toBeNull();
    expect(w).toMatchObject({ status: "completed", endedAt: T0 + 30 * min, activeMs: 30 * min });
    // A second Finish answers with the same workout.
    expect(commandWorkout(s, "ios-abc", "finish", T0 + 31 * min)[1]).toEqual(w);
    expect(acknowledgeWorkout(s, "ios-abc", w.revision).pending).toEqual([]);
  });

  it("reads a damaged journal as empty", () => {
    expect(parseJournal("{oops")).toEqual(EMPTY_JOURNAL);
    expect(parseJournal(null)).toEqual(EMPTY_JOURNAL);
  });
});
