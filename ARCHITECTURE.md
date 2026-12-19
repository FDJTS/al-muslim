# Al-Muslim 3.0 architecture

The candidate builds on [the 2.1.0 inventory](docs/baseline.md). The same validated stores and local religious data are used by the PWA, Capacitor and Electron. A separate static site generator embeds the built app under `/app/`.

## Boundaries

| Path | Responsibility |
| --- | --- |
| `src/main.tsx`, `src/app/` | Startup, error categories, web-only service worker, hash router, lazy routes, background tasks and desktop bridge |
| `src/domain/` | Civil dates and zones, Hijri conversion, calculation methods, event ordering, notification planning, Qiblah, verse ordinals, search and playback rules |
| `src/data/`, `public/data/` | Attribution, indices, original text, timing files and cities. See [provenance and verification](DATA_SOURCES.md). |
| `src/services/`, `src/hooks/` | File reads, permission decisions, sensor lifetime, playback, alerts, widget payloads, backup and diagnostics |
| `src/stores/` | Sanitised local state subscribed to by React. No remote account. |
| `src/components/`, `src/pages/`, `src/theme/` | Shared navigation shell, player, study panel, preferences, responsive layouts and tokens |
| `desktop/`, `src/desktop/` | Main and preload processes, IPC contracts, window state, widgets, notification timers and update verification |
| `android/`, `ios/`, `fdroid/` | Platform projects, native local notification and file bridges, Android widgets, candidate distribution metadata |
| `brand/`, `site/`, `scripts/` | Logo studies, vector exports, static templates, data generators, verification and real browser captures |

### Persistence

Every persistent store imports `storage.ts`, which calls `prepareUpgrade` before any initial read. On first use it preserves raw values, including unknown fields, in `al-muslim:before-v3` when an existing profile is present. It sets schema 3 only after a successful snapshot. A blocked write falls back to session changes. The legacy backup lives on the same device and origin. Keep an independent export before any destructive operation.

Portable exports use five allowed sections. The journal includes plans, saves for travel, goals, history, favourites and listening queue. During a confirmed restore, previous values for affected sections are recorded at `al-muslim:pending-restore`. On failure the app tries to restore them immediately. On the next start a valid pending record is replayed before normal reads. A restored profile is reloaded. This approach cannot provide cross-tab database transactions. Close other tabs before importing.

### Calculation and delivery

The location's civil day, method, madhab and individual offsets produce six absolute times. Sunrise is a marker. A Friday sermon requires local information. Separate optional advance reminders use distinct IDs. The renderer submits fresh schedules on settings changes, resume and periodic refresh. Native systems own their alert queues. The web page must stay running. A successful schedule submission does not prove that sound played. See [platform differences](docs/platform-support.md).

### Reading and listening

Reader position, a manually confirmed read range and a khatma log are distinct. Search normalisation leaves display strings untouched. The reader loads one surah or commentary on demand. Full-text search constructs a local index on demand. A player provider survives route changes, reads per-reciter timings and passes media actions through the platform adapter. Locked or suspended devices require physical interruption testing.

### Review order

Review the [baseline](docs/baseline.md) and [design](DESIGN_SYSTEM.md), then domain and storage tests, screen changes, native bridges, desktop policy, website, packaging and [release checks](docs/qa-matrix.md). The implementation is on a development branch. No release promotion is implied by the branch version.
