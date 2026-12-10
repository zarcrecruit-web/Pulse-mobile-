# Our own app: plan for a new app with none of the fork's code

Decided on 2026-12-10: the app that goes to the App Store is a **new app**, written from zero. It uses none of
Aditya Jindal's code, text, design or docs, and none of the code added in this fork, because that code is built on
top of his. This repository stays as it is, for personal use on the owner's own phone only (its licence, PolyForm
Noncommercial, allows that; it does not allow publishing it as our own).

## What "our own" means

Copyright protects what someone wrote or drew: code, sentences, pictures, screen layouts, file structure. It does not
protect ideas, facts or maths. So the new app may do the same kinds of things (read Apple Health, score recovery and
sleep, keep a journal), but everything in it has to be made new.

```mermaid
flowchart LR
  Old["This repo<br>(fork, PolyForm NC)"] -. "never copied, never opened<br>while writing" .-> New
  Science["Published science<br>(papers, Apple and Bluetooth docs)"] --> New["New app<br>(new repo, our licence)"]
  Libs["Open-source libraries<br>(MIT, Apache, BSD, OFL)"] --> New
  List["Feature list below<br>(ideas in our own words)"] --> New
```

**Allowed in the new app**

- Open-source libraries that were never Aditya's, under their own licences: Expo, React Native, expo-sqlite,
  `@kingstinct/react-native-healthkit` (MIT), `react-native-ble-plx` (Apache 2.0), lucide icons (ISC), open fonts
  (OFL). Each one is listed on the app's licences screen.
- Formulas from published research, cited in the code by paper.
- Apple's and the Bluetooth SIG's public documentation (HealthKit types, the Heart Rate Service).
- The feature ideas listed below, which are general ideas written in our own words.

**Not allowed**

- Any file, function, test, comment, translation string, icon or design token from this repository, halo, noop or
  any other fork, even if renamed or rewritten line by line ("translating" a file still copies it).
- This repo's docs: the design spec (Graphite), the engine plan and the reference study. The reference study
  describes another company's app, so its formulas are not used either.
- Another app's names, logo, colours, screen layouts or wording. Feature names come from
  [names-and-trademarks.md](names-and-trademarks.md).

**How to keep it clean.** The new app is written in a new folder and a new git repository, by a coding session that
has not read this repository, working only from this plan and public sources. Nobody pastes code from the old
project into it. Its git history starts at an empty folder, which is the record that it was made new.

## The new app, version 1 (iPhone first)

The App Store is the goal, so version 1 is iPhone only. Android can follow later with the same engine.

| Feature | What it does | Based on |
|---|---|---|
| Apple Health import | Reads sleep, heart rate, HRV, resting heart rate, respiratory rate, blood oxygen, wrist temperature, steps, active energy, workouts and weight into a local SQLite database | Apple HealthKit docs |
| Recovery (1 to 100) | Today's HRV and resting heart rate against your own rolling baseline | Published HRV-guided training research (for example ln rMSSD against a 7-day and 60-day baseline) |
| Load (our word for daily effort) | How hard the day was, from heart rate during workouts and the day | Training impulse (TRIMP, Banister) and heart-rate zones |
| Sleep Score (0 to 100) | Hours slept against the sleep you need, regularity and time awake | Sleep research on duration and regularity |
| Stress (0 to 100) | Heart rate above your resting level while you are not moving | Published heart-rate stress methods |
| Temperature watch | A note when your wrist temperature has been above your normal for a few nights. It never says you are ill | Apple's wrist-temperature data |
| Live heart rate | Live beats per minute from a Bluetooth chest or arm strap | Bluetooth Heart Rate Service (public spec) |
| Trends | Each score over 7, 30 and 90 days | |
| Journal | Tick what you did today (caffeine, alcohol, late meal...) and see how it lines up with recovery | |
| Settings | Profile, units, export your data, delete everything, licences, privacy policy | |

Rules carried over because they are good practice, not because they are the old code's: scores are worked out only
on the phone; a missing number shows why it is missing instead of a guess; a day's score never changes because of a
later day.

**Not in version 1:** AI coach, gym service import, food photos, widgets, Android. Each can come later; the AI coach
needs Apple's consent rules for sending personal data to AI companies (guideline 5.1.2) handled first.

## Building it

| Phase | Work | Done when |
|---|---|---|
| 0 | Pick the name. Create the new folder and GitHub repository. Expo SDK 57 app from Expo's own template. Licence chosen (MIT, or all rights reserved) | The empty app opens on the iPhone |
| 1 | iPhone build pipeline: GitHub Actions builds an unsigned .ipa, installed with xtool like today | A pushed commit reaches the phone |
| 2 | Apple Health permissions and import into SQLite, with tests | The data screen shows real counts from the phone |
| 3 | Engine: Recovery, Load, Sleep Score, Stress, baselines, with tests against hand-worked examples | Scores match the worked examples |
| 4 | Screens: Today, the score details, Trends, Journal, Settings, in a new look of our own | Every screen works on the phone with real data |
| 5 | Live heart rate over Bluetooth, temperature watch | Strap shows live BPM |
| 6 | Store readiness (below) | Greenlight scan clean, TestFlight build accepted |

## Getting through App Review

1. **Apple Developer Program** (99 USD a year), so the app can be signed for the store and for TestFlight. The free
   Apple ID used with xtool cannot publish.
2. **Name** reserved in App Store Connect, icon of our own.
3. **Privacy policy** at a public address: [privacy-policy.md](privacy-policy.md), filled in.
4. **App Privacy answers** in App Store Connect: health data is not collected (it never leaves the phone). If error
   reports ship, declare Diagnostics (crash and performance data), not linked to the user and not used for tracking.
5. **HealthKit rules (guideline 5.1.3):** say in the app and the store listing why each Health type is read; never use
   Health data for ads; no health data in our own iCloud storage; mark the database as excluded from iCloud backup
   if Apple asks.
6. **No medical claims (guideline 1.4.1):** the temperature watch and every score say "estimate, not medical
   advice"; nothing diagnoses an illness.
7. **No sideloading features:** the store build has no "update from GitHub" card and no xtool or SideStore text.
8. **Pre-submission scan:** run [Greenlight](https://github.com/RevylAI/greenlight) (MIT, offline by default) on the
   project and the .ipa: `greenlight preflight . --ipa build.ipa`. It checks app.json, Info.plist purpose strings,
   the privacy manifest, private APIs and hard-coded secrets against the Review Guidelines. Fix every CRITICAL and
   HIGH finding.
9. **TestFlight** first, then submit with review notes that explain where the Health data is used, and a short
   video if the reviewer has no wearable data.
