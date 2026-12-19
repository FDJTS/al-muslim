# Al-Muslim design system

The original [mīm mark](public/logo.svg) is the approved symbol. Its counter and downstroke remain recognisable in one colour. Use the [export catalogue](docs/brand.md) for adaptive masks, tray icons and small formats. The seven prayer compositions use separate phone crops. Keep the scene secondary to the date, city, next obligatory prayer, local time and countdown.

## Tokens and layout

[Shared CSS](src/theme/design.css) sets direction-aware layout, control states and surface colours. [Font declarations](src/theme/fonts.css) serve IBM Plex Sans and IBM Plex Sans Arabic in regular, medium and semibold. Amiri Quran handles the Quran script. No letter tracking on Arabic headings. UI text is normally 14–16 px, the reading scale is adjustable, and the largest sizes are reserved for prayer time and chapter text.

| Role | Light | Dark |
| --- | --- | --- |
| Primary | #205747 | #92C4A9 |
| Background | #F5F6F3 | #111613 |
| Surface | #FFFFFF | #1A211D |
| Border | #DFE4DF | #303B34 |
| Text | #17241E | #E9EDE9 |

Light is the initial choice. System follows the OS. AMOLED uses a black canvas. Parchment is opt-in. Forest and Clay provide accent choices. Brass marks small details. Space steps are 4, 8, 12, 16, 24, 32 and 48 px. Control and panel radii are 7 and 12 px. Use borders for structure, shadow for floating surfaces, and reserve the wider rounded silhouette for the prayer scene.

- At 851 px and up a collapsible rail separates daily, personal and settings destinations. At 1024 × 600 a tighter wordmark, gutters and link rhythm preserve the readable time. System window controls remain native on desktop.
- At 850 px and below the compact bar and five destinations occupy safe areas. Keep the mini-player above the dock and leave scroll clearance. Overlay dialogs fit the available height. Reader study actions use a sheet at narrow widths.
- [Page primitives](src/components/Page.tsx) wrap labelled native controls, switches, segmented choices and modal dialogs. Support keyboard selection, Escape, focus visibility, reduced motion, errors and disabled states. Aim for at least 36 px desktop controls and 44 px touch targets. Verify small icons, switches and text links individually.
- The prayer illustration follows the current period. Friday and Ramadan labels do not establish a mosque's service time or local sighting. Never mirror the compass bearing or reverse the direction of an audio seek bar.
- Avoid empty decoration. Empty collections offer a relevant action. Confirm destructive resets and deletions. Save reading progress only when the user confirms reading.

## Review

Run `npm run build`, `npm run review` and open `screenshots/review/index.html`. Review both languages, especially text wrapping, numerical order, keyboard focus, the study sheet and bottom clearance. `npm run test:reader` checks interactive reading states. `node scripts/test-artwork.mjs` checks the SVGs and icon exports. The [QA matrix](docs/qa-matrix.md) distinguishes automated coverage from human acceptance.
