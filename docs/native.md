# Mobile engineering and verification

## Android

Version 3.0.0 keeps `io.github.fut0r.almuslim` and uses build number 3000099 on both mobile platforms, above 20100 (2.1.0) and 3000001 (3.0.0-rc.1). Android reads its version name from `package.json`. Keep the original release certificate. Android rejects replacing an existing app with one signed by an unrelated key. Do not uninstall to bypass that check.

The [Android workflow](../.github/workflows/android.yml) uses Node 24.20.0, JDK 21, compile SDK 36, Gradle 8.14.3 and the locked Capacitor dependencies. Android SDK builds and emulator execution are assigned to CI. On a reviewed branch, run the workflow manually to exercise its clean build and emulator steps without exposing signing keys. A version tag also requires the key, an exact version match and release notes. See the [release checklist](release-checklist.md).

| Job | Generated files |
| --- | --- |
| Gradle debug | `android/app/build/outputs/apk/debug/app-debug.apk` and `android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk` |
| Unsigned release inputs | `android/app/build/outputs/apk/release/app-release-unsigned.apk` and `android/app/build/outputs/bundle/release/app-release.aab` |
| F-Droid | `android/app/build/outputs/apk/fdroid/app-fdroid-unsigned.apk` |
| Signed test packages | `release/al-muslim-v3.0.0.apk` and `.aab` in the signing job, plus npm CycloneDX and SHA-256 files |
| API 35 smoke | `android/app/build/screenshots/{home,quran,qiblah}.png` when Android instrumentation succeeds |

These are output paths on the runner. No candidate APK or AAB was built locally. The F-Droid type inherits release behavior and clears the signing configuration. Android has no self-updater, package installation permission or Google Services Gradle plugin. A differently signed F-Droid build cannot update the GitHub build in place. Export a tested backup before changing channels.

### Stable build validation

The owner's push to `release/3.0.0` runs Android signing in the `android-signing` environment without creating a release or a tag. The job checks package ID, version, build number and the certificate for both signing outputs. Testing includes independent in-place installations over the pinned published 2.1.0 and 3.0.0-rc.1 APKs on a disposable Android 15 emulator. The test should preserve the UID, first installation time and a notification permission grant. It resets the app between the two independent test cases. It does not read private app data. Test preferences and content as described below.

The binary scan uses `fdroid scanner --exit-code` with fdroidserver 2.4.6 on the unsigned F-Droid APK. It checks for known non-free classes and extra signing blocks. Source scanning, reproducing a build inside F-Droid and acceptance by its repository are separate steps. To refresh the scanner dependencies, review `fdroid/scan.in`, then run `uv pip compile --python-version 3.12 --python-platform x86_64-unknown-linux-gnu --generate-hashes --no-emit-index-url --no-header --no-annotate fdroid/scan.in -o fdroid/scan.txt`. Copy the complete hashed Babel, packaging, setuptools and wheel stanzas to `fdroid/scan-bootstrap.txt`. The fdroidserver wheel requires Babel to compile message catalogs. The runner uses these pinned build dependencies before installing source distributions without build isolation.

### Alerts and widgets

