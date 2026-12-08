# Pulse on your iPhone with SideStore: updates and 7-day renewals on the phone

> **Does not work for Pulse with a free Apple ID.** SideStore's signer keeps only the entitlements a free account's
> profile carries, and HealthKit isn't one: Pulse then fails with "Missing com.apple.developer.healthkit entitlement".
> Install Pulse with xtool instead ([ios-sideload.md](ios-sideload.md)); this page stays for reference.

[ios-sideload.md](ios-sideload.md) installs Pulse from the PC with xtool, and with a free Apple ID that install expires
after 7 days. SideStore is an open-source installer that re-signs apps **on the iPhone** with a free Apple ID: it renews
Pulse in the background before the 7 days run out, and it installs new Pulse builds when Pulse says one is out.

```mermaid
flowchart LR
  GH[GitHub Actions: iOS unsigned build] -->|release ios-build-N with Pulse-unsigned.ipa| REL[GitHub release]
  Pulse -->|checks once a day| REL
  Pulse -->|Update: sidestore://install| SS[SideStore on the iPhone]
  SS -->|downloads, signs with your spare Apple ID, installs| Pulse
```

Use a **spare Apple ID** for SideStore, not your main one: SideStore signs in to Apple with it (the password goes to
Apple only; a third-party server supplies a device token, as with xtool). Download SideStore and iloader only from their
official sites below.

## What changes for your data

SideStore signs Pulse with the spare Apple ID, so to iOS it is a different app from the one xtool installed with your
main Apple ID. The first SideStore install starts empty: Apple Health data comes back on the first sync, but journal
answers and workouts recorded only in Pulse stay in the old copy. Export them first (More › Your data) if you want them.
From then on, every SideStore update installs over the same app and keeps everything.

## 1. On the PC (once, about 20 minutes)

1. Install **iTunes** from Apple: https://www.apple.com/itunes/download/win64 (the Microsoft Store version also works).
   The Apple Devices app you already have may do instead; if iloader can't see the phone, install iTunes.
2. Give the iPhone back to Windows if it is still attached to WSL. In an admin PowerShell:
   ```powershell
   usbipd unbind --busid 1-1
   ```
3. Download and run **iloader**: https://github.com/nab138/iloader/releases/latest/download/iloader-windows-x64.msi
4. Plug in the iPhone, unlock it, tap **Trust** and enter your passcode if asked.
5. In iloader: sign in with the **spare Apple ID** (the password is case-sensitive), select your iPhone, then
   **Install SideStore (Stable)**.
6. Still in iloader: **Manage Pairing File**, then **Place** next to SideStore. Wait for "Pairing file placed successfully!".

## 2. On the iPhone (once)

1. **Settings › General › VPN & Device Management**: under Developer App tap the spare Apple ID, then **Trust**.
2. Install **LocalDevVPN** from the App Store (https://apps.apple.com/app/localdevvpn/id6755608044), open it and tap
   **Connect** (allow the VPN configuration). SideStore needs it on whenever it installs or renews an app.
3. Open **SideStore**, sign in with the **same spare Apple ID**, go to **My Apps** and tap the **7 DAYS** counter next to
   SideStore to renew it. If it asks to revoke or create a certificate, tap **Yes** / **Refresh Now**.

## 3. Install Pulse through SideStore (once)

1. Delete the Pulse that xtool installed (after exporting, see above).
2. On the iPhone, open Safari at the releases page:
   https://github.com/zarcrecruit-web/Pulse-mobile-/releases and open the newest **Pulse iPhone build**.
3. Download **Pulse-unsigned.ipa** (Safari saves it to Files › Downloads).
4. In SideStore: **My Apps › +**, pick `Pulse-unsigned.ipa`. SideStore signs and installs it.
5. Open Pulse and connect Apple Health again.

## From then on

- **Updates**: when a new iPhone build is out, Pulse shows **Update available** at the top of Home (and in Settings ›
  App › Updates). Turn on LocalDevVPN, tap **Update**: SideStore opens, downloads the new build and installs it over the
  old one. Your data stays.
- **Renewing**: SideStore renews Pulse in the background. Open SideStore now and then with LocalDevVPN on and check that
  **My Apps** shows days left; tap the counter to renew by hand.
- If SideStore ever can't renew, Pulse won't open until it is renewed. Nothing is lost: renew in SideStore, or reinstall
  the same build, and Pulse opens with its data.
- A free Apple ID allows 3 sideloaded apps (SideStore counts as one) and 10 new app IDs a week.

## When something goes wrong

- **"Install SideStore to update Pulse"**: Pulse can't find SideStore on the phone; do sections 1 to 3.
- **SideStore can't connect / install fails**: turn LocalDevVPN on. After an iOS update, place the pairing file again
  (section 1, step 6).
- Guides: https://docs.sidestore.io (install, pairing file, troubleshooting).
