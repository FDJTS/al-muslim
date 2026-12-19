# Al-Muslim Desktop 3.0.0

The desktop target for `v3.0.0-rc.1` runs the bundled React application in Electron. This is the first desktop candidate. The previous public release supplied an Android APK. There is no previous desktop installer against which to run an in-place upgrade.

## Build and test

Use Node 24.20.0 and the repository lockfile. Run from the repository root.

```sh
npm ci
npm run check
npm run desktop:test
npm run build
npm run desktop:smoke
npm run desktop:pack
```

Run `npm run desktop` for an interactive build. The smoke test requires a graphical session. On headless Linux use `xvfb-run -a npm run desktop:smoke`. Set `DESKTOP_CAPTURE=1` to write actual Electron captures to `screenshots/desktop/` with the host OS in each filename. Additional widget and viewport captures go to `desktop/artifacts/review/`. The test starts in a fresh temporary profile, selects Cairo from bundled data and checks Arabic and English with Light, Dark, AMOLED, Parchment and System. It records startup, CPU and aggregate working set from Electron process metrics. The launcher removes its temporary profile after Electron exits.

Two additional smoke checks require explicit environment flags. `DESKTOP_ALERT_TEST=1` schedules one local test notification and exercises the local audio playback path with a four-second generated WAV tone. `DESKTOP_AUDIO_TEST=1` requests Al-Fatiha from the configured recitation CDN, checks for advancing playback and exercises pause and resume in the mini player. These checks mute only the temporary test renderer. System volume and mute settings are untouched.

| Build host | Output in `desktop/artifacts/` | Managed updates |
| --- | --- | --- |
| Windows x64 | NSIS `.exe` with uninstall and Start menu entry | Windows Store builds use the store |
| Linux x64 | `.AppImage`, `.deb` and `.rpm` | DEB and RPM builds use the package manager |
| macOS | Separate x64 and arm64 `.dmg` images and `.zip` archives | Mac App Store builds use the store |

