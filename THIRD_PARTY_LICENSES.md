# Third-party licences

Al-Muslim's code is GPL-3.0-only. Its dependency licences and content terms remain in force. Keep the [notice](NOTICE), [full licence texts](public/legal/third-party.txt), data notices and source for the exact build together when redistributing the application.

## Reproduce the inventory

Run these commands from the project root with the committed lockfile.

```sh
npm ci
node scripts/build-notices.mjs
node scripts/build-notices.mjs --check
```

[The lock inventory](docs/npm-licenses.txt) lists packages by name, version, declared licence and scope. The generator checks installed versions against the lock and fails if a runtime package lacks its licence metadata or notice file. It groups identical notice texts to reduce size. Regenerate and review both files whenever dependencies change.

The offline text includes the production npm dependency tree and selected runtime code included by the desktop and PWA builders. An entry in this conservative inventory does not establish that a particular binary contains that code. Build and testing dependencies can have different licences. Inspect the actual artifact and its SBOM before shipping.

## Runtime groups

| Component | Declared terms | Release handling |
| --- | --- | --- |
| React, React DOM, React Router and associated runtime packages | MIT and package-specific notices | Retain upstream copyright and permission notices |
| Capacitor Android, iOS, core, splash screen and keep-awake | MIT | Preserve plugin notices and inspect separate native dependencies |
| Adhan by Batoul Apps | MIT | Keep the copyright statement |
| Geomagnetism by Brandon Reavis | Apache-2.0 | Retain the licence and applicable notices |
| Lucide React and included Feather artwork | ISC and MIT | Both notices accompany the app and site |
| IBM Plex Sans, IBM Plex Sans Arabic, Amiri Quran | SIL OFL 1.1 | Keep the typefaces under their own terms |
| Workbox and generated PWA client code | MIT and dependency notices | Include runtime module notices in the web distribution |
| Electron | MIT plus separate third-party terms | Retain the Electron and Chromium licence files in the final native packages |

The generator covers npm metadata. Android Gradle dependencies, Apple frameworks and Swift packages, OS components, Chromium and bundled native binaries require their own artifact-level inspection. Verify artefact licences, modifications and corresponding source obligations before public release.

## Data and media

[Data provenance](DATA_SOURCES.md) and [asset credits](ASSET_CREDITS.md) record separate terms. Full rights review of existing religious content and timing data remains open. The owner confirmed distribution permission for both Al-Mukhtasar editions in this preview. See DATA_SOURCES.md before reusing them. The GPL on application code does not resolve these questions.
