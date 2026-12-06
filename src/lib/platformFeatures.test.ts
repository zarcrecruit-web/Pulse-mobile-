import { describe, expect, it, vi } from "vitest";
import { featuresFor } from "./platformFeatures";

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));

describe("featuresFor", () => {
  it("keeps every Android-only feature on Android", () => {
    expect(featuresFor("android")).toEqual({ workoutRecording: true, widgets: true, appUpdates: true, liveHeartRate: true, fitbitAir: true });
  });

  it("turns the Android-only ones off on iOS and keeps the workout recorder", () => {
    expect(featuresFor("ios")).toEqual({ workoutRecording: true, widgets: false, appUpdates: false, liveHeartRate: false, fitbitAir: false });
  });

  it("turns everything off elsewhere", () => {
    expect(Object.values(featuresFor("web")).every((on) => on === false)).toBe(true);
  });
});
