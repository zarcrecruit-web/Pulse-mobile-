# Publish readiness: copyright, licences and names (2026-12-10)

A check of the `ios-helio` branch before publishing Pulse (App Store, Play Store, or a public download). Not legal
advice: where a finding says "check with the author" or "check the trademark register", that is the step to take.

## Verdict

**You may publish Pulse only as a free, noncommercial app, keeping its licence and its owners' copyright notices.**
You may not sell it, put ads or a subscription in it, or present it as code you own. The cleanest path is to ask the
original author for permission before publishing to a store (finding 1).

| # | Finding | Risk | What to do |
|---|---|---|---|
| 1 | The code is **PolyForm Noncommercial 1.0.0**, copyright **Aditya Jindal** (upstream `adityaongit/pulse-mobile`), with scoring code copyright **NoopApp** (`ryanbr/noop`) | **High** if sold; OK if free | Free and noncommercial only. Keep `LICENSE` and both `Required Notice:` lines. Ask the author before a store release. |
| 2 | The app doesn't show the licence or the notices anywhere inside it | **High** for a store release | Add an "Open-source licences" screen (More › About) with the PolyForm URL, both Required Notice lines and the MIT/Apache credits below. |
| 3 | `assets/images/health-connect.png` is **Google's Health Connect logo**, and on iPhone it sits on the **"Connect Apple Health"** button | **High** on iOS | On iOS, use Apple's "Works with Apple Health" artwork per Apple's guidelines, or no logo. Keep Google's only on Android. |
| 4 | `docs/workout-tracker/reference/*.jpg` (16 files) are **screenshots of another company's app**, and `docs/workout-tracker/whoop-ui.md` describes its UI | Medium (public repo, not shipped in the app) | Remove them from your public fork before publishing the repository. |
| 5 | Screens use another product's feature names on purpose (Strain, Recovery, Sleep Performance, Strain Target and others; `AGENTS.md` › Copy) | Medium | Check these names in the USPTO and EUIPO trademark registers. Rename any that are registered marks for fitness software. |
| 6 | The app is named **Pulse**, a very common name. The App Store needs a unique display name | Medium | Pick a distinct store name and check it is free in the stores and the trademark registers. |
| 7 | The muscle-map outlines are **MuscleMap by Melih Colpan (MIT)**. The code credits it, but MIT needs its notice to ship with copies | Low | Include the MIT notice in the licences screen (finding 2). |
| 8 | Android-only native code: Golden Gate, Mbed TLS (Apache-2.0), lwIP (BSD-3), fitbit-air (MIT), documented in `modules/pulse-air/NOTICE.md` with licence files | Low | Keep the NOTICE and licence files. List them in the licences screen for the Android build. |
| 9 | Fonts: Inter and Space Grotesk, **SIL OFL 1.1** | OK | Free to ship. Credit them in the licences screen. |
| 10 | Dependencies (`pnpm licenses list --prod`): 556 MIT and the rest ISC, Apache-2.0, BSD, BlueOak, 0BSD, CC0 or Unlicense. **No GPL or AGPL.** Build-only tools: lightningcss (MPL-2.0), sentry-cli (FSL) | OK | Nothing forces your code open. MPL and FSL tools aren't shipped. `node-forge` is dual-licensed: use it under BSD-3. |
| 11 | Other brands in the on-screen copy (Garmin, Firstbeat, Fitbit, Zepp, Apple Health) are cited to describe their published methods or as data sources. The README carries a non-affiliation line | Low | Fine as descriptive use. Keep the "not affiliated with" line in the store description too. |
| 12 | The reference app studied for ideas (the extracted `.ipa` on this PC) | OK | Nothing from it is in the repo. The rest-timer chime (`assets/sounds/rest-done.wav`) was generated from scratch. |
| 13 | Secrets | OK | None committed. The Sentry DSN and auth token come from build settings only. |
| 14 | Stray files in the repo root: `User`, `on`, `toast.error(e` (untracked), `gradle.log` (tracked) | Low | Delete them. |

## Before a store release (not copyright, but required)

- **App Store**: a paid Apple Developer account (free Apple IDs can't publish), a **privacy policy URL** (required for
  HealthKit apps), the HealthKit purpose strings (present in `app.json`), and a medical disclaimer ("For personal use.
  Not a medical device." is in More › About).
- **Play Store**: a Google Play developer account, the Health Connect permissions declaration form, and a privacy policy.
- **Error reports**: the store privacy forms must say the app sends coded crash reports when `EXPO_PUBLIC_SENTRY_DSN` is
  set (docs/telemetry.md). Today's iPhone build sends none.

## Fixed (same day)

- **2, 7, 8, 9**: More › About › **Open-source licences** (`src/screens/more/Licenses.tsx`, data in `src/lib/notices.ts`)
  shows the PolyForm terms URL, both Required Notice lines and every MIT, Apache-2.0, BSD and OFL notice the build ships
  (the Android-only native code on Android only).
- **3**: on iOS, `src/ui/HealthConnectMark.ios.tsx` draws a neutral heart instead of Google's Health Connect icon.
- **4**: the 16 screenshots in `docs/workout-tracker/reference/` are deleted and the docs no longer point at them. They
  stay in the git history; removing them from history would need a force-push, which this repository's rules forbid.
- **5 (partly)**: trademark research found **Pace of Aging** filed by WHOOP (USPTO serial 99240305, classes 9/41/42/44,
  allowed, not yet registered). The screens now say **Aging Rate**. No registration was found for Strain, Recovery,
  Sleep Performance, Strain Target, Stress Monitor, Healthspan, Sleep Debt, Sleep Need, Training Load, Energy Bank or
  Pulse Age, but the official USPTO and EUIPO search tools could not be checked automatically: search those names there
  by hand before a store release. Garmin claims **Body Battery** (not used by Pulse).
- **14**: the stray root files are deleted.

## Decision (same day)

The owner chose not to publish this fork at all. The store app will be a new app written from zero, with none of
this repository's code, text or design: see [the plan](../publish/own-app-plan.md), the
[name and trademark check](../publish/names-and-trademarks.md) and the [privacy policy draft](../publish/privacy-policy.md).
This repository stays for personal use on the owner's phone.
