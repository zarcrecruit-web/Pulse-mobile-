# Handoff: Pulse on iPhone, the missing features

Paste the prompt below into a new Claude Code session on the Windows PC, started in `F:\Projects\PULSE - MOBILE`.

```text
You are continuing work on Pulse, my personal health app, on this Windows PC (no Mac, no paid Apple Developer
account). I am new to coding: explain everything in plain words and give exact buttons and commands.

## The project
- Repository: https://github.com/zarcrecruit-web/Pulse-mobile- , branch `ios-helio` (all earlier work is pushed there).
- If this folder is empty, clone it here:  git clone -b ios-helio https://github.com/zarcrecruit-web/Pulse-mobile- .
  Then run `pnpm install`.
- Read AGENTS.md first and follow its rules (i18n for all text in 8 languages, honest states, only src/data touches
  SQLite, never edit the generated android/ or ios/ folders, add native packages with `npx expo install`, conventional
  commits signed off with `git commit -s`, run `pnpm typecheck && pnpm lint && pnpm test` before every commit).
- Stack: Expo SDK 57, React Native 0.86, Expo Router, NativeWind, expo-sqlite, Apple Health through
  @kingstinct/react-native-healthkit (src/health/connect.ios.ts). Look: "Graphite" (docs/design/spec.md v3).
- It is for my personal use only: no subscription, no Pro plan, no paywall, no selling.
- My Amazfit Helio Strap writes to Apple Health; I log gym sets in Gym Coach, which Pulse already reads (src/gym).

## How the iPhone app is built and installed (no Mac)
- GitHub Actions builds an unsigned iPhone app: .github/workflows/ios-unsigned.yml. It runs when a commit is pushed
  to the `ios-build` branch (git push origin HEAD:ios-build) or from the Actions tab (Run workflow).
- The result is the artifact "Pulse-unsigned-ipa". I install it with xtool in WSL using my free Apple ID:
  docs/runbooks/ios-sideload.md. A free Apple ID install lasts 7 days.
- STATUS: the first build failed at "Archive (unsigned, Release)": Xcode 26.6 could not compile the Pod target
  ExpoTaskManager (expo-task-manager 57.0.21, files TaskManagerAppDelegateSubscriber.swift / TaskManagerModule.swift).
  I changed the workflow to print the compiler errors and upload "xcodebuild-log". A second run (commit ff6ad64)
  was started. FIRST JOB: open the newest "iOS unsigned build" run in the Actions tab, read the compiler errors
  (or download xcodebuild-log), fix the cause, push to ios-build again, and repeat until the .ipa is produced.
  Ideas if it is a toolchain mismatch: pin an Xcode version Expo SDK 57 supports (sudo xcode-select in the
  workflow, see `ls /Applications` on the macos-26 runner) or update expo packages with `npx expo install --fix`.
  expo-task-manager is used by src/background/task.ts.
- Then walk me through installing it on my iPhone and checking that Pulse opens and reads Apple Health.

## What Pulse already has on iPhone (do not rebuild)
- Today screen with steps, heart rate and sleep from Apple Health; recovery, strain, sleep, Pulse Age, stress,
  Energy Bank.
- Progress charts by day and week.
- AI coach chat (src/coach): Claude / OpenAI / Gemini with my own key, kept in expo-secure-store.

## What to add, ONE AT A TIME
For each step: tell me what you will build and why in plain words, write the code, give me the exact buttons and
commands to build, install and test it on my iPhone, then STOP and wait for me to confirm before the next step.

1. Workouts on iPhone: start, record and save a workout to Apple Health, plus a rest timer that plays a sound when
   it ends. Today the recorder is Android-only: src/lib/platformFeatures.ts switches workoutRecording off on iOS,
   and the screens are in src/screens/workout (StartActivityScreen, LiveActivityScreen). On iOS, save with
   HealthKit's workout API (connect.ios.ts mirrors connect.ts; keep src/health/connectContract.ts in step).
   For the sound use an Expo audio module installed with `npx expo install`.
2. Bluetooth heart-rate strap on iPhone: src/health/ble.ts (react-native-ble-plx) is Android-only today (the
   Platform.OS !== "android" guards). Add iOS support (Bluetooth usage text in app.json, no Android permission
   calls on iOS) and turn liveHeartRate on for iOS.
3. iPhone home-screen widget with today's numbers. The current widget (modules/pulse-widgets) is Android-only. An
   iPhone widget needs a WidgetKit extension added through a config plugin; warn me if a free Apple ID cannot sign
   it before spending time on it.

## Rules
- All code, text and artwork original. The reference folder C:\Users\zarcr\Projects\MyHealthApp\Reference is for
  ideas only; never copy another app's name, logo, screens or layout.
- Never log health data or keys. Telemetry carries codes only (docs/telemetry.md).
- Commit to ios-helio and push; push to ios-build only to start an iPhone build.
```
