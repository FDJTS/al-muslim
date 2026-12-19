# Al-Muslim 3.0.0 platform support

This matrix describes the implementation in `v3.0.0-rc.1`. Release availability and physical device validation are separate. No store approval or public v3 download is implied. Only the [official Releases page](https://github.com/fut0r/al-muslim/releases) identifies published binaries.

| Platform | Build target | Alerts and sound | Widgets | Updates |
| --- | --- | --- | --- | --- |
| Web / PWA | Static app under `/app/` | Page timers while open, subject to permission and browser throttling. Local audio needs browser playback permission. | No OS widget | Web deployment and the service worker |
| Android | API 24+, target 36. APK and Play bundle | Local alarm queue, user-granted precision on Android 12+, system notification channel sound. Power management can delay alerts. | Launcher providers for next prayer, six times, Hijri date, portion, khatma and three shortcuts | Existing installation channel or manually installed signed APK |
| F-Droid | Unsigned Android build type in CI | Same Android timing restrictions | Same launcher providers | Repository client, no in-app updater |
| Windows | Electron, NSIS x64 | While the app runs, including opt-in tray mode | Three resizable Electron windows | Verified GitHub downloads if provisioned. Store builds defer to the store. |
| Linux | Electron, AppImage, DEB and RPM x64 | While running, subject to notification service and tray support | Same windows. Wayland can control placement. | AppImage may use verified GitHub downloads. DEB and RPM defer to the package manager. |
| macOS | Electron, separate Intel and Apple Silicon DMG and ZIP packages | While running, subject to user permission and Focus | Same windows | Verified direct downloads if provisioned. Mac App Store builds defer to the store. |
| iOS | Capacitor, Xcode project, iOS 15+ | Swift local notification bridge, system sound. Device behavior unverified. | WidgetKit remains pending | App Store / TestFlight after signing and review |

## Shared behavior

- Read the Quran, consult tafsir, search locally and calculate times after installing the native package or completing the web cache. Browser storage can be evicted. Make a local backup before clearing site data or uninstalling.
- Choose a city without granting location access. The numeric Qiblah bearing is available with a selected location. Live orientation requires working sensors and permission. Desktop denies browser location and sensor requests.
- Recitation streams contact MP3Quran only on user request. No offline audio library is advertised. Lock-screen controls depend on OS support. Background playback must be tested on each device and across interruptions.
- An alarm submission or a system notification event cannot prove that anyone heard it. Reopen after force-stop, changing a device-dependent time zone, granting exact alarm access, or extended inactivity. Reopen periodically to refresh future schedules.
- Direct desktop updating requires an embedded verification key. See the [desktop guide](desktop.md). Native mobile release and device tests are covered in the [native guide](native.md).

## Store preparation

[Arabic](../fastlane/metadata/android/ar) and [English](../fastlane/metadata/android/en-US) metadata provide titles, descriptions and candidate notes. The [F-Droid recipe](../fdroid/metadata/io.github.fut0r.almuslim.yml) is for review when the candidate tag exists. Before submission, validate it against the actual build server, resolve dependency and content scanning, verify signing compatibility and review any required network-service declarations. Use the [F-Droid build metadata reference](https://f-droid.org/docs/Build_Metadata_Reference/).

Use the original [brand exports](../brand) for store artwork. Only use new screenshots captured on the named platform. Android CI can capture the emulator UI. Widget launcher images and store-ready crops require review. App Store, Play, F-Droid and Microsoft Store submissions, store-specific packages and approvals are pending.
