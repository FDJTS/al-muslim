// Generate after npm ci. No dependency code, remote metadata or shell commands run here.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..',import.meta.url));
const read = (...parts) => readFileSync(join(root,...parts),'utf8').replaceAll('\r\n','\n');
const packages = JSON.parse(read('package-lock.json')).packages;
// Runtime code also emitted by the PWA and desktop build tools.
const emitted = new Set([
  'electron', 'idb', 'vite', 'vite-plugin-pwa', 'workbox-window', 'workbox-core',
  'workbox-routing', 'workbox-precaching', 'workbox-strategies',
  'workbox-cacheable-response', 'workbox-expiration', 'workbox-navigation-preload',
]);

const groups = new Map();
const inventory = new Map();
for (const [path, pkg] of Object.entries(packages).sort(([a],[b])=> a < b ? -1 : a > b ? 1 : 0)) {
  if (!path) continue;
  if (!/^(?:node_modules\/(?:@[\w.-]+\/)?[\w-][\w.-]*\/?)+$/.test(path) || path.split('/').includes('..')) {
    throw new Error(`Review unusual package path ${path}`);
  }
  const name = path.split('node_modules/').at(-1);
  const module = `${name}@${pkg.version} [${pkg.license || 'REVIEW'}]`;
  const runtime = !pkg.dev || emitted.has(name);
  if (runtime || !inventory.has(module)) inventory.set(module, runtime ? 'bundle candidate' : 'build / test');
  if (!runtime) continue;
  const installed = JSON.parse(read(path, 'package.json'));
  if (pkg.version !== installed.version || !pkg.license) throw new Error(`Check lock and install for ${module}`);
  const files = readdirSync(join(root,path)).filter(file=>/^(?:licen[cs]e|copyright|notice)/i.test(file)).sort();
  if (!files.length) throw new Error(`Supply missing notices for ${module}`);
  const notices = files.map(file => {
    const text = read(path,file).trimEnd();
    // Vite core's module preloader can be emitted into a web build. Its compiler
    // dependencies stay on the build machine. Preserve the core licence verbatim.
    return name === 'vite' ? text.split('\n# Licenses of bundled dependencies')[0].trimEnd() : text;
  }).join('\n\n');
  if (!groups.has(notices)) groups.set(notices,new Set());
  groups.get(notices).add(module);
}

const divider = '\n' + '='.repeat(72) + '\n';
const sections = [
  read('NOTICE').trimEnd(),
  read('LICENSE').trimEnd(),
  read('public/data/quran/NOTICE.txt').trimEnd(),
  read('public/data/tafsir/NOTICE.txt').trimEnd(),
  ...[...groups.entries()].map(([text,names])=>[...names].join('\n')+'\n\n'+text),
];
const output = [
  ['public/legal/third-party.txt', sections.join(divider)+'\n'],
  ['docs/npm-licenses.txt', 'npm lock inventory. Build tools are listed separately from possible runtime dependencies.\n'+
    [...inventory].map(([name,scope])=>scope+'\t'+name).join('\n')+'\n'],
];
for (const [file,text] of output) {
  if (process.argv.includes('--check')) {
    if (read(file) !== text) throw new Error(`Stale ${file}. Run node scripts/build-notices.mjs`);
  } else {
    mkdirSync(join(root,file.split('/').slice(0,-1).join('/')), {recursive:true});
    writeFileSync(join(root,file),text);
  }
}
console.log(`Accounted for ${inventory.size} npm packages. Included ${groups.size} distinct sets of licence texts.`);
