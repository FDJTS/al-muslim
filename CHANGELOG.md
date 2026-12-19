# Changelog

## [3.0.0](https://github.com/fut0r/al-muslim/releases/tag/v3.0.0) · 2026-12-19

[What’s new · ما الجديد](release-notes/v3.0.0.md) · [Verification](docs/stable-3.0.0.md) · [Signing](docs/signing.ar.md) · [Release checklist](docs/release-checklist.md)

- Fixed the accessible name of Search in the expanded sidebar. Added [seasonal timetable comparisons](docs/prayer-validation.md) and tests for reminders across both Egyptian daylight saving transitions.
- Raised the mobile build number to 3000099. Added independent Android upgrade checks from 2.1.0 and 3.0.0-rc.1, an F-Droid binary scan and iOS simulator launch checks.
- Added Windows installer, upgrade and restore checks, macOS package validation and a Windows cloud signing option.
- The Android APK and AAB use the original certificate. Desktop packages ship without trusted distribution signatures, Apple notarization or in-app update checking.

## 3.0.0-rc.1 · Release candidate

[ما الجديد في المسلم 3.0؟ · What’s new in Al-Muslim 3.0](release-notes/v3.0.0-rc.1.md) · [Published downloads](https://github.com/fut0r/al-muslim/releases)

- New mīm identity, original prayer scenes, local IBM Plex typography and a responsive bilingual site. Neutral Light is the default. Dark, AMOLED, Parchment and System are available.
- Home now groups the city, Hijri and Gregorian dates and next prayer countdown in one illustrated banner. Shortcuts can be reordered or hidden. Added separate advance reminders, prayer adjustments, status diagnostics, CSV export, print support and a Ramadan timetable.
- Manual coordinates now prompt for a local time zone. Previously entered coordinates that still follow the device time zone carry a warning in Location settings.
- New study panel, focus and line spacing settings, reading divisions, memorisation controls, manual reading confirmation and adjustable khatma plans.
- Persistent player with a listening queue, repeats, speed and sleep timer. Added optional goals and daily journal, local backup preview and recovery, sources, About and What's new.
- First Electron candidate with a collapsible rail, keyboard navigation, tray, three widget windows, isolated IPC and optional update verification when a trusted key is configured. Build targets include Windows EXE, macOS DMG and ZIP, Linux AppImage, DEB and RPM, and Android APK and AAB. Android widget variants, F-Droid metadata and an unsigned iOS project are prepared.
- Removed Material UI and Emotion. Retained the original Quran text. The owner confirmed permission to distribute the Arabic and English Al-Mukhtasar in the preview and on its website. The previous bundled adhan lacks redistribution clearance. Use the OS channel or a local file on supported hosts.
- Added a protected deployment gate, action pinning, dependency checks, package inventories and regression tests. See [verification](docs/qa-matrix.md) and [remaining work](docs/remaining.md). Stable release requires final human approval.

## Earlier releases

[2.1.0](release-notes/v2.1.0.md) · [2.0.2](release-notes/v2.0.2.md) · [2.0.1](release-notes/v2.0.1.md)