These are build targets. Availability, test results and signing must be established separately for each file. Run the [desktop workflow](../.github/workflows/desktop.yml) manually or through the [review bundle](release-checklist.md#review-bundle). Linux packaging needs `rpmbuild` from the `rpm` package. No command above publishes a release.

## Controls and privacy

- Open **Settings → Widgets** to toggle the three floating windows. Drag their title bars and resize their edges. The prayer window changes between countdown and detailed schedule according to height. The reading window shows the Hijri date, daily portion, current khatma and adhkar shortcuts. The player window controls the shared recitation session. The windows remember their bounds and can stay above other apps.
- These are Electron windows. Native Windows Widgets, WidgetKit and Plasma embedding are outside this implementation. Wayland compositors control placement. Linux tray availability depends on the desktop environment. A second app launch brings the existing window forward.
- **Ctrl/Cmd + ,** opens settings. **Ctrl/Cmd + K** opens search. **Alt + 1–5** opens Home, Prayers, Quran, Adhkar or Settings. The application menu exposes zoom, fullscreen, About and Quit. The operating system draws the main window title bar and controls. Media keys depend on the system's Media Session integration. Sign-in startup is optional for packaged direct Windows and macOS installs.
- Closing quits by default. Keeping the app running in the tray is opt-in. The tray tooltip shows the next prayer and remaining hours and minutes. Quit from the menu to stop timers, notifications and widgets.
- The same React prayer calculations supply the main view, widget times and native notification queue, including offsets and city time zone. The main process checks clock changes, wake and lock transitions, and discards stale alerts. The OS can silence an alert. The reported last shown time comes from Electron's notification show event. That event cannot confirm that a person heard or saw the alert. No alerts are promised when suspended, powered down or after quitting.
- City selection works offline. Desktop device location and sensor requests are denied. The web app and desktop app use separate local profiles. Use a local backup for transfers. Desktop window preferences are stored separately in the Electron user-data directory. Native backup dialogs expose selected JSON contents to the app without granting it general filesystem access.
- The privileged page is restricted to `almuslim://local/index.html`. The local protocol serves validated paths from the bundled assets. Sandboxed isolated preloads expose typed operations with sender checks in the main process. Widget windows receive a separate, smaller interface. Web permissions are denied except sanitized clipboard writes, fullscreen and screen wake lock by the main renderer. Direct renderer network access is limited to selected recitation media from `cdn.mp3quran.net`. Approved links open in the system browser.

## Release trust and controls

The direct desktop updater is opt-in. When a verification key is packaged, users may check manually or enable checks on launch and every 24 hours while running. No key means that both actions are unavailable. The check reads the [latest stable GitHub release](https://docs.github.com/en/rest/releases/releases#get-the-latest-release) for `fut0r/al-muslim` over HTTPS. A request reveals network metadata such as the IP address to GitHub. It sends no local worship data, location, analytics identifiers or account credentials.

The client accepts newer stable `vMAJOR.MINOR.PATCH` tags, including a final version matching the installed RC. It computes the asset name from version, OS and architecture. Assets are requested from `github.com` with restricted HTTPS redirects to GitHub's release asset hosts. Each installer requires two adjacent files.

| File | Bytes |
| --- | --- |
| `<installer>.sha256` | Lowercase SHA-256 hex, two spaces, exact filename, LF |
| `<installer>.sig` | Base64 Ed25519 signature of `Al-Muslim desktop update v1\n<installer>\n<hex>\n`, then LF |

The public key authenticates the expected filename and checksum before a download is offered. The user selects the destination. The updater streams into a private temporary directory with time and size limits, checks length and SHA-256, then copies the verified package to a new file. It never launches the installer or overwrites a previous file. Open the installer separately after checking the platform signature. A compromised or unavailable release host can still withhold updates.

For a reviewed release, configure the Ed25519 public key as base64 DER SPKI in `DESKTOP_UPDATE_PUBLIC_KEY` during packaging. Keep its private counterpart as base64 DER PKCS#8 in the protected signing environment, accessible only to `npm run desktop:sign` through `DESKTOP_UPDATE_SIGNING_KEY`. The signer checks the packaged verification key and selects artifacts matching the package version. No private key belongs in Git, a renderer, an installer or an artifact. Key rotation requires a new trusted build before switching release signatures.

Detached signatures are separate from [Windows code signing and Apple Developer ID](https://www.electronjs.org/docs/latest/tutorial/code-signing), [macOS notarization](https://www.electron.build/docs/notarization/) and [GitHub provenance](https://docs.github.com/en/actions/concepts/security/artifact-attestations). Sign OS packages first, then create the update signatures and checksums. Restrict the signing environment to reviewed tags and human approvers. Preserve both verification files with the installer in the release draft.

## Windows candidate verification

The Windows x64 run used Electron 45.8.2 and app version `3.0.0-rc.1`. All 11 desktop tests passed. The smoke test measured exact content areas of 1024×600, 1366×768 and 1920×1080. The [English home screen](../screenshots/desktop/windows-home.png) and [Arabic home screen](../screenshots/desktop/windows-home-ar.png) are renderer captures. Native title bars are outside the capture area.

All six Cairo times matched between Home and the [prayer widget](../screenshots/desktop/windows-widget.png). The test created a temporary 30-day reading plan. The entry field opened empty and recording 37 ayahs lowered the daily remainder from 208 to 171 in the [reading widget](../screenshots/desktop/windows-reading-widget.png). The test also checked widget resizing down to 270×154, independent closing, opening morning adhkar and applying each theme and language.

Offline checks recorded zero external renderer requests. A generated local WAV exercised the notification playback path with the temporary app muted. Electron reported the notification show event. Live Al-Husary recitation of Al-Fatiha started in 1,229 ms, advanced and responded to pause and resume from the [audio widget](../screenshots/desktop/windows-audio-widget.png). The only observed external renderer host was `cdn.mp3quran.net`.

The initial renderer became interactive after 1,044 ms. Each row aggregates all Electron processes over one short 1.5-second CPU sampling interval. Working set may count shared memory more than once. Repeated theme reloads preceded the audio runs. The machine reported AC power throughout, so battery discharge remains unmeasured.

| Activity | Windows | Working set (MiB) | CPU |
| --- | ---: | ---: | ---: |
| Home | 1 | 425 | 0.33% |
| Home and prayer widget | 2 | 531 | 0.22% |
| Home and all widgets | 4 | 735 | 1.12% |
| Local WAV notification | 1 | 630 | 8.27% |
| Live recitation | 1 | 649 | 0.58% |

The local NSIS build produced `desktop/artifacts/Al-Muslim-3.0.0-rc.1-win-x64.exe`. An adjacent checksum file and npm CycloneDX inventory were generated. All 474 checked renderer, widget, notice and desktop runtime files matched the unpacked application's ASAR. Fuse inspection confirmed ASAR integrity and ASAR-only loading with Node CLI inspection, Node options and RunAsNode disabled. Authenticode status was `NotSigned`. The update verification key was empty, disabling live update checks. The installer was built without publication. Installation, signed upgrades, Linux, macOS and physical battery measurements remain open.

### Repeat the local Windows build

After `npm ci` and `npm run build`, use the following commands from a PowerShell session in the repository root. Omit the two optional audio flags for offline runs. The verifier compares the unpacked ASAR with current assets, notices and compiled code, checks six security fuses and writes the checksum and lockfile inventory. Run it immediately after packaging while the input files still match. Each build has its own checksum. The inventory describes npm dependencies only.

```powershell
npm run desktop:test
$env:DESKTOP_CAPTURE = '1'
$env:DESKTOP_ALERT_TEST = '1'
$env:DESKTOP_AUDIO_TEST = '1'
npm run desktop:smoke
& .\node_modules\.bin\electron-builder.cmd --config electron-builder.yml --publish never --win nsis --x64
node desktop/verify-windows.cjs
Get-AuthenticodeSignature -LiteralPath desktop/artifacts/Al-Muslim-3.0.0-rc.1-win-x64.exe
```

## Before public distribution

1. Test fresh installation, quit/restart, uninstall and rollback using a disposable OS account. Keep a backup before testing any upgrade.
2. Compare city, schedule, offsets and alert settings in the app and widgets. Test a midnight transition, DST, suspend/resume and a change of system time zone. Confirm delivery on each system with sound enabled and disabled.
3. Test keyboard navigation, tray and media keys, multiple monitors, a disconnected second display, DPI changes and large text. Verify both native architectures on macOS and X11/Wayland on Linux.
4. Verify release signatures in a controlled environment. Reject revoked or mismatched keys, wrong OS, altered bytes, truncated files and unexpected redirects. Check behavior when offline, out of space or when a destination already exists.
5. On a battery-powered machine, compare repeated fixed-duration runs of idle, local audio, recitation and each widget under identical power settings. Capture actual battery discharge, working set and CPU. AC-powered snapshots alone cannot establish battery cost.
6. If an update fails, retain the previous verified installer. Quit the app, restore that version with normal OS protections intact, then restore the compatible pre-upgrade data backup. If no previous desktop installer exists, preserve the profile and use the current web or mobile release with a compatible backup.

The renderer and preload policy follows the [Electron security checklist](https://www.electronjs.org/docs/latest/tutorial/security) and [context isolation guidance](https://www.electronjs.org/docs/latest/tutorial/context-isolation). Review the [custom protocol](https://www.electronjs.org/docs/latest/api/protocol) and [power monitor](https://www.electronjs.org/docs/latest/api/power-monitor) integration with each Electron upgrade.
