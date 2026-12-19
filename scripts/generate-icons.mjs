// Editable originals: brand/concepts/*.svg and brand/wordmark-*.svg.
// Keep every platform's export tied to one drawing (npm run icons).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { landscapes, compactLandscapes, illustrations, posterScene } from './artwork.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const output = (path, data) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
};
const svg = (w, h, drawing) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n${drawing}\n</svg>\n`;
const contents = s => s.trim().replace(/^<svg [^>]+>|<\/svg>$/g, '').trim();
const forest = '#205747', gold = '#D2E4DC', cream = '#FFFFFF';
// The owner selected C. Keep alternatives out of distributed web assets.
const concepts = [
  ['mihrab', 'Geometric mihrab', 'المحراب الهندسي'],
  ['horizon', 'Direction &amp; horizon', 'الاتجاه والأفق'],
  ['meem', 'Mīm monogram', 'حرف الميم'],
];
const selected = 'meem';
const source = name => contents(read(`brand/concepts/${name}.svg`));
const mark = source(selected);
output('public/logo-mark.svg', svg(96,96,mark));
const painted = mark.replaceAll(forest, cream);
const mono = mark.replace(/#[0-9A-F]{6}/g, '#FFFFFF');
const tile = (radius, scale = 1) => svg(96, 96,
  `<rect width="96" height="96" rx="${radius}" fill="${forest}"/>\n` +
  `<g transform="translate(48 48) scale(${scale}) translate(-48 -48)">${painted}</g>`);
const logo = tile(21);
const maskable = tile(0, .71);
output('public/logo.svg', logo);
output('public/favicon.svg', logo);
output('scripts/assets/icon-maskable.svg', maskable);
output('scripts/assets/icon-monochrome.svg', svg(96,96,mono));
output('brand/logo-dark.svg', svg(96,96,painted));

const ar = contents(read('brand/wordmark-ar.svg'));
const en = contents(read('brand/wordmark-en.svg'));
const lockup = svg(350, 96, mark + `<g transform="translate(109 24) scale(.75)">${en}</g>`);
const lockupAr = svg(279, 96, `<g transform="translate(183 0)">${mark}</g><g transform="translate(2 13) scale(.9)">${ar}</g>`);
output('brand/lockup-en.svg', lockup);
output('brand/lockup-ar.svg', lockupAr);

async function png(source, size, opaque = false) {
  const width = Number(source.match(/^<svg [^>]*width="(\d+)"/)[1]);
  const density = Math.max(72, Math.ceil(72 * size / width));
  const image = sharp(Buffer.from(source), { density }).resize(size);
  if (opaque) image.removeAlpha();
  return image.png({ compressionLevel: 9 }).toBuffer();
}

const sizes = [16, 24, 32, 48, 64, 128, 192, 256, 512, 1024];

// The review board uses the masters directly. All three are shown at the
// same optical scale in solid, reversed and icon-size renderings.
const place = (drawing, x, y, w) => `<g transform="translate(${x} ${y}) scale(${w/96})">${drawing}</g>`;
const board = svg(1440, 780, `
  <rect width="1440" height="780" fill="#F5F6F3"/>
  <g fill="#17241E" font-family="Segoe UI,Arial,sans-serif">
    <text x="64" y="80" font-weight="600" font-size="34">Al-Muslim   /   Symbol studies</text>
    <text x="1376" y="80" text-anchor="end" font-size="32" xml:lang="ar">تصوّرات الشعار للمراجعة</text>
    <path d="M64 123H1376M64 560H1376M500 150V692M940 150V692" stroke="#CBD6CF" stroke-width="2"/>
