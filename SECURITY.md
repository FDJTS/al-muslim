# Security and privacy

Report suspected vulnerabilities through [GitHub private vulnerability reporting](https://github.com/fut0r/al-muslim/security/advisories/new). Include affected version, operating system, reproduction steps on a disposable profile, impact and a minimal sanitised example. Keep personal backups, credentials, coordinates, recitation history and signing material private. For non-sensitive text corrections use Sources & privacy in the app and cite the original source.

The public release line and this local 3.0.0-rc.1 candidate have different test coverage. Verify the exact artefact before reporting an issue. A release requires the [owner's publication review](docs/release-checklist.md).

## Device data

- The app keeps preferences, location, Quran state, adhkar progress and the journal under the current profile. They are readable to that profile. Local logs retain at most 50 timestamps and recognised categories. They are exported manually. No automatic upload exists.
- Website assets, prayer calculations and city lookup are local after the first successful cache. A selected sound uses Cache Storage where supported. Native schedulers, OS notifications, desktop window preferences and widgets have separate state. People who can see the device or notification centre may see this information.
- GPS is optional. OS location services may use a network. Live compass readings require compatible hardware. Android requests user-granted exact alarm access where supported and uses system channel settings. Battery restrictions or suspension may delay delivery.
- Export only what is required. A plain export exposes its contents. Its SHA-256 checksum detects corruption, and anyone who can edit the file can recompute it. Optional password encryption uses Web Crypto, PBKDF2-HMAC-SHA-256 with 600,000 iterations and fresh 16-byte salt, and AES-256-GCM with a fresh 12-byte IV. There is no password reset service. Choose a long unique passphrase.
- Imports are limited to 8 MB at the browser file picker, check schema, digest and allowed sections, validate records and require confirmation. A local journal records previous values during restore. Authentication cannot establish that a shared backup came from the claimed person. Import trusted files only.
- A full reset clears the app's own profile sections, local snapshot, log and selected sound. Remove separately exported files, widget instances and OS notification history yourself when disposing of a device. Browser eviction, clearing data or uninstalling can remove the snapshot.

## Connections

| Trigger | Destination and information |
| --- | --- |
| Installation, web reload, web update | Same web origin for assets and service worker. Hosting services can see normal request metadata. |
| Starting or continuing playback | HTTPS audio from `cdn.mp3quran.net`. The requested track and network address are visible to that service. |
| Opt-in direct desktop update check and confirmed download | GitHub Releases API, GitHub and restricted HTTPS release asset hosts. Checks require a provisioned public key. Store or package-manager builds follow their distribution channel. |
| Opening a source link or reporting an issue | The selected external destination in the system browser. The user decides what to submit. |

No analytics, advertising or account backend is used. A network test of one session cannot establish the behaviour of every OS, provider or future deployment. The [QA matrix](docs/qa-matrix.md) describes coverage.

## Trust boundaries

The desktop app uses a restricted local protocol, sandboxed renderers, isolated preload bridges, validated IPC and restricted external navigation. [The desktop guide](docs/desktop.md) specifies update signature verification, release file naming and key rotation. SHA-256 alone does not authenticate an installer. OS signing and notarisation are separate release steps.

Use a clean build path without braces, keep secrets outside the tree, and inspect the packaged file inventory. The [glob advisory](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) affects legacy packaging dependencies. Recheck the complete audit on a reviewed upgrade. Keep external actions pinned to verified commit SHAs, use least privilege and require protected approvals for signing jobs. See [GitHub's secure use reference](https://docs.github.com/en/actions/reference/security/secure-use) and [artifact attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations).

Serve the web app over HTTPS with the supplied CSP. Set `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `frame-ancestors 'none'` in an HTTP CSP header, and restrict geolocation and motion sensors to the app origin. Keep the app and worker paths stable during upgrades. Test headers on the deployed host before making privacy claims.
