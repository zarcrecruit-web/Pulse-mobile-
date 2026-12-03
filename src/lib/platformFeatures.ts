// Features built on Android-only code, off on iOS: the workout recorder (a foreground service that writes to Health
// Connect), home-screen widgets, the APK update check, live heart rate over Bluetooth, and the Fitbit Air's battery.
import { Platform } from "react-native";

export type PlatformFeatures = { workoutRecording: boolean; widgets: boolean; appUpdates: boolean; liveHeartRate: boolean; fitbitAir: boolean };

export function featuresFor(os: string): PlatformFeatures {
  const on = os === "android";
  return { workoutRecording: on, widgets: on, appUpdates: on, liveHeartRate: on, fitbitAir: on };
}

export const platformFeatures = featuresFor(Platform.OS);
