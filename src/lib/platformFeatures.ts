// Features built on Android-only code, off on iOS: home-screen widgets, the APK update check, live heart rate over
// Bluetooth, and the Fitbit Air's battery. The workout recorder runs on both: a foreground service on Android, a
// TypeScript journal on iOS (modules/pulse-workouts/index.ios.ts) that saves the workout to Apple Health.
import { Platform } from "react-native";

export type PlatformFeatures = { workoutRecording: boolean; widgets: boolean; appUpdates: boolean; liveHeartRate: boolean; fitbitAir: boolean };

export function featuresFor(os: string): PlatformFeatures {
  const on = os === "android";
  return { workoutRecording: on || os === "ios", widgets: on, appUpdates: on, liveHeartRate: on, fitbitAir: on };
}

export const platformFeatures = featuresFor(Platform.OS);
