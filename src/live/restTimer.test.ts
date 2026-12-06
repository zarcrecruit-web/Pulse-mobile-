import { describe, expect, it } from "vitest";
import { extendRest, REST_MAX_S, remainingS, remainingShare, restClock, startRest } from "./restTimer";

const T0 = 1_000_000;

describe("rest timer", () => {
  it("counts down from the chosen length to zero and stays there", () => {
    const r = startRest(90, T0);
    expect(remainingS(r, T0)).toBe(90);
    expect(remainingS(r, T0 + 500)).toBe(90);
    expect(remainingS(r, T0 + 89_001)).toBe(1);
    expect(remainingS(r, T0 + 90_000)).toBe(0);
    expect(remainingS(r, T0 + 200_000)).toBe(0);
  });

  it("keeps time from the clock, so a locked phone does not slow it down", () => {
    const r = startRest(60, T0);
    expect(remainingS(r, T0 + 45_000)).toBe(15);
  });

  it("adds 15 seconds to a running rest, and to one that just ended from now", () => {
    const r = startRest(60, T0);
    expect(remainingS(extendRest(r, T0 + 10_000), T0 + 10_000)).toBe(65);
    expect(remainingS(extendRest(r, T0 + 70_000), T0 + 70_000)).toBe(15);
    expect(extendRest(null, T0)).toBeNull();
  });

  it("never runs longer than the cap", () => {
    expect(remainingS(startRest(99_999, T0), T0)).toBe(REST_MAX_S);
    let r = startRest(REST_MAX_S, T0);
    r = extendRest(r, T0);
    expect(remainingS(r, T0)).toBe(REST_MAX_S);
  });

  it("draws the ring from full to empty", () => {
    const r = startRest(100, T0);
    expect(remainingShare(r, T0)).toBe(1);
    expect(remainingShare(r, T0 + 25_000)).toBe(0.75);
    expect(remainingShare(r, T0 + 150_000)).toBe(0);
    expect(remainingShare(null, T0)).toBe(0);
  });

  it("formats minutes and seconds", () => {
    expect(restClock(90)).toBe("1:30");
    expect(restClock(5)).toBe("0:05");
    expect(restClock(180)).toBe("3:00");
  });
});
