# Al-Muslim identity and website review

The owner selected **C, the Arabic mīm (م)** after reviewing three original drawings. This selects the symbol for Al-Muslim. The release and merge still require separate human approval.

![Three studies with large, reverse and small-size samples](../brand/concepts/review.png)

| Study | Visual idea | Review at 16–48 px |
| --- | --- | --- |
| [A](../brand/concepts/mihrab.svg) | A geometric mihrab | Recognisable arch with a symmetrical outline |
| [B](../brand/concepts/horizon.svg) | Direction and horizon | Angular silhouette and horizontal base |
| [C](../brand/concepts/meem.svg) | Single Arabic letter | The curved counter and descending stroke identify the letter in one colour |

The comparison is a visual check within this set. No trademark search or legal clearance is implied. [Credits and licences](../ASSET_CREDITS.md) describe the original artwork and third-party material.

## Rebuild the assets

Run these commands from a checkout with the lockfile dependencies installed.

```sh
npm run icons
node scripts/test-artwork.mjs --sheet
```

Edit [the selected master](../brand/concepts/meem.svg), the two wordmarks and [the illustration source](../scripts/artwork.mjs). The generator writes the approved symbol, bilingual lockups, website favicon, monochrome, maskable and PWA exports, Android drawables and launcher icons, iOS AppIcon and splash, PNGs, Windows ICO, macOS ICNS, tray sizes and release previews. The GitHub and release banners contain path lettering and take the version from the package when needed. The concept sheet uses system fonts for its review labels. The app and website use local IBM Plex Sans and IBM Plex Sans Arabic at 400, 500 and 600. Quran text uses Amiri Quran.

The small-icon test verifies light foreground coverage at 16, 24, 32 and 48 pixels. At 512 pixels the furthest measured light pixel in the PWA maskable icon was 199.56 px from the centre, within the 204.8 px safe radius. Actual launcher masks, the macOS menu bar and device splash behaviour still need native checks.

## Prayer illustrations

The left half carries white text in English. Use the mirrored art for Arabic. The 756 × 420 mobile scene moves the subject without stretching it. The following measurements use opaque white against every pixel in the left half of the unscaled SVG. The lowest ratio is reported for each drawing. Check text, transparent controls, cropping and zoom separately in the running app.

![Seven original scenes in desktop and mobile compositions](../brand/scenes.png)

| Scene, from top to bottom | Subject | 1440 × 420 | 756 × 420 |
| --- | --- | ---: | ---: |
| Fajr | Aqueduct before dawn | 8.81:1 | 8.81:1 |
| Sunrise | Boat by a palm-lined quay | 6.95:1 | 7.23:1 |
| Dhuhr | Tiled tower in the midday sun | 6.67:1 | 6.60:1 |
| Asr | Shadows in a terracotta arcade | 7.56:1 | 7.19:1 |
| Maghrib | Sunset glow past a fort | 9.12:1 | 7.70:1 |
| Isha | Moonlit portico by the water | 9.95:1 | 10.09:1 |
| Friday | Carved doors and tilework | 7.83:1 | 7.84:1 |

## Website capture procedure

Use screenshots of the running application. A 390 px browser capture is labelled as mobile web. The light desktop preview comes from Windows. Dark previews come from the web app. Desktop widgets are captured on Windows. Install pages describe the status of each build and separately identify the previous Android release.

After refreshing the Windows and web screenshots and running `node scripts/review.mjs`, select the reviewed WebP images and build the site. The selection script preserves the original files byte for byte in `screenshots/web/`. A normal CI build uses those files directly.

```sh
node scripts/site-captures.mjs
npm run site
node scripts/test-site.mjs --capture
```

Use `--preview` instead of `--capture` to review full-length images in `test-results/site/` without updating the website screenshots. The four local routes are `/`, `/ar/`, `/download/` and `/ar/download/`. The built web app is under `/app/`.

| Website | English | العربية |
| --- | --- | --- |
| Desktop | [Light](../screenshots/site/desktop-en.png) · [Dark](../screenshots/site/desktop-en-dark.png) | [فاتح](../screenshots/site/desktop-ar.png) · [داكن](../screenshots/site/desktop-ar-dark.png) |
| Mobile | [Light](../screenshots/site/mobile-en.png) · [Dark](../screenshots/site/mobile-en-dark.png) | [فاتح](../screenshots/site/mobile-ar.png) · [داكن](../screenshots/site/mobile-ar-dark.png) |
| Desktop downloads | [Light](../screenshots/site/desktop-en-download.png) · [Dark](../screenshots/site/desktop-en-download-dark.png) | [فاتح](../screenshots/site/desktop-ar-download.png) · [داكن](../screenshots/site/desktop-ar-download-dark.png) |
| Mobile downloads | [Light](../screenshots/site/mobile-en-download.png) · [Dark](../screenshots/site/mobile-en-download-dark.png) | [فاتح](../screenshots/site/mobile-ar-download.png) · [داكن](../screenshots/site/mobile-ar-download-dark.png) |

### Local results on 19 December 2026

Chromium 161.0.8219.4 passed 64 route, colour and viewport combinations. The viewport sizes were 320 × 568, 360 × 800, 390 × 844, 430 × 932, 768 × 1024, 1024 × 600, 1366 × 768 and 1920 × 1080. The script checked for horizontal overflow, asset decoding, live local links and anchors, language, direction, screenshot theme, local fonts and outbound requests. No automatic external requests or page errors were observed. It exercised disclosure controls with the keyboard at 320 and 1366 px. The 16 axe-core 4.14.1 scans at 390 and 1366 px reported no violations for the configured WCAG A and AA rules. Manual keyboard and screen-reader testing across platforms remains necessary.

One Lighthouse 13.9.0 mobile run per landing page used a local HTTP server with cache disabled. These measurements describe that run only.

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | Transfer |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| English | 100 | 100 | 100 | 92 | 1.7 s | 0 | 288 KiB |
| Arabic | 97 | 100 | 100 | 92 | 1.7 s | 0 | 379 KiB |

Lighthouse reported a CSP violation while attempting to fetch `robots.txt` through the document. The separate HTTP crawler checks returned 200 for both `robots.txt` and `sitemap.xml` and verified all four canonical URLs. The strict CSP remains enabled. Lighthouse's separate agentic browsing score was 50 on both pages. It flagged `llms.txt` and the ARD schema. Production hosting, edge caching, external destinations and search indexing remain unverified.
