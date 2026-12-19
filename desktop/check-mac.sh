#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted && "$(uname)" == Darwin ]]
stage="$(mktemp -d "$RUNNER_TEMP/AlMuslim.XXXXXX")"
check_bundle() {
  local bundle="$1" arch="$2"
  test -s "$bundle/Contents/Resources/app.asar"
  lipo "$bundle/Contents/MacOS/Al-Muslim" -verify_arch "$arch"
  if [[ "$SIGNED" == true ]]; then
    codesign --verify --strict --deep --verbose=2 "$bundle"
    xcrun stapler validate "$bundle"
    syspolicy_check distribution "$bundle"
  fi
}
for variant in arm64 x64; do
  arch="$variant"
  if [[ "$variant" == x64 ]]; then arch=x86_64; fi
  prefix="desktop/artifacts/Al-Muslim-$(node -p 'require("./package.json").version')-mac-$variant"
  ditto -x -k "$prefix.zip" "$stage/zip-$arch"
  check_bundle "$stage/zip-$arch/Al-Muslim.app" "$arch"
  if [[ "$SIGNED" == true ]]; then
    codesign --verify --verbose=2 "$prefix.dmg"
    xcrun stapler validate "$prefix.dmg"
    spctl --assess -t open -vv --context context:primary-signature "$prefix.dmg"
  fi
  mount="$stage/mount-$arch"
  hdiutil attach -readonly -nobrowse -mountpoint "$mount" "$prefix.dmg"
  trap 'hdiutil detach "$mount"' EXIT
  app="$stage/dmg-$arch/Al-Muslim.app"
  mkdir "$stage/dmg-$arch"
  ditto "$mount/Al-Muslim.app" "$app"
  hdiutil detach "$mount"
  trap - EXIT
  check_bundle "$app" "$arch"
  cmp "$stage/zip-$arch/Al-Muslim.app/Contents/Resources/app.asar" "$app/Contents/Resources/app.asar"
  if [[ "$(uname -m)" == "$arch" ]]; then
    "$app/Contents/MacOS/Al-Muslim" &
    pid=$!
    sleep 8
    kill -0 "$pid"
    ps -axww -o ppid=,command= | awk -v p="$pid" '$1==p && /--type=renderer/ {seen=1} END {exit !seen}'
    kill -TERM "$pid"
    wait "$pid" || test "$?" -eq 143
    echo "Launched DMG copy on $arch and observed its renderer."
  fi
done
