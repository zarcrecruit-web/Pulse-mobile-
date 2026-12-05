# Strength from Gym Coach, and the rest of Apple Health: architecture

Date: 2026-12-05. Status: approved by the owner (approach A). Repositories: `zarcrecruit-web/Pulse-mobile-` (branch
`strength`, from `ios-helio`) and `zarcrecruit-web/gym-coach` (branch `pulse-link`).

## 1. Intent

The owner wants one iPhone app in the style of the all-in-one health apps: every score from the Amazfit Helio through
Apple Health, and their gym training inside it. They log every set in **Gym Coach** (gym.zarc.qa, their own web app)
and want Pulse to read it from there, not log it twice. What they want out of it, in their words: **muscle load** and
**whether I'm recovered enough to train**.

Apple Health holds a workout's type, time and heart rate but never sets, reps or weights, and Gym Coach is a web app
(iPhone web apps cannot write to Apple Health). So sets come from Gym Coach over a private link, and everything Apple
Health does hold comes from Apple Health.

## 2. Goals, non-goals, anti-goals

**Goals (phase 1, this document's build)**
1. Pulse reads every Gym Coach training day (exercises, each set's kg × reps, which muscles each exercise works).
2. Each Gym Coach day shows among the day's activities, with every exercise and set, and new bests marked.
3. **Muscle Load**: a front and back body map, each muscle fresh, recovering or loaded, plus weekly sets per muscle.
4. **Ready to train**: a Home card under Recovery that says whether today suits training and which muscles to train.
5. **Progress**: estimated 1RM over time per exercise, and weekly volume.
6. A gym day joins the Helio's strength workout from Apple Health on the same day, so it shows sets and gets Strain.
7. Apple Health types Pulse skips today are read: water, food (energy and macros), blood pressure, glucose, body
   temperature, flights climbed, cycle tracking.

**Phase 2 (designed separately, with mockups):** a fresh, original visual design for the whole app: big score rings,
clean light and dark cards, a calmer Home (Recovery, Strain, Sleep first, then Ready to train, then the day).

**Non-goals:** logging sets in Pulse; Strain from Gym Coach data alone (it has no workout times); cardio from Gym Coach
(the Helio's workouts cover it); writing anything back to Gym Coach or Apple Health.

**Anti-goals (a failure even if it works):**
- A made-up number. No Gym Coach data, or an exercise with unknown muscles, never invents load.
- A verdict that ignores Recovery: a red Recovery day never says "go hard" because the legs are fresh.
- The Gym Coach key leaving the phone's keychain, appearing in a log, a telemetry event or a URL.
- Gym Coach's other users' data reachable through the link.

## 3. Constraints

- Pulse rules (`AGENTS.md`): honest states with reason codes, causality (a day's values use only that day and earlier),
  no I/O in `src/core`, only `src/data` touches SQLite, secrets only in `expo-secure-store`, telemetry carries codes,
  copy through i18n.
- **Rule change:** `AGENTS.md` says "no network source". This adds one, the owner's own Gym Coach, read-only, over
  HTTPS, with a key the owner creates. `AGENTS.md` is updated to say so. Nothing is sent but the key and a date range.
- Gym Coach rules (its README): `site/` mirrors the server; a new PHP file needs its `.htaccess` `<Files>` allow entry;
  `index.html`'s inline script needs its CSP hash updated in the meta tag and `.htaccess` (`tests/run.sh` checks it);
  only the owner deploys (`git push origin main:live`) after a green check.
- iPhone build has no Mac: everything ships through the EAS build already set up (`docs/runbooks/ios-eas.md`).

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Gym Coach exposes sets through a private read-only link; Pulse imports them and does all scoring next to Recovery | Pulse's first network source |
| B | Build it all inside Gym Coach | Uses Gym Coach's simpler sleep/HRV figures instead of Pulse's Recovery; Pulse shows nothing |
| C | Gym Coach computes load, Pulse adds Recovery | The logic is split over two apps |

The owner picked A: "recovered enough to train" is only as good as the Recovery behind it, and Pulse's is the stronger
one. Gym Coach stays where sets are logged.

## 5. Architecture

```mermaid
flowchart LR
  Helio --> Zepp --> AH[(Apple Health)]
  AH -->|HealthKit, connect.ios.ts| Import[Pulse sync]
  GC[(Gym Coach)] -->|pulse.php, Bearer key| GImport[Gym Coach import]
  Import --> Store[(Pulse SQLite)]
  GImport --> Store
  Store --> Pipeline[pipeline: Recovery, Strain...]
  Store --> Load[core/strength: muscle load, readiness, progress]
  Pipeline --> Load
  Load --> Views[queries: strength views] --> Screens[Home card, Muscle Load, Gym day, Progress]
```

### 5.1 Gym Coach side: `site/pulse.php` (new)

- **Key.** Table `pulse_keys (user_id PRIMARY KEY, hash UNIQUE, created, last_used)`, made like `food_keys`: Settings ›
  "Pulse app" makes a new key (the old one stops at once), shows it once to copy, and can turn it off. Only the sha256
  hash is stored. Rate-limited like `link_on` (10 an hour).
- **Request.** `GET /pulse.php?from=YYYY-MM-DD&to=YYYY-MM-DD` with `Authorization: Bearer <key>` (never in the URL, so
  it stays out of server logs). Range at most 400 days; default the last 30. Failed keys go through the existing
  `attempts` limiter. `.htaccess` gets a `<Files "pulse.php">` allow entry.
- **Response** (version 1):
  ```json
  { "ok": true, "v": 1, "from": "2026-11-01", "to": "2026-12-05", "tz": "Asia/Qatar",
    "muscles": ["chest","deltoids","biceps","triceps","forearm","abs","obliques","quadriceps","adductors",
                "hamstring","gluteal","calves","trapezius","upper-back","lower-back"],
    "days": [ { "date": "2026-11-29", "plan": "training", "make_up_of": "Saturday",
      "exercises": [ { "key": "chestpress", "name": "Machine chest press",
        "primary": ["chest"], "secondary": ["deltoids","triceps"],
        "sets": [[35,12],[42,12],[49,12]] } ] } ],
    "updated": "2026-12-05T10:12:00Z" }
  ```
  A bodyweight set is `[0, reps]`. A day appears only with at least one set.
- **Muscles.** One table, `site/muscles.json`, becomes the source: the 15 Gym Coach muscle ids, the built-in exercises'
  `primary|secondary` (today's `MUS` in `index.html`, moved verbatim), and a mapping from the library's `mu`/`sec` names
  (`exercises.json`) onto the 15 ids for `g####` exercises. `pulse.php` uses it; `index.html` keeps its own `MUS` in
  this phase (moving it would touch the inline script and its CSP hash for no gain). An exercise found in neither gets
  `primary: []`: its sets show, but load no muscle.
- **Tests.** `tests/run.sh` gains a PHP check of `pulse.php` (no key → 401, wrong key → 401, right key → the owner's
  days only, ranges clamped) on the local server the smoke test already starts.

### 5.2 Pulse side

**Storage (`src/data`).** Two new tables in the main database, behind new `Store` methods (and `MemoryStore`):
- `gym_days (day PRIMARY KEY, plan, make_up_of, fetched_ts)`
- `gym_sets (day, ord, exercise_key, exercise_name, primary_muscles, secondary_muscles, kg, reps)` — muscles as
  comma lists; `PRIMARY KEY (day, ord)`.
- `replaceGymDays(from, to, days)` replaces the range in one transaction (a day deleted in Gym Coach goes);
  `gymSets(from, to)`; `gymDays(from, to)`. No `SCORING_VERSION` bump: nothing the pipeline stores changes.

**Import (`src/gym/`, new).**
- `key.ts`: the key in `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`, as the coach key); base URL fixed to
  `https://gym.zarc.qa`.
- `fetchGym.ts`: the request above, 15 s timeout, parses and validates version 1; throws coded errors
  (`unauthorized`, `rate_limited`, `http_<status>`, `bad_payload`, `offline`). The parser keeps a day only with at
  least one valid set, merges days that repeat a date, drops a muscle outside the 15 and a set with a negative or
  non-number weight or reps, and numbers sets across the day.
- `syncGym.ts`: after the health sync in `runSync`, when a key is set: first run reads 400 days, later runs from 14 days
  before the last Gym Coach sync to today; replaces that range. A failure is a warning (`gym:<code>`), never fails the
  health sync, and keeps stored days. State in AsyncStorage (`pulse.gym.lastSync`, `pulse.gym.lastError`). The import
  is skipped when the source is the sample data and on a rescore-only run (no source is read, the rows are stored).
  Anything that clears the store (sample data on or off, connecting Health) also forgets the sync point
  (`forgetGymSync`), so the next import re-reads 400 days; Reset also removes the key.
- Telemetry: `gym.sync.failed {reason}` and `gym.sync.ok {days}` (counts only), added to `docs/telemetry.md`.

**Scoring (`src/core/strength/`, pure).** All my calls (§7), with golden-value tests.
- `load.ts` — muscle load. A set's **effective sets** = 1 for each primary muscle, 0.5 for each secondary, × an
  intensity factor: for a weighted set, its Epley e1RM ÷ the exercise's best e1RM in the 90 days *before* that day
  (first time: 1), clamped to [0.6, 1]; a bodyweight set 0.8. Load decays exponentially with a half-life by muscle
  size: 36 h (biceps, triceps, forearm, calves, abs, obliques, deltoids), 48 h (chest, trapezius, upper-back), 60 h
  (quadriceps, hamstring, gluteal, lower-back, adductors). A gym day counts at 18:00 local that day.
- `freshness.ts` — a muscle's load at a moment ÷ its **typical session** (median effective sets of its last 8 sessions
  in 8 weeks; with fewer than 3 sessions, 6 effective sets). **Fresh** < 0.25, **recovering** 0.25–0.6, **loaded** > 0.6.
- `readiness.ts` — Ready to train, at 06:00 local today (so a morning card reflects last night):
  - No Recovery today → reason `no_recovery`; the card still lists fresh muscles but gives no verdict.
  - Recovery band high (≥ 67) → **Ready** — train the freshest muscle group.
  - Medium (34–66) → **Train light** — fresh muscles only, fewer hard sets.
  - Low (< 34) → **Rest or easy movement** — no muscle suggestion.
  - Suggestion: the group (push = chest, deltoids, triceps; pull = upper-back, trapezius, biceps, forearm; legs =
    quadriceps, hamstring, gluteal, calves, adductors; core = abs, obliques, lower-back) whose primary muscles are all
    fresh and has gone longest untrained. None fresh → "Let your muscles recover".
- `progress.ts` — per exercise, best e1RM per day and new bests (a day's best above every earlier day's); weekly volume
  (Σ kg × reps) and weekly effective sets per muscle, against a 10–20 sets-a-week range.
- Causality holds: every value at a moment uses only gym days up to that moment and Recovery of that day.

**Joining a Helio workout (`src/queries`).** For a gym day, the imported `Exercise` rows that day whose type matches
`STRENGTH_TYPES` (`core/engine/strain.ts`); the longest one is "the gym workout". The day's activity row then shows the
Gym Coach title ("Push · 8 exercises · 5.6 t"), the workout's time, Strain and heart rate, and opens the Gym day page
with both. No match → the gym day stands alone in the list, labelled "Gym", without time or Strain (its start and end are the
day's midnight and the row hides them).

**Screens.**
- **Home**: a new module `training` ("Ready to train") in `HOME_MODULES`, after `myDay`'s Recovery, hidden until a key
  is set. Edit Home can move or hide it.
- **Muscle Load** `/strength`: body map (front/back) from `musclemap.json` (MuscleMap by Melih Colpan, MIT; credited on
  the page) drawn with `react-native-svg` paths shaded by freshness; legend; per-muscle list with last trained and
  weekly sets; a 4-week weekly-sets chart.
- **Gym day** `/strength/day/[day]`: exercises with sets, volume, top set, e1RM, new-best marks; the joined workout's
  time, Strain and heart-rate chart when there is one.
- **Progress** `/strength/progress` and `/strength/exercise/[key]`: weekly volume chart; e1RM line per exercise.
- **Settings › Data source**: "Gym Coach" row: paste key, test, last sync, remove key.
- Copy through i18n (`strength` namespace, English only for now: other languages fall back to English).
- Freshness colours use the existing tokens: optimal (fresh), warning (recovering), recovery-red (loaded).
- Sample data shows no gym data.

### 5.3 More Apple Health types (`src/health/apple/convert.ts`)

Add `APPLE_TYPES` entries and conversions into Health Connect's shapes, so `import.ts` maps them unchanged:

| ReadType | HealthKit | Notes |
|---|---|---|
| Hydration | DietaryWater (mL) | `volume.inLiters` |
| Nutrition | DietaryEnergyConsumed, DietaryProtein, DietaryCarbohydrates, DietaryFatTotal | grouped per sample time and source into one record |
| BloodPressure | BloodPressureSystolic + Diastolic (mmHg) | paired by identical start time and source |
| BloodGlucose | BloodGlucose (mmol/L) | unit string from the library's `Units.ts`; the record also carries mg/dL, which `import.ts` reads |
| BodyTemperature | BodyTemperature (°C) | |
| FloorsClimbed | FlightsClimbed (count) | |
| MenstruationFlow, MenstruationPeriod, IntermenstrualBleeding, OvulationTest | MenstrualFlow, IntermenstrualBleeding, OvulationTestResult (categories) | enum maps; periods from consecutive flow days |

ElevationGained has no HealthKit sample and stays unmapped. SkinTemperature stays unmapped too: Health Connect's record
is a change against a baseline, Apple's sleeping wrist temperature is an absolute reading, and Zepp writes neither. Permission state then lists these as granted after asking.

## 6. Owner decisions (as decided)

- Approach A; Gym Coach is the source of sets; Apple Health for everything it holds.
- Shown: muscle load, ready to train, workouts with sets, progress; gym days joined to Helio workouts.
- Phase 2 look comes after phase 1, with mockups first.

## 7. Builder's calls (made here, open to correction)

- Effective-set weights (1 / 0.5), intensity factor and its clamp, half-lives, thresholds, typical-session rule and
  the 18:00 / 06:00 anchors (§5.2). Tunable constants in one file, `src/core/strength/constants.ts`.
- Response shape, ranges (400 / 14 days), table layout, routes, module name.
- The muscle groups for suggestions; the 10–20 weekly sets range.
- Unknown exercises load no muscle rather than guessing from the name.
- Gym Coach's `index.html` keeps its own `MUS` in this phase.

## 8. Risks

- **Gym Coach's state shape changes** (it is a single JSON state per user). `pulse.php` reads through the same helpers
  `mcp.php` uses (`setsOf`, `exNames`, `obj`), so one change point.
- **Repository hygiene (Gym Coach):** `gym-data/` (live database, backups, login sessions) is committed. Out of scope
  here; flagged to the owner separately.
- **Time zone:** Gym Coach dates are Asia/Qatar civil days; Pulse uses the profile time zone. The response carries `tz`;
  Pulse files a gym day under its date as given.

## 9. Changes during the build

- The sample data skips the gym import (`runSync`), and the strength views are empty while the source is the sample.
- A rescore-only run skips the gym import.
- Clearing the store (sample data on or off, connecting Health) also forgets the gym sync point (`forgetGymSync`); Reset
  also removes the key.
- The key file is `src/gym/key.ts`, not `gymKey.ts`. Error codes have no `gym.` prefix; `rate_limited` was added.
- The payload parser merges days with the same date, keeps a day only with at least one valid set, and drops invalid
  sets and unknown muscles.
- Freshness colours use the existing tokens optimal, warning and recovery-red (no positive or negative tokens exist).
- A gym-only activity row has no time.
- The `strength` i18n namespace is English only for now.
- The glucose unit string is the library's own, `mmol<180.15588000005408>/l`, not the one first written; it is not yet
  checked on a device. `IMPORT_VERSION` is 13 (12 for the new types, 13 for summed nutrition), so Apple Health re-imports
  once.
- Suggestion ties go in the order push, pull, legs, core, and no suggestion is made when the verdict is rest or none.
- Weekly totals ignore days after today.
- Gym Coach sends `make_up_of` as prose ("Friday's workout (missed on 2026-11-27)"), not a weekday. Pulse keeps it only as
  the ISO date found in it (`makeUpDate` in `src/gym/payload.ts`), else null; the gym day page formats that date through
  `strength:day.makeUp` and never passes anything else to a date formatter. Rows stored earlier are read the same way.
- Remove waits for a sync in flight (`whenIdle` in `src/state/app.ts`) and is disabled while one runs. It deletes the gym
  rows first, then the sync marks, and the key last, so a failed step leaves the key and Remove reachable. `syncGym`
  re-reads the key after the fetch and writes nothing if it is gone.
- The key field is `textContentType="none"`, so iOS Password AutoFill never offers to save it to iCloud Keychain.
- iOS records which HealthKit identifiers it asked for (`pulse.apple.requested`). A type whose identifiers were never
  asked for is `missing`, so an install that asked before the new types existed is asked again through the existing
  permissions callout. An older install with only `pulse.apple.asked` counts the pre-strength set as asked.
- Apple Health nutrition samples of one nutrient at the same time and source are summed (a meal's items), not the first
  kept; `IMPORT_VERSION` 13.
- Sets with fewer than one rep are dropped by the parser (a failed attempt or a malformed `[0, 0]` is not training).
- Gym days are merged only into the Activities page in Phase 1. Home's My Day and Strain's activity list show them later.
