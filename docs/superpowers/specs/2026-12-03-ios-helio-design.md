# Pulse on iPhone, fed by an Amazfit Helio Strap

Date: 2026-12-03 · Status: approved by the owner, 2026-12-03

## Intent

The owner wears an **Amazfit Helio Strap** and uses an **iPhone**. They want Pulse's scores from that strap:
**Recovery, Strain, Sleep (Sleep Performance), Pulse Age, Stress and Energy Bank**. Pulse today is Android-only and
reads a Fitbit through Health Connect. This work makes Pulse run on iOS and read the Helio's data from **Apple
Health** (HealthKit), keeping the on-device engine as it is.

It is for the owner's own phone, in the owner's own fork (the upstream repo is `adityaongit/pulse-mobile`,
PolyForm Noncommercial 1.0.0: personal, non-commercial use only).

## How the data gets there

```mermaid
flowchart LR
  H[Helio Strap] -->|Bluetooth| Z[Zepp app]
  Z -->|Zepp › Profile › Add accounts › Apple Health| AH[(Apple Health)]
  AH -->|HealthKit read| R[src/health/apple/* reader]
  R -->|Apple samples → HealthInput| M[src/health/import.ts mappers, unchanged]
  M --> DB[(SQLite)] --> P[pipeline + engine, unchanged] --> UI[screens]
```

There is no documented way to read the strap's stored data directly over Bluetooth, so Apple Health is the only
source. Live heart rate (standard BLE Heart Rate Service 0x180D, which the Helio can broadcast) is a later, optional
extra, display-only as on Android.

## Goals

1. Pulse builds for iOS with **EAS Build (Expo cloud)**; the owner has **no Mac**.
2. Pulse reads Apple Health on the iPhone and produces the six scores from Helio data.
3. A **data check** (phase 1) shows, per night and per type, what Zepp actually writes to Apple Health, so the owner
   can judge whether Recovery and Stress are trustworthy before the full port is relied on.
4. Android keeps working exactly as today (same Health Connect path, same tests passing).

## Non-goals (for this project)

- Home-screen widgets on iOS (WidgetKit), Live Activities for workouts, the Fitbit Air battery (`modules/pulse-air`).
- The in-app APK updater (`src/state/update.ts`): hidden on iOS.
- App Store or public TestFlight release. Distribution is to the owner's own device only.
- Reading the strap directly over Bluetooth for scoring.
- Writing anything back to Apple Health in the first version (the Android `saveExercise` write-back stays Android-only).

## Anti-goals (it would be a failure if…)

- Pulse shows a **made-up or silently wrong** Recovery/Stress because Helio HRV is sparse or a different measure.
  The project's "honest states" rule holds: a score that lacks data shows its reason, not a number.
- The Android build or its tests break.
- Any health data leaves the phone (telemetry stays codes-only; see Constraints on Sentry).

## Constraints and known facts

- **Expo SDK 57, React Native 0.86**, Continuous Native Generation: `ios/` is generated and never edited by hand;
  native setup goes in `app.json` and config plugins (AGENTS.md rules).
- **Apple Developer Program** membership (paid, $99/yr) is needed for the HealthKit entitlement on a real device and
  for EAS iOS builds. The owner must create it; EAS manages certificates and provisioning profiles.
- **Expo account**: `app.json` `owner` (`adityajindals-team`) and `extra.eas.projectId` belong to the upstream
  maintainer and must be replaced with the owner's own (`eas init`).
- **Sentry**: `eas.json` carries the maintainer's DSN. The owner's builds must not report to it: remove the DSN from
  the iOS profiles (telemetry off) unless the owner supplies their own.
- **HRV in Apple Health is SDNN** (`HKQuantityTypeIdentifierHeartRateVariabilitySDNN`); Pulse's engine expects RMSSD.
  Zepp only began exporting Helio HRV with firmware 3.3.10.3 (late 2025), and reports say it writes only a few
  readings a day, not an overnight series.
- Sleep stages, heart rate, resting HR, SpO₂, respiratory rate, steps, VO₂ max and workouts are reported to sync
  from Zepp; unconfirmed officially, so the data check verifies them.
- AGENTS.md's rule "Health Connect only, Android only … no iOS config" is changed in this fork to describe the two
  sources (Health Connect on Android, Apple Health on iOS); its other rules (honest states, causality, no native
  edits, i18n copy, telemetry) still apply. The halo reference at `~/personal/halo` is not available to this fork.
- iOS background execution is limited: HealthKit background delivery and BGTaskScheduler run when iOS allows, not on
  a fixed schedule.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| **A** | Pulse on iPhone reading Apple Health, built with EAS | Needs Apple Developer account; Recovery/Stress depend on Zepp's HRV feed | **Chosen by the owner** |
| B | Run Pulse's engine on the owner's Gym Coach data as a web page | No iOS app or Apple account, but off-phone, limited to what Gym Coach stores (likely no all-day HR for Strain), license friction | Not chosen |
| — | Read the Helio directly over Bluetooth | Proprietary Zepp protocol, no third-party support found | Ruled out |

