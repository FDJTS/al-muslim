# Release checklist for 3.0.0

[Version 3.0.0](https://github.com/fut0r/al-muslim/releases/tag/v3.0.0) ships with the original Android certificate. The desktop packages lack trusted distribution signatures and Apple notarization. In-app update checking is disabled. See the [final run results](stable-3.0.0.md) and [follow-up work](remaining.md). The checklist below covers a future signed build. Store submissions are separate.

## Before signing

- [ ] Review a clean checkout of `release/3.0.0`. Match the package, lockfile, [notes](../release-notes/v3.0.0.md), native projects and installer metadata. Confirm mobile build 3000099 exceeds the preview’s 3000001. Keep public download links on published versions.
- [ ] Protect main, release branches, tags and the signing and Pages environments. Check allowed refs, reviewers and self-approval settings in GitHub. Keep credentials out of source, chat and logs.
- [ ] With Node 24.20.0 and npm 11.19.0, run `npm ci` and the [documented checks](../README.md#development) including desktop, production browsers and site. Retain logs, screenshots and JUnit results. Review pinned actions, Gradle wrapper hashes, dependency audits, CodeQL and Dependabot. Resolve confirmed high or critical findings and document remaining risks.
- [ ] Check [content and licence records](../DATA_SOURCES.md), fonts, audio and generated notices. Keep the owner’s confirmation for Arabic and English Al-Mukhtasar with the release records and check the grant covers the final packages. Repeat privacy and traffic checks on the final artifacts.
- [ ] Verify the [web migration and rollback](web-upgrade.md) at the same origin using 2.1.0 (`4f5de945f24ef133a0b0d445fa34fe2536a4b039`) and the preview. Compare reading state, bookmarks, city, settings and adhkar progress. Exercise encrypted backups, damaged input and storage limits.

## Packages and signatures

- [ ] Review [Android CI](../.github/workflows/android.yml). An owner push to `release/3.0.0` can sign review artifacts without publishing. Use the original keystore and credentials only in `android-signing`. Verify both APK and AAB against the 2.1.0 certificate. Reject a different signer.
- [ ] Inspect the two independent Android 15 upgrades from 2.1.0 and 3.0.0-rc.1. Confirm the retained UID, first install time and notification grant. Follow the [device plan](native.md) to check private data, restoration, sensors, background alerts, widgets, media and battery use on hardware.
- [ ] Review the unsigned [desktop matrix](../.github/workflows/desktop.yml) first. Test the Windows installer, preview upgrade and removal, both Mac architectures and all three Linux formats. Check tray, widgets, media keys, accessibility, DPI, multiple monitors, memory and power.
- [ ] Follow the [signing guide in Arabic](signing.ar.md) and [desktop guide](desktop.md). The owner runs Desktop with `sign=true` on the reviewed release branch or matching version tag. Check timestamped Authenticode, Developer ID, notarization and stapling. Verify each detached update signature and checksum with the intended public key. Test direct updates and package-manager behavior.
- [ ] For F-Droid, check the unsigned binary scan, [metadata](../fdroid/metadata/io.github.fut0r.almuslim.yml), source scans and a reproducible F-Droid build before claiming compatibility. For iOS, review [simulator evidence](../.github/workflows/ios.yml), test signing, App Group, WidgetKit, permissions and exports on hardware and check the combined privacy report. Verify managed updates on store builds.

## Review and delivery of a signed build

The following procedure requires signed desktop packages and cannot assemble the unsigned desktop files from the public release. Use the same reviewed commit for the signed Desktop run and the Android run. Verify the GitHub attestations, workflow identities, source revision and native signing identities before extraction. Keep the four unzipped artifact directories in an otherwise empty input directory named `verified`. Preserve their names `desktop-windows-2025`, `desktop-macos-26`, `desktop-ubuntu-24.04` and `al-muslim-android-signed`. Set `DESKTOP_UPDATE_PUBLIC_KEY` from the owner's trusted SPKI value. Run from a clean checkout.

```sh
npm run desktop:compile
node --test scripts/test-assemble-release.mjs
node scripts/assemble-release.mjs verified release-3.0.0
(cd release-3.0.0 && sha256sum --check --strict SHA256SUMS)
```

The [offline assembler](../scripts/assemble-release.mjs) checks all four input inventories, manifests, installer sidecars and Ed25519 signatures. It refuses an existing output or unexpected entries. The new manifest covers 30 files and supersedes the Android-only checksum list in the private draft. Review it before attaching it. Assembly does not publish, verify native signing chains or create a new GitHub attestation for the combined manifest.

- [ ] For a follow-up release, update version-specific checks and verify the Android workflow’s draft under a new tag. The [preview staging workflow](../.github/workflows/stage-preview.yml) is specific to RC1. Collect signed desktop outputs separately. Keep every package with its checksum, applicable signature and inventory.
- [ ] Check each SHA-256 manifest with `sha256sum --check --strict MANIFEST`. For files with [artifact attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations), run `gh attestation verify FILE --repo fut0r/al-muslim` and inspect the workflow and commit. Review CycloneDX scope. Android covers production npm dependencies and desktop includes npm build tools. These inventories omit parts of Chromium, Maven and Swift.
- [ ] Check filenames, sizes, architecture, requirements, bilingual notes, screenshots, known issues and install steps. Inspect the website preview for private data and check links against the actual files.
- [ ] Record final human approval of the exact commit and artifacts before publishing. Verify public digests and downloads before changing site links. Deploy [Pages](../.github/workflows/pages.yml) manually from main with approval checked, then verify the live site, service worker and security headers.

## Rollback and follow-up

1. Freeze publication and withdraw affected download links. Preserve the signed installers, checksums, failing test logs and compatible backups.
2. Restore a reviewed previous website build and its service worker at the same origin. Verify the snapshot before restoration. Do not clear browser data, uninstall a mobile app or overwrite a local profile as a rollback shortcut.
3. Android may prohibit a downgrade. Ship a reviewed forward fix with a higher version code and the original key. Keep the existing data schema readable until restoration succeeds. On desktop use the previous verified package where one exists.
4. Review issue reports, [weekly security checks](../.github/workflows/security.yml) and Dependabot updates. Reproduce privately, add a regression test and prepare an independently reviewed patch release. No usage telemetry is required. Keep the review workflows enabled on the default branch.

The workflow policy follows [GitHub's secure use reference](https://docs.github.com/en/actions/reference/security/secure-use). Review new action SHAs against upstream before accepting dependency updates.
