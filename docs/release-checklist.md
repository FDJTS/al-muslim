# Release checklist for v3.0.0-rc.1

**Scope of approval on 19 December 2026.** The owner approved the merge into main, publishing the 3.0.0-rc.1 prerelease and updating Pages once tests pass. Stable publication, store submission and later promotions require separate approval. The RC workflow stages the packages without publishing. The separate tag-only workflow skips the existing RC1 draft.

## Review bundle

The [candidate workflow](../.github/workflows/android.yml) starts on pushes to `development/v3.0.0-rc.1`. It reuses the web checks and the desktop build matrix. The Android signing job accepts the owner's push to that exact ref in `fut0r/al-muslim` and matching owner reruns. It also requires approval when configured in the protected environment. No checkout, npm commands or Gradle tasks run in the job that handles the keystore. Both Android packages must match the original signing certificate.

After the emulator upgrade, web tests and desktop builds succeed, download the `al-muslim-v3.0.0-rc.1-draft` artifact from that run. Confirm the commit in `notes.md`. Run `sha256sum --check --strict SHA256SUMS` inside `release/` and compare the provenance against that workflow and commit. The directory contains the signed APK and AAB, eight desktop packages, four npm inventories and the checksum list. Desktop packages are for prerelease testing and lack trusted distribution signatures. The unsigned F-Droid build, isolated debug APK and screenshots stay in separate Actions artifacts.

To keep large packages on GitHub, run [Attach verified preview packages](../.github/workflows/stage-preview.yml) from main with the build run and owner-created draft IDs. The run verifies the attestation for SHA256SUMS, checks the exact file list, uploads missing files and compares remote digests. Existing files are never overwritten. Publication is separate.

For the owner's GitHub draft, select the exact build commit and mark it as a pre-release. Use `notes.md` as the description and the files in `release/` as individual assets. Keep the draft private. Replace unsigned desktop packages with reviewed signed builds and regenerate checksums before considering public distribution. Check for an existing draft before creating a version tag.

## Before starting a build

- [ ] Review the candidate diff, confirm a clean working tree and account for all migration and content changes. Match `package.json`, the npm lockfile, the release notes filename, Gradle name and code, Xcode marketing and build numbers, installer metadata and website labels.
- [ ] Protect main, the candidate branch, release tags and the `android-signing`, `desktop-signing` and `github-pages` environments. Require named reviewers and prevent self-approval. Limit signing to reviewed version tags and the exact Android candidate branch above for this review. Restrict Pages to main. A workflow file alone cannot enforce repository settings.
- [ ] Use a clean checkout with Node 24.20.0. Run `npm ci`, `node scripts/build-notices.mjs --check`, `npm run check`, `npm run desktop:test`, `npm run build`, `npm run site`, `npm run test:web` and `node scripts/test-site.mjs`. Install the matching Playwright Chromium and its system libraries before browser tests. Save logs, screenshots and JUnit reports.
- [ ] Verify the Quran and religious source notices, fonts, audio permissions, pinned action commits and Gradle wrapper checksums. Review `npm audit --package-lock-only`, CodeQL, Dependabot and native dependencies. Resolve confirmed high or critical findings before release. Repeat the privacy and external traffic checks against the final artifacts.
- [ ] Review CI results for commit `4f5de945f24ef133a0b0d445fa34fe2536a4b039` as the 2.1.0 migration source. Confirm that upgrading and restoring at the same web origin preserves actual reading state, bookmarks, location, settings and adhkar progress. Validate encrypted and damaged backups and storage limits.

## Packages and signatures

- [ ] Run [Android](../.github/workflows/android.yml) manually before tagging. Inspect the debug and F-Droid artifacts, JUnit reports, API 35 screenshots and current manual test gaps in the [mobile guide](native.md). Debug builds are for isolated test profiles only.
- [ ] Make sure the protected environment contains the original `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. No signing secrets are provided to the npm or Gradle build. The signing job checks APK and AAB against the 2.1.0 certificate. Missing credentials or a signer mismatch must fail the job. Never replace that key for an update.
- [ ] On an authorized matching tag, require signed upgrade evidence from the emulator and run the separate physical-device data preservation test. The CI smoke checks package replacement and process startup only. A successful test must not be treated as an automatic release decision.
- [ ] Run [Desktop](../.github/workflows/desktop.yml) unsigned first. Check real Windows, macOS and Linux screenshots and launch results. Test installations, uninstalls, permissions, tray, widgets, media keys, accessibility, DPI, multiple monitors and idle power. Confirm the Windows installer and both DMG architectures work on their actual targets.
- [ ] For a reviewed tag, configure `DESKTOP_UPDATE_PUBLIC_KEY` and the protected `DESKTOP_UPDATE_SIGNING_KEY` as described in the [desktop guide](desktop.md). Configure Authenticode `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`. For Apple use `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_TEAM_ID` and `APPLE_APP_SPECIFIC_PASSWORD`. Verify OS signatures, notarization and stapling. Require each installer, its detached signature and its checksum together in the same draft.
- [ ] Run [iOS simulator](../.github/workflows/ios.yml). Validate Xcode, a real device, restricted permissions, background media, notifications, native file exports and the combined privacy report. Archive or submit through approved Apple accounts only after signing is configured. Verify managed update behavior on every store build.
- [ ] Run the F-Droid build and scans in an F-Droid environment. Check the [metadata](../fdroid/metadata/io.github.fut0r.almuslim.yml) against the real tag, compatible Node and Java toolchain, downloadable dependencies, source licenses and scanner findings. Do not claim listing or compatibility before testing.

## Review and delivery

- [ ] Compare all binaries with SHA-256 checksums and [GitHub attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations) where supported. For example, use `gh attestation verify FILE --repo fut0r/al-muslim` for each uploaded subject. Private repositories require appropriate support and `ENABLE_ATTESTATIONS=true`. Verify platform signatures separately.
- [ ] Inspect the CycloneDX files and their scope. Android emits an npm production lock inventory. Desktop emits an npm build inventory including development tools. These inventories do not enumerate all bundled Chromium, native Maven or Swift dependencies. Resolve missing native inventories before making complete supply-chain claims.
- [ ] Verify real filenames, file sizes, architecture, system requirements, download links, localized release notes, screenshots, known issues and install steps. Verify the Pages build under a preview origin, remove private test data, and confirm GitHub Pages uses Actions rather than direct branch publication.
- [ ] Obtain and record final human review for the exact commit, artifacts and deployment. Pages requires a manual workflow dispatch from main with approval checked. The Android draft must remain unpublished until separately approved. A stable release requires a new, higher Android code and a fresh round of tests and approval.

## Rollback and follow-up

1. Freeze publication and withdraw affected download links. Preserve the signed installers, checksums, failing test logs and compatible backups.
2. Restore a reviewed previous website build and its service worker at the same origin. Verify the snapshot before restoration. Do not clear browser data, uninstall a mobile app or overwrite a local profile as a rollback shortcut.
3. Android may prohibit a downgrade. Ship a reviewed forward fix with a higher version code and the original key. Keep the existing data schema readable until restoration succeeds. On desktop use the previous verified package where one exists.
4. Review issue reports, [weekly security checks](../.github/workflows/security.yml) and Dependabot updates. Reproduce privately, add a regression test and prepare an independently reviewed patch release. No usage telemetry is required. These workflows operate only after being merged and enabled in the repository.

The workflow policy follows [GitHub's secure use reference](https://docs.github.com/en/actions/reference/security/secure-use). Review new action SHAs against upstream before accepting dependency updates.
