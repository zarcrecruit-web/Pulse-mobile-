# Pulse on your iPhone, built from a Windows PC

Pulse's iOS build reads your Amazfit Helio Strap's data from Apple Health (the Zepp app writes it there). iPhone apps
can only be built on a Mac, so the build runs on Expo's servers (EAS Build) and you install it on the iPhone from a
link. The PC runs the commands and, while you develop, serves the app's JavaScript to the phone.

```mermaid
flowchart LR
  PC[Windows PC: eas build] -->|cloud build| EAS[Expo EAS]
  EAS -->|install link| iPhone
  PC -->|npx expo start, same Wi-Fi| iPhone
  Helio[Helio Strap] --> Zepp[Zepp app] --> AH[(Apple Health)] --> iPhone
```

## What you need first

- An **Apple Developer Program** membership (paid, yearly), approved. Without it nothing installs on the iPhone.
- An **Expo account** (free) at expo.dev.
- On the PC: **Node.js LTS** (nodejs.org), **Git** (git-scm.com), and pnpm: open PowerShell and run
  `corepack enable` (or `npm install -g pnpm@11.17.0`).
- The iPhone and the PC on the same Wi-Fi.

## 1. Get the code

```bash
git clone https://github.com/zarcrecruit-web/Pulse-mobile-.git pulse-mobile
```

```bash
cd pulse-mobile
git checkout ios-helio
pnpm install
```

## 2. Link the project to your Expo account (once)

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

`init` writes your `owner` and `extra.eas.projectId` into `app.json`.

```bash
npx eas-cli@latest update:configure
```

This writes `updates.url` into `app.json`. Commit and push both changes:

```bash
git commit -am "chore: link the project to my Expo account" && git push
```

## 3. Register your iPhone (once)

```bash
npx eas-cli@latest device:create
```

Open the link it prints **on the iPhone**, in Safari, and install the profile (Settings shows "Profile Downloaded").
Then turn on **Settings › Privacy & Security › Developer Mode** and restart the phone when asked.

## 4. Build the development app (about 15–25 minutes)

```bash
npx eas-cli@latest build --profile development --platform ios
```

When it asks, sign in with your Apple Developer account and let EAS create the certificate and provisioning profile.
When the build finishes, open its link on the iPhone and install Pulse. You need a new build only when native
settings or packages change (`app.json`, `package.json`); JavaScript changes don't need one.

## 5. Run it

```bash
npx expo start
```

Open Pulse on the iPhone; it finds the PC on the Wi-Fi. If it doesn't (some routers block it), use:

```bash
npx expo start --tunnel
```

## 6. Connect the Helio

1. In **Zepp**: Profile › Add accounts › **Apple Health**, and allow every type (Heart rate, HRV, Sleep, Steps,
   Resting heart rate, Blood oxygen, Respiratory rate, Workouts, Active energy).
2. In **Pulse**: on the first screen, connect, and allow every Apple Health type.
3. Open Zepp each morning so it pulls the night from the strap and writes it to Apple Health; then open Pulse.

On iPhone, Recovery shows "no HRV" and Stress uses heart rate only for now, by design: Apple Health's HRV from the
Helio is checked first.

## 7. Send the check after three nights

In Pulse: **More › Data source › Data check**, then share the report (Notes, Mail or a message). Its first part,
"Apple Health HRV (SDNN) per night", shows how many HRV readings Zepp wrote in each night's sleep. That decides how
Recovery and Stress will use them.

## 8. A version that runs without the PC

```bash
npx eas-cli@latest build --profile preview --platform ios
```

Install it from the link. Later JavaScript fixes reach it without a new build:

```bash
npx eas-cli@latest update --channel preview --message "what changed"
```

## 9. Connect Gym Coach (strength)

Pulse reads your gym days (every set, which muscles each exercise works) from your own Gym Coach at gym.zarc.qa. It is
Pulse's only network source: read-only, over HTTPS, and it sends nothing but the key and a date range.

