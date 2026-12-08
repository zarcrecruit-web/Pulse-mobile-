// Features built on Android-only code, off on iOS: home-screen widgets and the Fitbit Air's battery. Live heart
// rate over Bluetooth runs on both (the standard Heart Rate Service; on iOS, iOS's Bluetooth prompt). The workout recorder runs on both: a foreground service on Android, a
// TypeScript journal on iOS (modules/pulse-workouts/index.ios.ts) that saves the workout to Apple Health.
// The update check runs on both: Android installs the APK, iOS hands the .ipa to SideStore (src/state/update.ts).
import { Platform } from "react-native";

export type PlatformFeatures = { workoutRecording: boolean; widgets: boolean; appUpdates: boolean; liveHeartRate: boolean; fitbitAir: boolean };

export function featuresFor(os: string): PlatformFeatures {
  const on = os === "android";
  return { workoutRecording: on || os === "ios", widgets: on, appUpdates: on || os === "ios", liveHeartRate: on || os === "ios", fitbitAir: on };
}

export const platformFeatures = featuresFor(Platform.OS);
