# Pulse on your iPhone with a free Apple ID (xtool)

For when there is no paid Apple Developer membership. GitHub builds an unsigned Pulse (`.ipa`) on a Mac runner; on the
Windows PC, xtool (in WSL) signs it with your Apple ID and installs it over USB. With a free Apple ID the signature lasts
7 days: install again to renew it. Your data stays on the phone between installs.

```mermaid
flowchart LR
  GH[GitHub Actions: iOS unsigned build] -->|Pulse-unsigned.ipa| PC[Windows PC + WSL: xtool]
  PC -->|signs with your Apple ID, USB| iPhone
```

## 1. Get the build

1. Open the repository on GitHub › **Actions** › **iOS unsigned build**.
2. Open the newest green run (or press **Run workflow** on `ios-helio` to start one; it takes about 30–45 minutes).
3. Under **Artifacts**, download **Pulse-unsigned-ipa** and unzip it: you get `Pulse-unsigned.ipa`.

## 2. Install xtool in WSL (once)

Follow xtool's Linux/WSL guide (github.com/xtool-org/xtool, Documentation › Installation-Linux):

- WSL (Ubuntu) with the iPhone passed through over USB (`usbipd`), and `sudo apt-get install usbmuxd`.
- Download xtool, then `xtool setup` and sign in with your Apple ID. A free Apple ID uses password sign-in; xtool
  suggests a spare Apple ID for this.
- On the iPhone: trust the computer, and turn on **Settings › Privacy & Security › Developer Mode**.

## 3. Install Pulse

Copy `Pulse-unsigned.ipa` into WSL, plug in the iPhone, then:

```bash
xtool install Pulse-unsigned.ipa
```

On the iPhone, the first time: **Settings › General › VPN & Device Management**, tap your Apple ID and **Trust**.

## 4. Check Apple Health access

Open Pulse and connect Apple Health. The build carries the HealthKit entitlement (and HealthKit background delivery);
the signing step must keep it. If Pulse cannot ask for Health access, or xtool refuses the background-delivery
entitlement for a free Apple ID, tell the maintainer: the build can drop `background` from the HealthKit plugin in
`app.json` (Pulse then reads Health only while it is open).

Then continue with steps 6 to 9 of `ios-eas.md` (connect the Helio, the data check, Gym Coach).

## The install route that works on Windows: Apple's driver plus a relay

Passing the iPhone to WSL with usbipd lets xtool sign Pulse but often hangs at `[Connecting] 100%` (usbipd drops the
large messages an install sends). Let Windows keep the phone instead and relay Apple's own service into WSL:

1. Install iTunes (or Apple Devices), plug in the iPhone, unlock it and tap **Trust**.
2. Once, in an admin PowerShell (the firewall rule and the relay stay after a restart):
   ```powershell
   New-NetFirewallRule -DisplayName "WSL usbmuxd" -Direction Inbound -InterfaceAlias "vEthernet (WSL*" -Action Allow
   ```
   ```powershell
   netsh interface portproxy add v4tov4 listenport=27015 listenaddress=172.23.240.1 connectport=27015 connectaddress=127.0.0.1
   ```
   `172.23.240.1` is what `ip route list default` shows after `via` in Ubuntu; use that number if yours differs. The
   relay needs the **IP Helper** service (`Start-Service iphlpsvc`). `netstat -an | findstr 27015` must list it as
   LISTENING.
3. If the phone was given to WSL before: `usbipd detach --busid 1-1`, `usbipd unbind --busid 1-1`, then
   `Start-Service "Apple Mobile Device Service"` and replug the phone.
4. Each install, in Ubuntu (no usbmuxd of its own: `sudo killall -9 usbmuxd` if one runs):
   ```bash
   export USBMUXD_SOCKET_ADDRESS="172.23.240.1:27015"
   ideviceinfo -k DeviceName
   xtool install /mnt/c/Users/<you>/Downloads/Pulse-unsigned-ipa/Pulse-unsigned.ipa
   ```
