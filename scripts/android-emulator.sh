#!/usr/bin/env bash
# Disposable GitHub-hosted runner only. No adb commands against an attached phone.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]]
[[ "$1" == smoke || "$1" == upgrade ]]
export ANDROID_SERIAL=emulator-5554
export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"
mkdir -p "$ANDROID_AVD_HOME"
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "$image" emulator platform-tools
echo no | avdmanager create avd --name al-muslim-test --package "$image" --device pixel_6 --path "$ANDROID_AVD_HOME/al-muslim-test.avd"
if ! command -v setfacl >/dev/null; then
  sudo apt-get update
  sudo apt-get install -y --no-install-recommends acl
fi
sudo setfacl -m "u:$(id -un):rw" /dev/kvm
df -h "$ANDROID_AVD_HOME"
emulator -accel-check
adb start-server
emulator -avd al-muslim-test -port 5554 -no-window -no-snapshot -no-audio -no-boot-anim \
  -gpu swiftshader -no-metrics -memory 2048 -cores 2 -partition-size 2048 > "$RUNNER_TEMP/emulator.log" 2>&1 &
emulator_pid=$!
cleanup() {
  local status=$?
  if ((status != 0)); then tail -n 100 "$RUNNER_TEMP/emulator.log"; fi
  timeout 10 adb emu kill || true
}
trap cleanup EXIT
for attempt in {1..90}; do
  kill -0 "$emulator_pid" || exit 1
  if [[ "$(adb get-state 2>/dev/null)" == device ]]; then break; fi
  sleep 2
done
test "$(adb get-state)" = device
timeout 300 bash -c 'until [[ "$(adb shell getprop sys.boot_completed | tr -d "\r")" == 1 ]]; do sleep 3; done'
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
package=io.github.fut0r.almuslim
if [[ "$1" == smoke ]]; then
  adb install android/app/build/outputs/apk/debug/app-debug.apk
  adb install -t android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
  timeout 180 adb shell am instrument -w "$package.test/androidx.test.runner.AndroidJUnitRunner" | tee "$RUNNER_TEMP/instrumentation.txt"
  grep -q 'OK (1 test)' "$RUNNER_TEMP/instrumentation.txt"
  mkdir -p android/app/build/screenshots
  for name in home quran qiblah; do
    file=android/app/build/screenshots/$name.png
    adb exec-out run-as "$package" cat "files/screenshots/$name.png" > "$file"
    file "$file" | grep -q 'PNG image data'
  done
else
  launch() {
    adb shell am start -W -n "$package/.MainActivity"
    sleep 8
    adb shell pidof "$package"
  }
  # Check retained Android state without making either signed build debuggable.
  state() {
    local info
    info="$(adb shell dumpsys package "$package" | tr -d '\r')"
    grep -F "versionName=$1" <<< "$info" >/dev/null || return 1
    grep -F 'android.permission.POST_NOTIFICATIONS: granted=true' <<< "$info" >/dev/null || return 1
    grep -F 'firstInstallTime=' <<< "$info" || return 1
    adb shell pm list packages -U "$package" | grep -F "package:$package uid:"
  }
  check_upgrade() {
    local prior after
    adb install "$1"
    launch
    adb shell pm grant "$package" android.permission.POST_NOTIFICATIONS
    prior="$(state "$2")" || return 1
    adb install -r "release/al-muslim-$RELEASE_TAG.apk"
    launch
    after="$(state "${RELEASE_TAG#v}")" || return 1
    test -n "$prior" && test "$prior" = "$after" || return 1
    echo "Verified $2 to $RELEASE_TAG, package UID, first installation time and notification permission retained."
  }
  check_upgrade "$RUNNER_TEMP/v2.apk" 2.1.0
  if [[ "$RELEASE_TAG" == v3.0.0 ]]; then
    # Reset only the disposable emulator between the two independent upgrade tests.
    adb uninstall "$package"
    check_upgrade "$RUNNER_TEMP/rc.apk" 3.0.0-rc.1
  fi
fi