${concepts.map(([name,enTitle,arTitle],i)=>{
      const drawing = source(name);
      const reversed = drawing.replaceAll(forest,cream);
      const x = 280+440*i;
      return `
        <text x="${x}" y="193" text-anchor="middle" font-size="20" fill="${forest}">${'ABC'[i]}</text>
        ${place(drawing,x-99,218,198)}
        <text x="${x}" y="466" text-anchor="middle" font-size="27" xml:lang="ar">${arTitle}</text>
        <text x="${x}" y="507" text-anchor="middle" fill="#53615A" font-size="22">${enTitle}</text>
        ${place(`<rect rx="22" width="96" height="96" fill="${forest}"/>${reversed}`,x-135,605,76)}
        ${[16,24,32,48].map((size,n)=>place(drawing,x+[-34,0,42,94][n],643-size/2,size)).join('')}`;
    }).join('')}
    <text x="64" y="740" font-size="17" letter-spacing="2" fill="#53615A">REVIEW  /  01</text>
    <text x="1376" y="740" text-anchor="end" font-size="17" fill="#53615A">76   /   16   /   24   /   32   /   48 px</text>
  </g>`);
output('brand/concepts/review.svg', board);
output('brand/concepts/review.png', await png(board,1440));
const raster = {};
for (const size of sizes) {
  raster[size] = await png(logo, size);
  if ([192, 512].includes(size)) output(`public/icons/icon-${size}.png`, raster[size]);
  else output(`brand/png/icon-${size}.png`, raster[size]);
}
output('public/icons/maskable-512.png', await png(maskable, 512, true));
output('public/icons/apple-touch-icon.png', await png(tile(0), 180, true));
output('public/icons/badge-96.png', await png(svg(96,96,mono), 96));

// PNG-backed ICO. Directory offsets are absolute little-endian byte counts.
function ico(images) {
  const entries = Object.entries(images).filter(([size]) => Number(size) <= 256);
  const header = Buffer.alloc(6 + entries.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let pos = header.length;
  entries.forEach(([size, data], index) => {
    const base = 6 + index * 16;
    header[base] = header[base + 1] = Number(size) % 256;
    header.writeUInt16LE(1, base + 4);
    header.writeUInt16LE(32, base + 6);
    header.writeUInt32LE(data.length, base + 8);
    header.writeUInt32LE(pos, base + 12);
    pos += data.length;
  });
  return Buffer.concat([header, ...entries.map(([, data]) => data)]);
}

function chunk(type, data) {
  const header = Buffer.alloc(8);
  header.write(type, 0, 4, 'ascii');
  header.writeUInt32BE(data.length + 8, 4);
  return Buffer.concat([header, data]);
}
const icnsTypes = { icp4:16, icp5:32, icp6:64, ic07:128, ic08:256, ic09:512,
  ic11:32, ic12:64, ic13:256, ic14:512, ic10:1024 };
const macIcon = svg(116,116,`<g transform="translate(10 10)">${contents(logo)}</g>`);
const macImages = {};
for (const size of new Set(Object.values(icnsTypes))) macImages[size] = await png(macIcon, size);
const icons = Object.entries(icnsTypes).map(([name, size]) => chunk(name, macImages[size]));
output('brand/desktop/icon.icns', chunk('icns', Buffer.concat(icons)));
output('brand/desktop/icon.ico', ico(raster));
output('brand/desktop/icon.png', raster[512]);
for (const scale of [1, 2]) {
  const suffix = scale === 1 ? '' : '@2x';
  output(`brand/desktop/tray${suffix}.png`, raster[16 * scale]);
  const template = svg(96, 96, mono.replaceAll('#FFFFFF', '#000000'));
  output(`brand/desktop/trayTemplate${suffix}.png`, await png(template, 20 * scale));
}

// Android's adaptive icon and splash masks need a clear margin around the drawing.
const res = 'android/app/src/main/res';
if (existsSync(join(root, res))) {
  const densities = { mdpi:48, hdpi:72, xhdpi:96, xxhdpi:144, xxxhdpi:192 };
  for (const [density, size] of Object.entries(densities)) {
    output(`${res}/mipmap-${density}/ic_launcher.png`, await png(logo, size));
    output(`${res}/mipmap-${density}/ic_launcher_round.png`, await png(tile(48, .86), size));
  }
  const xml = '<?xml version="1.0" encoding="utf-8"?>\n';
  const vector = (size, scale, color) => {
    const offset = (48 * (1 - scale)).toFixed(2);
    const paths = [...painted.matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)];
    if (!paths.length || paths.length !== painted.match(/<path /g)?.length) throw new Error('Check Android path export after modifying the mark');
    return xml + `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="${size}dp" android:height="${size}dp"
    android:viewportWidth="96" android:viewportHeight="96">
    <group android:scaleX="${scale}" android:scaleY="${scale}"
        android:translateX="${offset}" android:translateY="${offset}">
${paths.map(([,fill,d]) => `        <path android:fillColor="${color || fill}" android:pathData="${d}" />`).join('\n')}
    </group>