## Design

### 1. iOS project setup (config only)

- `app.json`: `platforms: ["android", "ios"]`; `ios.bundleIdentifier` (owner's own, e.g. a reverse-domain they own);
  `ios.infoPlist` HealthKit usage strings (`NSHealthShareUsageDescription`; `NSHealthUpdateUsageDescription` only if
  write is ever added); HealthKit entitlement and background delivery via the HealthKit library's config plugin.
- Android-only plugins (`withWidgets`, `withAppShortcuts`, `withHighRefreshRate`, `react-native-health-connect`,
  Android parts of `expo-build-properties`) must be no-ops on iOS; each is checked and guarded if it is not.
- Local Expo modules (`modules/pulse-*`) have only `android/` folders; their JS entry points must not crash when
  the native module is missing on iOS (return "unavailable").
- `eas.json`: an iOS `development` (dev client, internal distribution) and `preview` (internal, release) profile,
  without the maintainer's Sentry DSN. The owner's iPhone is registered with `eas device:create`.

### 2. A health source abstraction

Today `src/health/sync.ts` calls Health Connect directly (`readAll`, `getChanges`, permissions). Introduce a small
**source interface** with two implementations, picked by `Platform.OS`:

- `healthConnect` — today's code, moved behind the interface, behaviour unchanged.
- `appleHealth` — new, in `src/health/apple/`.

The interface covers what sync, settings and the data check use: availability, permission state / ask, `readAll`
for a type and range, incremental changes (Health Connect change tokens; HealthKit anchored queries), and a
describe-for-data-check call. Exact shape is the builder's call; the guiding rule is that `sync.ts` stays one
algorithm.

### 3. Apple Health → `HealthInput`

The Apple reader converts HealthKit samples into the **same record shapes** `src/health/import.ts` already accepts
(`HealthInput`), so every mapper, the pipeline and the engine stay unchanged and the existing tests keep covering
them. The conversion is pure TypeScript in its own file with Vitest tests (fixtures of HealthKit sample JSON).

| Pulse input (`HealthInput` key) | HealthKit source |
|---|---|
| SleepSession (+ stages) | `HKCategoryTypeIdentifierSleepAnalysis` (inBed, asleepCore→LIGHT, asleepDeep→DEEP, asleepREM→REM, awake→AWAKE, asleepUnspecified→SLEEPING), samples grouped into sessions per source |
| HeartRate | `heartRate` |
| RestingHeartRate | `restingHeartRate` |
| HeartRateVariabilityRmssd | `heartRateVariabilitySDNN` (see HRV below) |
| RespiratoryRate | `respiratoryRate` |
| OxygenSaturation | `oxygenSaturation` |
| SkinTemperature | `appleSleepingWristTemperature` if present (likely absent for Helio) |
| Steps / Distance | `stepCount` / `distanceWalkingRunning` |
| ExerciseSession | `HKWorkout` (activity type → Pulse exercise type table) |
| Total/ActiveCaloriesBurned | `basalEnergyBurned` + `activeEnergyBurned` / `activeEnergyBurned` |
| Vo2Max, Weight, BodyFat | `vo2Max`, `bodyMass`, `bodyFatPercentage` |
| Extras (floors, water, food, glucose, BP, temperature, cycle) | matching HealthKit types where they exist; optional, skipped if not granted |

Sources: HealthKit samples carry a source (bundle id + name). Pulse records the source as the origin so the existing
origin/dedup logic works; Zepp and the iPhone itself may both write steps, and the existing "largest source, never
the sum" rule applies.

### 4. HRV honesty

- The Apple reader tags HRV samples as SDNN-sourced. The engine is **not** silently fed SDNN as if it were RMSSD
  without the data check having been reviewed.
- Phase 1's data check reports, per night: count of HRV samples inside the main sleep, their times, and the values.
- After the owner reviews a few nights, one of these is chosen (a decision recorded in this doc, not made in code
  ahead of time):
  1. Use the values as-is (baselines are personal, so a consistent measure may still rank days correctly).
  2. Use them with a minimum-sample rule; nights below it get Recovery's "not enough data" reason.
  3. Mark Recovery/Stress unavailable for this source.
- **Until that decision (designer's call):** on iOS, Apple HRV is not imported (the data check reads it directly), so it
  does **not** reach the engine. The engine today needs only one reading for Recovery (the nightly mean `Metrics.hrvMs`, built in
  `mapMetricsSteps`) and blends every daytime reading into Stress, so there is no existing minimum to lean on. A
  source-level gate in the Apple import leaves `hrvMs` and the HRV samples passed to the pipeline empty, so Recovery,
  HRV-derived extras (HRV status, illness signals, Recovery drivers) show their existing "no HRV" reasons; Stress
  falls back to heart rate alone (its existing path when a day has no HRV).
  The gate is one flag, removed or changed when option 1, 2 or 3 is chosen. Option 2 would be new pipeline logic
  (a per-night minimum), sized in phase 3.

### 5. Sync timing on iOS

- Sync on app open and on pull-to-refresh, as on Android.
- `expo-background-task` registered on iOS too (best effort). HealthKit background delivery is a later extra.

### 6. Android-only features on iOS

Hidden, not broken: widget settings, the APK updater, Fitbit Air battery, the live workout notification service,
Health Connect settings links, Android permission prompts (`PermissionsAndroid`). Every file found using
`Platform.OS`, `PermissionsAndroid`, `expo-intent-launcher` or `modules/pulse-*` is checked: today that is about 20
files (`src/health/ble.ts`, `src/state/update.ts`, `src/widgets/publish.ts`, `src/live/workoutRecorder.ts`,
`src/screens/settings/*`, `app/_layout.tsx`, …). Copy that says "Health Connect" reads "Apple Health" on iOS
through i18n keys.

### 7. Designer's calls (from the builder review)

- **HRV gate** as in section 4.
- **In-app workout recording is hidden on iOS** in this project: it depends on the Android-only workout service and
  on Health Connect write-back to reach history. Workouts recorded in the Zepp app still arrive through Apple Health.
- **Rebase-friendly fork:** upstream files change as little as possible. New code goes in new files
  (`src/health/apple/*`, a source wrapper); `connect.ts` stays intact; platform guards are small. This keeps
  pulling the maintainer's engine fixes cheap.
- **Sentry off in every profile** of the fork (Android too): the maintainer's DSN is removed from `eas.json`, so no
  build reports to someone else's project.

### 8. Phases

1. **Builds and data check.** iOS config, EAS profiles, source interface with the Apple reader for sleep, HR, RHR,
   HRV, SpO₂, respiratory rate and steps, and a data-check screen. Owner installs it on the iPhone via EAS and
   reports a few nights.
2. **Full import and scores.** Remaining types, sync on iOS, all six scores on screen, Android-only features hidden.
3. **HRV decision.** Apply the option chosen from section 4; Recovery/Stress tuned or marked.
4. **Later, optional.** Live heart rate from the Helio over BLE; workout write-back; widgets; background delivery.

## Testing

- Vitest (Node) for the Apple → `HealthInput` conversion with fixture samples, including multi-source steps, a staged
  night, an unstaged night, and sparse HRV.
- Existing Android tests unchanged and passing; `pnpm typecheck && pnpm lint && pnpm test` before each commit.
- Bundle check for both platforms: `npx expo export --platform ios` and `--platform android`.
- No device automation (project rule): the owner checks on the iPhone.

## Left to the builder

- Which HealthKit library to use. The preference is a maintained one with an Expo config plugin that supports
  SDK 57 / the New Architecture (e.g. `@kingstinct/react-native-healthkit`); verify against current docs, per
  AGENTS.md ("Expo has changed: do not trust your training data").
- The exact source interface shape and file layout under `src/health/apple/`.
- Guards needed for each config plugin and local module on iOS.
- Data-check screen layout (it may reuse the existing data check in `src/health/dataCheck.ts`).

## Owner's setup (decided 2026-12-03)

- **iPhone plus a Windows PC, no Mac.** iOS binaries are built only on EAS (cloud). The day-to-day loop is a
  **development build** (`development` profile, internal distribution) on the iPhone, connected to Metro
  (`npx expo start`) running on the Windows PC on the same Wi-Fi, so JS changes show in seconds; a new cloud build
  is needed only when native config or dependencies change. EAS Update (`expo-updates`) is added for the `preview`
  build so it can take JS fixes away from the PC. Steps that need the owner's sign-in (Apple 2FA, `eas login`,
  `eas init`, `eas device:create` opened on the iPhone, first `eas build` credential setup) are owner checkpoints,
  run on the Windows PC from the fork's checkout.
- **Bundle identifier: `com.ubaid.pulse`.**
- **Apple Developer Program: not yet enrolled.** Without it nothing can be installed on the iPhone (EAS cannot sign
  device builds with a free Apple ID, and free sideloading needs a Mac). Code, tests and bundle checks proceed in the
  meantime; the first install waits for enrollment.

## Rulings made during the build

- **No HealthKit change feed yet.** Anchored queries are deferred: the iOS `getChanges` shim reports one change and one
  deletion every sync, so each sync re-reads from three days before the last one and replaces that window (the path
  Health Connect deletions take). Nights and workouts Apple Health no longer returns, or that the sleep overlap rule now
  drops, leave the store. Cost: no "nothing changed" shortcut, so every sync re-reads a few days of local HealthKit data.
- **Locked phone.** HealthKit can't be read while the phone is locked. `ensureInitialized` on iOS throws `healthLocked`
  before the sync clears or reads anything, and a query that fails while locked throws instead of reading as empty.
- **Types Apple Health can't provide** (skin temperature, floors, hydration, nutrition, glucose, blood pressure, body
  temperature, cycle tracking) are neither granted nor missing on iOS, so no permission callout asks for them.

## Open for the owner

- The Expo account and Apple Developer account (enrollment pending).
- The HRV decision (section 4), after the data check.
