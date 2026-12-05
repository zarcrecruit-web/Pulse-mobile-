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

## When something goes wrong

| What you see | What to do |
|---|---|
| The install link says the app can't be installed | The iPhone isn't in the build's profile: run step 3 again, then rebuild (step 4). |
| Pulse opens but shows no data | Check Zepp › Add accounts › Apple Health is on, and in the Health app › Sharing › Apps › Pulse that every type is on. Then pull down to sync in Pulse. |
| "Could not connect to development server" | PC and iPhone on the same Wi-Fi, or `npx expo start --tunnel`. |
| `pnpm` is not recognised | Close and reopen PowerShell after `corepack enable`. |