The app submits up to 60 future alerts over a 12-day horizon. It checks permission and uses [user-granted exact scheduling](https://developer.android.com/develop/background-work/services/alarms) with an inexact fallback. The manifest avoids the [restricted auto-granted permission](https://support.google.com/googleplay/android-developer/answer/16558241?hl=en) and direct power-exemption requests. Android settings control the prayer channel sound and vibration. The v2 recording has no documented redistribution grant and is excluded. A legacy stored channel maps to the ordinary prayer channel. Already-scheduled alarms can be late until the first refresh.

The app records successful alarm submissions separately from the requested list. A last posted timestamp means the OS notification call returned. It does not prove presentation or audibility. On Android 9+ the reported background restriction comes from ActivityManager. Manufacturer-specific battery restrictions may remain undiscoverable. After a force-stop the OS may suppress receivers until the app is opened again.

### File exports

For selected local backups, diagnostic JSON and timetable CSV, Android opens the system document picker. iOS opens the share sheet with a temporary file protected by iOS Data Protection. Only the three permitted file name patterns are accepted. No unrestricted path or storage permission is exposed to JavaScript. Files can contain private details. Choose a trusted destination, preferably local, and use the backup password option. Cancel, storage exhaustion, background interruption, provider failures and import from the Files app need physical device testing.

### Widget behavior

The [widget payload](../src/services/widgets.ts) contains 30 days of formatted times, exact instants, calendar dates and optional reading counts. The app calculates them with the same offsets and city time zone as the main screen. A Friday Dhuhr time is independent of local congregation times. A native Chronometer handles countdowns. One broadcast refreshes at the next transition or midnight, with periodic launcher updates as a fallback. Clock, timezone, package and restart broadcasts also refresh. Launchers can delay updates and a powered-off device cannot fire alarms. Refresh the app after changing location or the device time zone. The native widget never recalculates prayer times.

The small widget resizes from 2×2 to a compact 2×1. The timetable targets 4×4 and collapses headers on smaller layouts such as 4×2. The Hijri widget targets 4×1. Other reading and shortcut widgets target 2×1. Cell geometry and user-selected text size vary by launcher. Widget clicks are restricted to a short list of local routes. Widget counts follow the first active incomplete plan. Placing a widget can make those counts or the selected city visible to people looking at the home screen.

Android 12 and later receive [responsive layouts](https://developer.android.com/develop/ui/views/appwidgets/layouts) for launcher selection during resize and rotation. Older launchers use each instance's minimum height. The app supplies the theme and accent with the same schedule. Existing profiles without a theme use system night mode until the next sync. The next-day label changes at midnight in the selected city. The widget stops hidden chronometers and discards countdowns beyond tomorrow.

### Evidence from the Windows workspace

- **Passed** — Compared the published [2.1.0 APK](https://github.com/fut0r/al-muslim/releases/tag/v2.1.0) with the GitHub asset digest `14bdba28e313d9b7b758d8a8fceaaff4c0c6115d47aa1d4793fd3cffd31622df`. Google's standalone [apksig 8.13.0](https://dl.google.com/dl/android/maven2/com/android/tools/build/apksig/8.13.0/apksig-8.13.0.pom) verified the APK Signature Scheme v2 signature and a single signing certificate. Its SHA-256 is `ee546b4be0ffed2fc2b1f102e2d17d38d54bc203c8df0a93dad94c6e431a22a0`. This establishes the previous signer only.
- **Passed** — Seven [JVM tests](../android/app/src/test/java/io/github/fut0r/almuslim/widgets/WidgetDataTest.java) on portable Temurin 21.0.13.1, JUnit 4.13.2 and org.json 20250517. They cover DST, midnight, next-day labels, sunrise, ordering, expiry, theme fallback, corrupt payloads and reading counts without location. JVM tests do not inflate Android views.
- **Passed** — Verified the wrapper JAR digest against Gradle's [published checksum](https://services.gradle.org/distributions/gradle-8.14.3-wrapper.jar.sha256), pinned the [distribution checksum](https://services.gradle.org/distributions/gradle-8.14.3-bin.zip.sha256) and exercised extraction of Capacitor's four mobile project and plugin templates with tar 8.1.10. The [web bridge tests](../src/services/native.test.ts) verify offsets, privacy and release guardrails.
- **Passed** — Capacitor 8.5.2 synced the built web app into Android and iOS on Windows. Both copies matched the source index digest and included the native export bridge. No retired adhan MP3 remained in any of the three asset trees.
- **Passed on [GitHub Actions](https://github.com/fut0r/al-muslim/actions/runs/50461770738).** Gradle unit tests, Android WebView and RemoteViews smoke tests, debug and unsigned F-Droid builds, release APK and AAB signing, certificate checks and an in-place install over the public 2.1.0 APK on Android 15. The upgrade check verifies app identity, installation and launch. It does not inspect private app data.
- **Not tested** — Store review, notification delivery during extended sleep, hardware sensors, third-party launchers and battery drain on physical devices.

### Required device runs

1. Use a test profile without personal data. In each previous version select a city and language, save nondefault settings, bookmarks, a reading position and adhkar progress. Record counts and screenshots. Upgrade using the original key and compare every field. Check automatic recovery and an exported backup after restart.
2. Compare the app and multiple launcher widgets across city changes, DST, Friday, midnight, reboot, a forced stop followed by relaunch, and different text sizes in both languages. Resize and remove one instance while others stay active. Test at least two launchers. Capture each real layout.
3. Deny and re-enable notifications and exact timing. Test sound, silent channels, battery saver, a switched-off device, interrupted streaming and lock-screen controls. Compare actual arrival times against scheduled and posted times. Keep device logs local and redact personal data before sharing.
4. On a charged physical test device repeat equal-duration runs with constant brightness and network conditions for idle, widgets, notifications and recitation. Compare Android Studio Profiler traces, `adb shell dumpsys meminfo io.github.fut0r.almuslim` and Battery Historian. Report OS, device, sample lengths, temperature, battery discharge and CPU. An emulator cannot establish battery cost.

## iOS

The [Capacitor project](../ios/App/App.xcodeproj/project.pbxproj) uses Swift Package Manager, deployment target iOS 15, marketing version 3.0.0 and build 3000001. The app displays the RC suffix from the package. The launch and app icons are generated from the project identity. The app includes Arabic and English permission descriptions, a privacy manifest and an audio background mode. The [Swift bridge](../ios/App/App/PrayerNotifications.swift) schedules local calendar notifications in UTC from shared instants, reads pending and still-delivered notifications, and requests permission only on demand. It uses system sounds, with no promise of full background adhan. Notification count and behavior must be verified on supported OS versions.

On macOS with a compatible Xcode, run `npm ci`, `npm run build`, `npx --no-install cap sync ios`, then open `ios/App/App.xcodeproj`. The [iOS workflow](../.github/workflows/ios.yml) defines an unsigned simulator build. Validate Swift compilation, WebView storage, permission prompts, voice and motion features, audio session interruptions, remote controls, sharing, dark appearance, safe areas and large text on an actual device. Check the combined privacy report, including SDK manifests and streaming disclosures. Configure the Apple team, identifiers and profiles before archiving. No provisioning data or signing credentials belong in source.

**Passed in the preview** — Capacitor project creation, generated SPM references and asset preparation on Windows. The [macOS runner built the iOS simulator application](https://github.com/fut0r/al-muslim/actions/runs/50461254142) without signing. The 3.0.0 simulator workflow also verifies the bundle metadata, boots an isolated iPhone, installs the app, checks process survival and saves light and dark launch screenshots. Review both images before approving. Archive and TestFlight require Apple signing access. Physical notification delivery, background playback and device interactions remain unverified. A WidgetKit extension remains outstanding. Its Swift timeline provider should read only the same minimal formatted schedule through an authorized App Group, emit entries at prayer boundaries and request reloads on location changes. Respect [WidgetKit refresh budgeting](https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date). No live extension is advertised.

References include [Capacitor iOS](https://capacitorjs.com/docs/ios), [local iOS notifications](https://developer.apple.com/documentation/usernotifications/scheduling-a-notification-locally-from-your-app) and [Android widget behavior](https://developer.android.com/develop/ui/views/appwidgets).
