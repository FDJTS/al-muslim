# v2.1.0 baseline and v3 migration map

The supplied archive contained 568 files and no .git directory. Fetching v2.1.0 and loading its tree into the index produced a clean working tree at 4f5de945f24ef133a0b0d445fa34fe2536a4b039. Branch development/v3.0.0-rc.1. Node 24.20.0, npm 11.19.0, Windows x64. The tag remains the local rollback point.

| Entry point in 2.1.0 | Feature and dependency | Persistent state under al-muslim: | Baseline checks |
|---|---|---|---|
| #/welcome, #/settings | First launch, theme, language, location permission, GPS, bundled city search, coordinates | settings (onboarded, theme, language), location | stores, services (city search) |
| #/, #/prayers | Local adhan calculation, 17 methods, madhab, country rules, dates, prayer countdown | location, settings (autoCalculation, method, madhab, hour12) | domain, stores |
| #/settings | Web timers, Android alarm and widget plugins, sound, per-prayer toggles | settings.notifications, playbackVolume, native preferences | domain notification plan, services widget payload |
| #/quran, #/quran/:surahId?ayah= | Local search, bookmarks, position, read ranges, bilingual tafsir, streaming and timed repeats | quran, settings (reciter, ayahRepeat, quranFontScale, keepAwake) | domain, services and stores |
| #/adhkar, #/adhkar/:categoryId | Five collections, sourced passages, counter and haptics | adhkar (day and counts), settings.haptics | stores, services |
| #/qiblah | Bearing, declination, orientation sensors | location | domain |
| #/calendar | Umm al-Qura or tabular fallback, notable dates | settings.hijriAdjustment | domain |
| #/more, unknown route | Secondary links, error handling | none | no baseline browser suite |
| / and /app/ | Static site, PWA manifest and Workbox offline cache, optional MP3 cache | Cache Storage | Vite and site build |
| Android | Capacitor, Java receivers, media controls, two RemoteViews layouts | local app data | Gradle runner required |

The baseline did not include desktop, iOS, backup files, a desktop release signer or a browser regression suite. The public adhan recording had no documented redistribution grant. Keep it out of new packages. No changes to Quran text are part of the migration.