</vector>\n`;
  };
  output(`${res}/values/ic_launcher_background.xml`, xml + `<resources><color name="ic_launcher_background">${forest}</color></resources>\n`);
  output(`${res}/drawable/ic_launcher_foreground.xml`, vector(108, .54));
  output(`${res}/drawable/ic_launcher_monochrome.xml`, vector(108, .54, '#FFFFFF'));
  output(`${res}/drawable/ic_stat_prayer.xml`, vector(24, 1, '#FFFFFF'));
  output(`${res}/drawable/splash_icon.xml`, vector(288, .55, '@color/splash_mark'));
}

const appIcon = await png(tile(0), 1024, true);
const splash = await png(svg(384, 384, `<rect width="384" height="384" fill="#F5F6F3"/><g transform="translate(144 144)">${mark}</g>`), 2732, true);
output('brand/ios/AppIcon.png', appIcon);
output('brand/ios/Splash.png', splash);
const ios = 'ios/App/App/Assets.xcassets';
for (const [group, raster] of [['AppIcon.appiconset', appIcon], ['Splash.imageset', splash]]) {
  const path = `${ios}/${group}`;
  if (!existsSync(join(root, path, 'Contents.json'))) continue;
  for (const {filename} of JSON.parse(read(`${path}/Contents.json`)).images) {
    if (filename && /^[\w.@-]+\.png$/.test(filename)) output(`${path}/${filename}`, raster);
  }
}

for (const [name, drawing] of Object.entries(landscapes)) output(`public/art/${name}.svg`, svg(1440,420,drawing));
for (const [name, drawing] of Object.entries(compactLandscapes)) output(`public/art/mobile/${name}.svg`, svg(756,420,drawing));
for (const [name, drawing] of Object.entries(illustrations)) output(`public/art/${name}.svg`, svg(320,200,drawing));

// Engraved numerals for the release announcement. Keep the package version
// on the poster without depending on a particular host's installed fonts.
const numerals = {
  '0': 'M8 1Q1 1 1 9V15Q1 23 8 23Q15 23 15 15V9Q15 1 8 1Z',
  '1': 'M3 6L9 1V23M4 23H14',
  '2': 'M1 6Q4 1 8 1Q15 1 15 7Q15 10 12 13L1 23H15',
  '3': 'M1 1H14L6 11C17 9 18 23 8 23Q3 23 1 19',
  '4': 'M12 23V1L1 16H16',
  '5': 'M14 1H3L2 11Q5 9 8 9C18 9 18 23 8 23Q4 23 1 20',
  '6': 'M2 12L10 1M8 9A7 7 0 1 0 8 23A7 7 0 1 0 8 9Z',
  '7': 'M1 1H15L5 23',
  '8': 'M8 11A5 5 0 1 0 8 1A5 5 0 1 0 8 11ZM8 11A7 6 0 1 0 8 23A7 6 0 1 0 8 11Z',
  '9': 'M14 12L6 23M8 1A7 7 0 1 0 8 15A7 7 0 1 0 8 1Z',
  '.': 'M3 22V22.5', '-': 'M2 13H14', r: 'M3 23V9M3 15Q6 8 13 8',
  c: 'M14 10C-1 0 -3 32 14 21',
};
const version = JSON.parse(read('package.json')).version;
let offset = 0;
const stamp = [...version].map(char => {
  if (!numerals[char]) throw new Error(`Unsupported character ${char} in announcement artwork`);
  const letter = `<path transform="translate(${offset})" d="${numerals[char]}"/>`;
  offset += char === '.' ? 11 : 21;
  return letter;
}).join('');
// The sky fills the poster. All lettering is paths, independent of system fonts.
const reversed = shape => shape.replaceAll(forest,cream);
const announcement = svg(1200,630,`
  <g transform="scale(1.5)">${posterScene('isha',800)}</g>
  <g transform="translate(56 192) scale(1.52)">${reversed(contents(lockup))}</g>
  <g transform="translate(75 390) scale(1.65)" stroke="${gold}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">${stamp}</g>`);
output('brand/release.svg', announcement);
output('brand/release.png', await png(announcement,1200));

const banner = (w,h,scene) => svg(w,h,`
  <g transform="scale(${h/420})">${posterScene(scene, w*420/h)}</g>
  <g transform="translate(60 182) scale(1.44)">${reversed(contents(lockup))}</g>
  <g transform="translate(83 348) scale(1.45)">${reversed(ar)}</g>`);
const preview = banner(1200,630,'sunrise');
output('brand/social.svg', preview);
output('brand/social.png', await png(preview,1200));
output('brand/github.png', await png(banner(1280,640,'dhuhr'),1280));
console.log('Generated app artwork, platform icons and social previews.');
