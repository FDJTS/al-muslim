# Rehearsing the 2.1.0 web upgrade

Use disposable profiles. The test serves two real production builds on the same loopback origin under `/app/`. Create the old build in a separate directory using commit `4f5de945f24ef133a0b0d445fa34fe2536a4b039`, its own package lock, `npm ci --ignore-scripts` and `npx --no-install vite build`. The candidate uses its own clean `npm ci` and `npm run build`. Install the locked Playwright Chromium browser.

```sh
node scripts/test-upgrade.mjs /path/to/2.1.0/dist dist
```

1. The script uses the original onboarding UI and bundled Cairo result. It increments a morning count, opens Al-Ikhlas, saves the second ayah and waits for the old reading position, read ranges and service worker to persist.
2. It switches the host to the new files and checks worker activation, the candidate JS entry, the untouched old sections and the initial snapshot. Then it reloads offline and reads the cached surah, both commentary languages and the local licence file.
3. It removes the saved bookmark, cancels recovery and verifies the change remains. It then accepts recovery and compares all original sections byte for byte, including missing values. A subsequent UI check locates the restored bookmark in its list.
4. Five fresh profile runs per build measure the welcome view. The bundle total is the sum of the JS files on disk, including lazy routes. It is different from initial transferred bytes.

## Recovery

Keep a separate encrypted backup. Close all tabs except the restoring tab. On the candidate select Settings → Privacy & data → Restore 2.1.0 snapshot and verify the city, reading ranges, bookmarks and counts. Restoring this snapshot replaces the five app sections, including any newer journal data. Export that data before recovery. The snapshot cannot survive clearing the origin.

Keep the app URL, web storage origin, service worker scope and Android identifier stable. Deploy verified earlier static assets together with their matching worker if a rollback is approved. Retain the old hashed assets during deployment so older tabs can finish loading. Test multiple live tabs, suspended browsers, eviction and any pre-2.1.0 layouts separately. The test covers a controlled transition. Other races between multiple browser instances remain possible. An encrypted v3 export requires a compatible v3 reader. Never assume the old app can import it.
