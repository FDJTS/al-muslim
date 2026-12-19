# Al-Muslim 3.0.0-rc.1 verification

Local review, 18–19 December 2026. Windows x64, Node 24.20.0, npm 11.19.0, Playwright 1.66.1. The snapshot started at the exact [v2.1.0 commit](https://github.com/fut0r/al-muslim/tree/4f5de945f24ef133a0b0d445fa34fe2536a4b039). Each result covers the stated test and environment. See [unresolved gates](remaining.md) and [the report](release-report.md).

## Local runs

| Status | Scope | Evidence and reproduction |
| --- | --- | --- |
| Passed | Baseline | 65 tests, type checking, ESLint, PWA build, site and Android sync. [Inventory](baseline.md) |
| Passed | Locked production build | Separate directory without a prior installation, 102 Vitest cases, `npm ci`, `npm run check`, `npm run build`. Compare the emitted files with the workspace. |
| Passed | Content | 114 surahs, 6,236 ayahs. Hash checks for Quran, both tafsir editions, city data and the surah index. Verse image wrapping recombines all 6,236 strings. See [data sources](../DATA_SOURCES.md). |
| Passed | Daily tasks | `node scripts/test-daily.mjs` exercises travel, rejected coordinates, Riyadh time zone on a Cairo device, 17 methods, custom offsets, Asr, Gregorian leap year, Ramadan and Arabic CSV, adhkar and Trust links. February 2024 has 29 data rows matching the corresponding 29 of 366 annual rows. |
| Passed | Reader and khatma | `npm run test:reader` at 1366, 390 and 320 px. A 33-image sequence covers focus, study, memorisation, division jumps, plan creation, edit, empty and oversized quantity rejection, recording, undo, deletion cancellation and confirmation. Includes 22 axe scans of main at the two larger widths. |
| Passed | App layout | `npm run capture` uses a real playback request. 16 routes × 2 languages × 8 widths, 32 axe scans, offline reload, bookmark and tafsir, verse PNG, player persistence and 5 checks for separation from bottom navigation. `npm run test:web` omits live streaming and capture. |
| Passed | Cross-engine | Chromium 161.0.8219.4, Firefox 162.0.1, WebKit 27.2 on Windows. `npm run test:engines` exercises onboarding, rail persistence, shortcuts, ordering and hiding, journal goals and deletion, corruption rejection, encryption, preview, cancellation, recovery, licence text, 320 × 420 layout, offline startup and another surah. Chromium additionally checks declined GPS and notification permissions. WebKit here is not a physical Safari test. |
| Passed | Screen catalogue | `npm run review` produces 26 page states × 4 rendered themes × 2 languages × 2 viewport sizes, 416 WebP captures. 104 additional scoped axe scans on Arabic mobile, image decoding and width assertions. 24 desktop comparisons after navigating away and back. |
| Passed | Separate-build visual comparison | Run `node scripts/review.mjs /absolute/path/to/first/screenshots/review` in a second production checkout on the same display engine, fonts and day. Compares 400 WebP images. Excludes 16 live countdowns. A changed pixel has a channel difference over 12. The limit per view is 0.1%. Dynamic status text can change. These are regression checks against local captures, pending human design approval. |
| Passed | Real upgrade | [Rehearsal](web-upgrade.md) with both service workers, original stores, saved reading, location, favourite ayah and adhkar. Offline recovery and unchanged pre-upgrade bytes were checked. |
| Passed | Static site | Four pages, 38 captures at build time. 64 viewport/theme/route checks, 16 configured axe scans, local resource decoding, no automatic outbound requests, keyboard disclosures, robots and sitemap. [Website evidence](brand.md) |
| Passed | Desktop | 11 Node tests. IPC, paths, external links, CSV, alarm validation, export and signed update fixtures. Windows x64 Electron, three widgets, timing, notification show, local WAV and live recitation. [Procedure and measurements](desktop.md) |
| Passed | Android portable logic | Seven Java tests of widget payload handling outside the Android framework. Android and iOS Capacitor sync completed. The [mobile report](native.md) separates this from platform builds. |
| Passed | Build controls | Six workflow files passed actionlint 1.7.12. 39 external action references were matched with upstream commits. Notice inventory covered 786 npm components. Production npm audit reported zero findings. |
| Failed | Full audit | 10 moderate entries from the development packaging chain, no high or critical entries. See [advisory and mitigation](../SECURITY.md). |
| Blocked | Signing, store distribution and provenance | No release keys or hosted attestation execution. Windows is unsigned. No public v3 download was published. |
| Not tested | Physical platforms and assistive technology | Android SDK jobs left to CI, Windows installer lifecycle, Linux, macOS, iOS, hardware compass, OEM process killing, human screen-reader tests, power discharge, OS keyboard and release update delivery. |

## Calculation fixtures

The following values are for **Friday, 18 December 2026** in the bundled city-centre coordinates. The reference order is Fajr, sunrise, Dhuhr, Asr, Maghrib and Isha. Signed differences are app minus reference in minutes. All comparisons use the default method shown and standard Asr, with no manual offsets. Friday service times must be confirmed locally.

| Source | Coordinates, method, UTC offset | Published local times | Differences |
| --- | --- | --- | --- |
| [Egyptian General Survey Authority, Cairo](https://www.esa.gov.eg/praytimes.aspx) | 30.05, 31.25 · Egyptian · +02 | 05:12, 06:45, 11:51, 14:39, 16:58, 18:21 | 0, 0, +2, 0, 0, 0 |
| [Umm al-Qura, Riyadh](https://ummulqura.org.sa/) | 24.6408, 46.7727 · UmmAlQura · +03 | 05:08, 06:31, 11:50, 14:49, 17:09, 18:39 | −1, 0, −1, −1, −1, −1 |
| [Singapore government timetable, page 12](https://isomer-user-content.by.gov.sg/48/f989baef-c5eb-440e-b3bb-874626a0664e/Prayer%20timetable%202026.pdf#page=12) | 1.293, 103.8558 · Singapore · +08 | 05:37, 07:01, 13:03, 16:27, 19:04, 20:19 | −1, −1, 0, 0, −1, −1 |

The Egyptian and Saudi pages rotate daily. The [test file](../src/domain/prayer/reliability.test.ts) holds the dated readings. Two minutes is the regression boundary chosen for these observations. It is not a religious ruling, an accuracy promise, a universal adjustment or a substitute for a local authority.

## Before and after

| Local web measurement | 2.1.0 | 3.0.0-rc.1 |
| --- | ---: | ---: |
| JavaScript files in the output | 59 | 44 |
| Total JavaScript bytes | 977,052 | 691,433 |
| Sum of individually gzipped JS bytes | 329,327 | 237,322 |
| Median welcome view over five fresh profiles | 487 ms | 452 ms |
| npm audit, entire tree | 24, including 2 critical and 3 high | 10 moderate |

Build sizes include code loaded later. Wall-clock measurements are short local samples from a shared machine. No old desktop package exists for a matching memory or battery comparison.

## Manual acceptance

Use a disposable profile. Exercise 320, 360, 390, 430, 768, 1024 × 600, 1366 × 768 and 1920 × 1080. Inspect all four rendered appearances plus the system preference. Check Arabic and English at 200% zoom, text enlargement, reduced motion, keyboard-only operation, OS back and screen-reader announcements. Inspect all six times after city changes and reboots. Try resuming playback during a phone call, sleeping the device and switching output. Compare encrypted export and import between real devices. Test interception of a bad file or wrong password and preserve independent recovery media.

Use `node scripts/review-bundle.mjs` after captures to collect the gallery, Windows views, reader states, widgets, web and website captures for an offline review. Automatic checks cannot certify full accessibility or platform reliability.
