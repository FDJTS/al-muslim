<p align="center"><img src="public/logo.svg" alt="" width="78"></p>

# Al-Muslim · المسلم

[العربية](README.ar.md) · [Website](https://almuslim.arabdev.site/) · [Published downloads](https://github.com/fut0r/al-muslim/releases) · [What’s new in 3.0](release-notes/v3.0.0.md)

[![GitHub Actions](https://github.com/fut0r/al-muslim/actions/workflows/ci.yml/badge.svg)](https://github.com/fut0r/al-muslim/actions/workflows/ci.yml)
[![Published release](https://img.shields.io/github/v/release/fut0r/al-muslim)](https://github.com/fut0r/al-muslim/releases)
[![GPL v3](https://img.shields.io/badge/code-GPL_3.0_only-205747)](LICENSE)
[![Local checks](https://img.shields.io/badge/local_checks-Web_%C2%B7_Windows_x64-205747)](docs/qa-matrix.md)
[![Build targets](https://img.shields.io/badge/targets-Android_%C2%B7_Linux_%C2%B7_macOS_%C2%B7_iOS-526259)](docs/platform-support.md)

Choose a city, see the next prayer, and return to the exact ayah you left open. Al-Muslim works in Arabic and English with local prayer calculations, a searchable Quran and a private journal. No sign-up, advertising or usage analytics.

**[Download Al-Muslim 3.0.0](https://github.com/fut0r/al-muslim/releases/tag/v3.0.0)** for Android, Windows, macOS and Linux, or open the [web app](https://almuslim.arabdev.site/app/). Android uses the original signing certificate. Desktop builds ship without trusted distribution signatures.

![Next prayer, daily times and shortcuts in the Windows application](screenshots/desktop/windows-home.png)

## Inside the app

| Read and study | Plan a khatma |
| --- | --- |
| ![Reader showing the actual Uthmani text on Windows](screenshots/desktop/windows-quran.png) | ![A khatma created during the browser test](screenshots/web/khatma.png) |
| Switch between continuous text and individual ayahs. Jump by surah, juz, hizb or page. Open tafsir, bookmark a passage or hide a range to practise. | Choose dates or duration. Adjust the remaining portion when plans change. The quantity field opens empty and requires confirmation. |
| **Dark mode** | **Recitation player** |
| ![Home in dark mode](screenshots/desktop/windows-dark.png) | ![Live Al-Husary playback with seek and speed](screenshots/desktop/windows-player.png) |

<p><img src="screenshots/web/mobile.png" alt="Mobile web, English" width="25%"> <img src="screenshots/web/mobile-ar.png" alt="Mobile web, Arabic" width="25%"> <img src="screenshots/desktop/windows-widget.png" alt="Windows prayer window" width="43%"></p>

[Reading widget](screenshots/desktop/windows-reading-widget.png) · [Audio widget](screenshots/desktop/windows-audio-widget.png) · [Prayer schedule](screenshots/web/prayers.webp) · [Calendar](screenshots/web/calendar.webp) · [Adhkar](screenshots/web/adhkar.webp) · [Website](screenshots/site/desktop-en.png)

| [macOS](https://github.com/fut0r/al-muslim/actions/runs/50459490463) | [Linux](https://github.com/fut0r/al-muslim/actions/runs/50460532444) |
| --- | --- |
| ![Home on macOS](screenshots/desktop/macos-home.png) | ![Home on Linux](screenshots/desktop/linux-home.png) |
| [Dark mode](screenshots/desktop/macos-dark.png) · [Prayer widget](screenshots/desktop/macos-widget.png) | [Dark mode](screenshots/desktop/linux-dark.png) · [Prayer widget](screenshots/desktop/linux-widget.png) |

The narrow previews above are browser captures. Desktop images come from the Electron app running on each system. Run `npm run review` after a build for a local gallery with language, theme and size filters in `screenshots/review/index.html`.

## Everyday controls

- Search pages, preferences, surahs and ayahs with **Ctrl / Cmd + K**. **Alt + 1–5** opens Home, Prayers, Quran, Adhkar or Settings.
- Reorder Home, choose a saved city, adjust individual prayer times and check alert permissions. Check Friday service times with your mosque. Compare calculated times with your local authority.
- Stream one of seven reciters, repeat a passage, edit the queue or set a sleep timer. Audio needs a network connection. The mini-player stays available while navigating.
- View the Hijri and Gregorian calendars, export the timetable, find the Qiblah or open the Ramadan schedule. Moon-sighting dates are estimates.
- Enable My day for manual entries and personal goals. A notification never marks a prayer complete.

### [Android 15 emulator](https://github.com/fut0r/al-muslim/actions/runs/50461770738)

<p><img width="31%" src="screenshots/android/home.png" alt="Home"> <img width="31%" src="screenshots/android/quran.png" alt="Al-Fatiha"> <img width="31%" src="screenshots/android/qiblah.png" alt="Qiblah"></p>

## Downloads

Expand **Assets** on the [3.0.0 release page](https://github.com/fut0r/al-muslim/releases/tag/v3.0.0). Compare the SHA-256 digest of your download with its entry in `SHA256SUMS`.

| Device | Which file to choose |
| --- | --- |
| [Android](https://almuslim.arabdev.site/download/#android) | Signed `.apk` for direct installation. The `.aab` is for store submission. |
| [Windows x64](https://almuslim.arabdev.site/download/#windows) | `.exe` installer |
| [Mac with Apple Silicon](https://almuslim.arabdev.site/download/#mac) | `arm64` disk image (`.dmg`) or archive (`.zip`) |
| [Mac with Intel](https://almuslim.arabdev.site/download/#mac) | `x64` disk image (`.dmg`) or archive (`.zip`) |
| [Linux x64](https://almuslim.arabdev.site/download/#linux) | Standalone `.AppImage` or your distribution’s `.deb` or `.rpm` package |
| Web | [Open the web app](https://almuslim.arabdev.site/app/) and use **Install** in a supporting browser. |

**Desktop signing.** The Windows installer lacks a trusted Authenticode signature. Mac builds lack Developer ID signing and Apple notarization. Your system may block installation. Use the web app if that happens. Desktop update checks are disabled in this build. See the [3.0.0 verification report](docs/stable-3.0.0.md), [desktop signing guide in Arabic](docs/signing.ar.md), [platform matrix](docs/platform-support.md), [mobile guide](docs/native.md) and [desktop guide](docs/desktop.md).

Upgrading from 2.1.0 or the preview? Export a backup first. Check your alert sound and the time zone for manually entered coordinates. See the [upgrade notes](release-notes/v3.0.0.md#when-upgrading).

## Development

For a checkout use the locked dependencies with Node 24.20.0 and npm 11.19.0. Run the server and preview commands separately.

```sh
npm ci
npm run dev
npm run check
npm run build
npm run site
npm run site:preview
```

The app builds into `dist/`. The bilingual site builds into `dist-site/` with the app under `/app/`. Use HTTPS or localhost. Run the browser tests against a production build. Desktop smoke needs a graphical session.

```sh
npx --no-install playwright install chromium firefox webkit
npm run test:web
npm run test:engines
npm run test:reader
node scripts/test-daily.mjs
node scripts/test-site.mjs
node scripts/test-artwork.mjs
npm run desktop:test
npm run desktop:smoke
```

Run `npm run desktop` for Electron. For a real web migration, build tag 2.1.0 in an isolated checkout and run `npm run test:upgrade -- /path/to/old/dist`. See [QA](docs/qa-matrix.md), [prayer timetable comparisons](docs/prayer-validation.md) and the [preview report in Arabic](docs/release-report.md).

## Privacy and architecture

React and TypeScript render the same locally packaged screens on web, Capacitor and Electron. Domain functions calculate dates, prayer times and reading positions. Validated stores retain settings and history. Adapters isolate notifications, sensors and desktop IPC. [Architecture](ARCHITECTURE.md) · [Design system](DESIGN_SYSTEM.md).

City search, Quran text, tafsir and adhkar work after the initial cache completes. Recitation requests disclose network metadata to MP3Quran. Optional verified desktop update checks contact GitHub when configured. GPS may involve the operating system's location service. Exports can contain private details. Use a password for encrypted backups. See [security and private reporting](SECURITY.md).

Developed by [Zyad Mohamed](https://github.com/fut0r) and [ArabDev](https://arabdev.site/). [Contribute](CONTRIBUTING.md) · [Source code licence](LICENSE) · [Tanzil text](https://tanzil.net/) · [Data and rights](DATA_SOURCES.md) · [Third-party notices](THIRD_PARTY_LICENSES.md) · [Artwork](ASSET_CREDITS.md).