```mermaid
flowchart LR
  Owner[Gym Coach owner] -->|deploys pulse-link| GC[(gym.zarc.qa)]
  Owner -->|Settings > Pulse app: make key| Key[key]
  Key -->|paste, Test, sync| Pulse
  Pulse -->|Bearer key, date range| GC
```

1. **Deploy the `pulse-link` branch of Gym Coach.** Gym Coach deploys by pushing `main` to its `live` branch. The owner
   does that, after `bash tests/run.sh` is green. Until it is deployed, Gym Coach has no Pulse link: the request gets a
   404 and Test shows "Gym Coach had a problem. Pulse tries again at the next sync." (`http_404`, see the table below).
2. **Make a key.** In Gym Coach open Settings › Pulse app and make a key. It is shown once: copy it. Making a new key
   stops the old one at once.
3. **Paste it in Pulse.** Open More › Data source. The Gym Coach card is under the main data source card.
   Paste the key, tap Save, then Test (one request for today). Pulse then
   imports with every sync: the first time the last 400 days, later syncs from 14 days before the last good one.

The key is kept in the phone's secure storage (this phone only, when unlocked). It is never shown again, logged or put in
a URL.

**What the errors mean** (the card shows the last one as a red caption below its body text, hidden while a sync runs;
Test shows it as a message):

| Message | Meaning and what to do |
|---|---|
| Gym Coach didn't accept the key. Make a new one in Gym Coach. | `unauthorized`: the key was replaced, turned off or mistyped. Make a new key and paste it. |
| Gym Coach is busy. Pulse tries again at the next sync. | `rate_limited`: too many requests or wrong keys in an hour. Wait. |
| Couldn't reach Gym Coach. Check your connection. | `offline`: no connection, or no answer within 15 seconds. |
| Gym Coach sent something Pulse couldn't read. | `bad_payload`: the answer is not version 1. Check that `pulse-link` is deployed. |
| Gym Coach had a problem. Pulse tries again at the next sync. | `http_<status>`: the server failed (a 404 means `pulse.php` is not deployed). |
| Something went wrong reading Gym Coach. | Anything else. |

A failed import never fails the Apple Health sync, and the days already stored stay.

**Remove** (on the card, after a confirm) deletes the key and every gym day Pulse imported, and forgets the sync point.
Gym Coach keeps its data. Reset in Settings does the same. Sample data never reads Gym Coach, and turning it on or off
forgets the sync point, so the next real sync reads 400 days again.

### Check on the phone after this update

- **Apple Health re-imports once.** The update raises `IMPORT_VERSION` to 13 (new types: water, food, blood pressure,
  glucose, temperature, floors climbed, cycle; a meal's food samples summed). The first sync after installing reads the whole history again, so it takes
  longer than usual. Nothing is lost.
- **Confirm blood glucose readings appear** (if you have any in Apple Health). The unit string
  (`mmol<180.15588000005408>/l`) comes from the HealthKit library's source and has not been tried on a device. If
  glucose is missing, the query failed and returned nothing: tell the maintainer.
- **Apple Health asks again.** An install that granted Health access before this update is asked once more, for the
  new types only: Settings › Data source shows the permissions callout. Allow them, or the new types stay empty.
- Also look at: the body map's size and dark mode, a gym-only day showing "Gym" with no time, and Save / Test / Remove.

## When something goes wrong

| What you see | What to do |
|---|---|
| The install link says the app can't be installed | The iPhone isn't in the build's profile: run step 3 again, then rebuild (step 4). |
| Pulse opens but shows no data | Check Zepp › Add accounts › Apple Health is on, and in the Health app › Sharing › Apps › Pulse that every type is on. Then pull down to sync in Pulse. |
| "Could not connect to development server" | PC and iPhone on the same Wi-Fi, or `npx expo start --tunnel`. |
| `pnpm` is not recognised | Close and reopen PowerShell after `corepack enable`. |
