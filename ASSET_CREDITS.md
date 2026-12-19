# Al-Muslim visual and audio credits

## Original work

Al-Muslim contributors, GPL-3.0-only. These sources were created for the project. All three symbol studies are in [`brand/concepts/`](brand/concepts/). The selection applies to the symbol only. Publication remains subject to a separate review.

| Files | Contents |
| --- | --- |
| `public/logo-mark.svg`, `brand/wordmark-ar.svg`, `brand/wordmark-en.svg` | Arabic mīm monogram selected by the owner, with hand-drawn geometric lettering |
| `scripts/artwork.mjs`, `public/art/*.svg`, `public/art/mobile/*.svg` | Seven architecture and landscape scenes, seven small-screen compositions and thirteen section illustrations |
| `scripts/generate-icons.mjs`, `scripts/assets/`, `brand/`, `public/icons/`, `public/favicon.svg`, `public/logo.svg` | Derived lockups, social and release artwork, desktop icons, tray assets and web exports |
| Android launcher, notification and splash drawables, iOS AppIcon and Splash catalogues | Platform sizes exported from the same geometry |
| `screenshots/` | Views of the running app and website. See the capture environment in the file paths. Web views at phone widths are browser captures. Embedded text, icons and fonts retain their respective terms. |

Noor was a reference for grouping features and explaining platform availability. Its assets, code and screenshots are excluded.

## Device previews

The project owner supplied the two device images in `site/devices/` for the website. Their original rights and trademarks remain with their respective owners. The displays are real browser captures of Al-Muslim, in Arabic and English, made with `node scripts/capture-devices.mjs` after the web build. The frames illustrate screen sizes and do not indicate native app store availability or endorsement.

## Third-party visual assets

| Material | Creator and source | Terms and use |
| --- | --- | --- |
| IBM Plex Sans, IBM Plex Sans Arabic | [IBM Corp.](https://github.com/IBM/plex), 2019 | SIL OFL 1.1, local WOFF2 subsets at weights 400, 500 and 600 for the app and website |
| Amiri Quran | [Amiri Project Authors](https://github.com/aliftype/amiri), 2010–2022 | SIL OFL 1.1, local Arabic WOFF2 for Quranic text |
| Lucide | [Lucide Icons and Contributors](https://lucide.dev/license), including Feather derivatives by Cole Bemis | ISC and MIT as identified in the package. React components and static SVG rendering with size, colour and stroke adjustments |

The typefaces are distributed through [Fontsource](https://fontsource.org). Their binaries are unmodified. The site includes the IBM Plex and Lucide licences in its assets. Full dependency terms accompany the app at `legal/third-party.txt`.

## Audio and content

The former adhan recording was attributed to Mishary Rashid Alafasy via [AlAdhan](https://aladhan.com/). No redistribution grant was supplied. The recording is excluded from v3 builds. User-selected sounds remain local.

See [DATA_SOURCES.md](DATA_SOURCES.md) for the reciters, provider, Quran, tafsir, adhkar, data sources and unresolved distribution questions. No recording is licensed under the project's code licence by implication.
