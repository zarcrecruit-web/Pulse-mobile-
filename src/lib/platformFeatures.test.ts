import { describe, expect, it, vi } from "vitest";
import { featuresFor } from "./platformFeatures";

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));

describe("featuresFor", () => {
  it("keeps every Android-only feature on Android", () => {
    expect(featuresFor("android")).toEqual({ workoutRecording: true, widgets: true, appUpdates: true, liveHeartRate: true, fitbitAir: true });
  });

  it("turns them all off on iOS", () => {
    expect(Object.values(featuresFor("ios")).every((on) => on === false)).toBe(true);
  });
});
