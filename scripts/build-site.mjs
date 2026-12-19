// npm run site — static bilingual pages and the web app under /app/.
// All captures and assets come from this checkout. No network calls at build time.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArrowLeft, ArrowRight, Download, ExternalLink, Globe, Languages, Menu, Pause, Play } from 'lucide-react';
import { downloads as platformDownloads } from './site-downloads.mjs';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist-site');
const repo = 'https://github.com/fut0r/al-muslim';
const origin = 'https://almuslim.arabdev.site/';
const read = path => readFileSync(join(root, path), 'utf8');
const {version} = JSON.parse(read('package.json'));
if (read('CNAME').trim() !== new URL(origin).hostname) throw new Error('Review canonical domain');
const hasApp = existsSync(join(root, 'dist/index.html'));
const copy = (src, dest) => copyFileSync(join(root, src), join(out, dest));
const write = (path, content) => {
  mkdirSync(dirname(join(out, path)), { recursive:true });
  writeFileSync(join(out, path), content, 'utf8');
};
const escape = str => str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const keys = (obj, prefix = '') => Object.entries(obj).flatMap(([key,value]) =>
  typeof value === 'string' ? prefix + key : keys(value, prefix + key + '.'));
const en = JSON.parse(read('site/content.en.json'));
const ar = JSON.parse(read('site/content.ar.json'));
if (keys(en).sort().join() !== keys(ar).sort().join()) throw new Error('Translations do not match');

rmSync(out, { recursive:true, force:true });
mkdirSync(join(out, 'assets/screenshots'), { recursive:true });
copy('public/favicon.svg','favicon.svg');
copy('public/icons/apple-touch-icon.png','assets/apple-touch-icon.png');
copy('brand/social.png','assets/social.png');
copy('CNAME','CNAME');
copy('ASSET_CREDITS.md','assets/credits.txt');
write('.nojekyll','');
for (const name of ['quran','adhkar','qiblah','ramadan']) copy(`public/art/${name}.svg`, `assets/${name}.svg`);
const licenses = [];
for (const [subset, family] of [['latin', 'ibm-plex-sans'], ['arabic', 'ibm-plex-sans-arabic']]) {
  const path = 'node_modules/@fontsource/'+family;
  licenses.push(read(path+'/LICENSE'));
  for (const weight of [400,500,600]) {
    copy(path+'/files/'+family+'-'+subset+'-'+weight+'-normal.woff2', 'assets/'+subset+'-'+weight+'.woff2');
  }
}
write('assets/font-license.txt', licenses.join('\n\n'));
copy('node_modules/lucide-react/LICENSE','assets/icon-licenses.txt');
copy('docs/platform-support.md', 'assets/platforms.txt');
copy('DATA_SOURCES.md', 'assets/sources.txt');
copy('LICENSE','assets/code-license.txt');
copy('site/styles.css','assets/site.css');
copy('site/site.js','assets/site.js');
copy('site/horizon.svg','assets/horizon.svg');
copy('site/devices/apple-iphone14pro-deeppurple-portrait.png','assets/phone.png');
copy('site/devices/macbook-dashboard-en-light.webp','assets/laptop.webp');
copy('release-notes/v'+version+'.md','assets/whats-new.txt');

const icon = Object.fromEntries(Object.entries({ArrowLeft,ArrowRight,Download, ExternalLink, Globe, Languages, Menu, Pause, Play}).map(([key,component]) =>
  [key,renderToStaticMarkup(createElement(component, {size:19,strokeWidth:1.8,'aria-hidden':true}))]));

// Screenshots absent on a platform do not create download links, fake images,
// or empty controls. The platform labels refer to the capture environment.
const screenshots = {
  ...Object.fromEntries(['home','mobile','quran','player','dark','qiblah','settings','trust','khatma','ramadan','adhkar','calendar','prayers','day','parchment','amoled'].map(name=>[name,`web/${name}`])),
  macHome:'desktop/macos-home', macDark:'desktop/macos-dark', linuxHome:'desktop/linux-home',
  androidHome:'android/home', androidQuran:'android/quran',
  winHome:'desktop/windows-home', winWidget:'desktop/windows-widget', winQuran:'desktop/windows-quran', winDark:'desktop/windows-dark',
  winAmoled:'desktop/windows-amoled',winPaper:'desktop/windows-parchment',winPlayer:'desktop/windows-player',winRead:'desktop/windows-reading-widget',winAudio:'desktop/windows-audio-widget',
};
const encoded = new Map();
async function imageData(path) {
  if (encoded.has(path)) return encoded.get(path);
  const input = sharp(join(root, 'screenshots',path));
  const {width,height} = await input.metadata();
  const stem = path.replace(/\.(png|webp)$/, '').replace('/','-');
  const thumb = /^web\/(phone|mobile)/.test(path) ? 384 : 800;
  const widths = [...new Set([Math.min(thumb,width), Math.min(width,1920)])];
  const variants = [];
  for (const w of widths) {
    const name = `assets/screenshots/${stem}-${w}.webp`;
    if (w===width && path.endsWith('.webp')) copy('screenshots/'+path,name);
    else await input.clone().resize(w).webp({ quality:92, smartSubsample:true }).toFile(join(out,name));
    variants.push({w,name});
  }
  const result = {width,height,variants};
  encoded.set(path,result);
  return result;
}

async function previews(t, lang, prefix) {
  const images = {};
  for (const [key, base] of Object.entries(screenshots)) {
    const path = [base+'-'+lang,base].flatMap(stem=>[stem+'.png',stem+'.webp'])
      .find(file=>existsSync(join(root, 'screenshots',file)));
    if (!path) continue;
    const {width,height,variants} = await imageData(path);
    const full = prefix + variants.at(-1).name;
    const srcset = variants.map(({name,w})=>`${prefix}${name} ${w}w`).join(', ');
    const title = escape(t.screens[key]);
    const tag = (alt, sizes) => `<img src="${full}" srcset="${srcset}" sizes="${sizes}" alt="${alt}" width="${width}" height="${height}" ${alt ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
    images[key] = {tag,full,title,link:`<a href="${full}">${tag('','(max-width: 640px) 90vw, 540px')}<span>${title}${icon.ExternalLink}</span></a>`};
  }
  const device = async (frame, name, sizes) => {
    const readShot = scheme => imageData(`web/${frame}-${scheme}-${lang}.webp`);
    const light = await readShot('light');
    const dark = await readShot('dark');
    const set = shot => shot.variants.map(({name,w})=>`${prefix}${name} ${w}w`).join(', ');
    return `<div class="${frame}"><picture>
      <source media="(prefers-color-scheme:dark)" srcset="${set(dark)}" sizes="${sizes}">
      <img src="${prefix}${light.variants.at(-1).name}" srcset="${set(light)}" sizes="${sizes}"
        width="${light.width}" height="${light.height}" alt="${escape(t.hero[name])}" fetchpriority="high">
    </picture></div>`;
  };
  const preview = await device('laptop','desktop','(max-width: 896px) 75vw, 620px') +
    await device('phone','mobile','(max-width: 896px) 18vw, 138px');
  const slides = [['prayers','prayer'],['quran','quran'],['adhkar','adhkar'],['calendar','hijri'],['settings','appearance']];
  const tour = slides.map(([key,topic])=>{
    const {full,title,tag} = images[key];
    const copy = topic==='appearance' ? t.screens : t.features;
    return `<article class="slide" id="slide-${key}">
      <div class="caption"><h3>${escape(copy[topic])}</h3><p>${escape(copy[topic+'Body'])}</p></div>
      <a class="shot" href="${full}" aria-label="${title}">${tag('', '(max-width: 896px) 90vw, 760px')}</a>
    </article>`;
  }).join('');
  const tabs = slides.map(([key])=>`<button type="button" aria-controls="slide-${key}">${escape(t.screens[key])}</button>`).join('');
  const ordered=['winHome','macHome','linuxHome','androidHome','quran','winWidget','winPlayer','khatma','dark','ramadan','qiblah','settings','trust','winQuran','macDark','androidQuran','winDark','winRead','winAudio','winAmoled','winPaper','home','mobile','player','adhkar','calendar','prayers','day','parchment','amoled'].map(k=>images[k]?.link).filter(Boolean);
  const gallery = `<section class="wrap block gallery" id="screens" aria-label="${escape(t.screens.tour)}">
    <div class="tour-heading"><h2>${escape(t.screens.title)}</h2>
      <div class="controls" hidden>
        <button type="button" data-prev aria-label="${escape(t.screens.previous)}">${icon.ArrowLeft}</button>
        <button type="button" data-play="${escape(t.screens.play)}" data-pause="${escape(t.screens.pause)}">${icon.Play}${icon.Pause}</button>
        <button type="button" data-next aria-label="${escape(t.screens.next)}">${icon.ArrowRight}</button>
      </div>
    </div>
    <div class="selection" hidden>${tabs}</div>
    <div class="slides">${tour}</div>
    <details class="archive"><summary>${escape(t.screens.expand)} · ${ordered.length}</summary>
      <p>${escape(t.screens.hint)}</p><div class="shots">${ordered.join('')}</div>
    </details>
  </section>`;
  return {preview,gallery};
}

const urls = [];
const template = read('site/template.html');
for (const [lang,t] of [['en',en],['ar',ar]]) {
  const arabic = lang === 'ar';
  const base = arabic ? 'ar/' : '';
  const otherLang = arabic ? 'en':'ar';
  const logo = read(`brand/lockup-${lang}.svg`).replace('<svg ','<svg aria-hidden="true" focusable="false" ');
  const {preview,gallery} = await previews(t,lang, arabic ? '../':'./');
  const platform = platformDownloads(version,repo,t,icon,escape,process.env.SITE_RELEASE);
  for (const route of ['', 'download/']) {
    const path = base + route;
    const prefix = '../'.repeat(path.split('/').length-1) || './';
    const home = prefix + base;
    const canonical = origin + path;
    const other = prefix + (arabic ? '' : 'ar/') + route;
    const downloads = home + 'download/';
    const title = escape(route ? t.meta.install : t.meta.title);
    const description = escape(route ? t.meta.installDescription : t.meta.description);
    const schema = JSON.stringify({
      '@context':'https://schema.org','@type':'SoftwareApplication', name:t.brand,
      url:origin+'app/', applicationCategory:'LifestyleApplication',
      inLanguage:['ar','en'],softwareVersion:version,operatingSystem:'Web',
      author:{'@type':'Person',name:'Zyad Mohamed',url:'https://fut0r.arabdev.site'},
      offers:{'@type':'Offer',price:'0',priceCurrency:'USD'},
      license:repo+'/blob/main/LICENSE',
    }).replaceAll('<','\\u003c');
    const links = [
      [home+'#features',t.nav.features],
      ...(gallery ? [[home+'#screens',t.nav.screens]] : []),
      [downloads,t.nav.install],[home+'#changes',t.nav.changes],[home+'#privacy',t.nav.privacy],[repo,t.nav.source],
    ].map(([href,label])=>`<a href="${href}">${escape(label)}</a>`).join('\n');
    const values = {
      lang,dir:arabic ? 'rtl':'ltr',root:prefix,origin,repo,route,otherLang,other,home,downloads,
      subset:arabic ? 'arabic':'latin',app:(hasApp ? prefix : origin)+'app/',
      title,description,canonical,version:escape(version),schema,logo,links,gallery,preview,
    };
    const html = template.replace('{{body}}', read(route ? 'site/download.html' : 'site/landing.html'))
      .replace(/\{\{([\w.]+)\}\}/g, (_,key)=>{
        const [namespace,...props] = key.split('.');
        const value = namespace === 't' ? props.reduce((obj,p)=>obj?.[p], t) :
          namespace === 'icon' ? icon[props[0]] : namespace==='platform' ? platform[props[0]] : values[key];
        if (typeof value !== 'string') throw new Error(`Unresolved placeholder ${key}`);
        return namespace === 't' ? escape(value) : value;
      });
    write(path+'index.html',html);
    urls.push(canonical);
  }
}
write('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}sitemap.xml\n`);
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url=>`  <url><loc>${url}</loc></url>`).join('\n')}
</urlset>\n`);
if (hasApp) cpSync(join(root,'dist'),join(out,'app'),{recursive:true});
console.log(`Built ${urls.length} pages for ${version}, ${encoded.size} captures, ${hasApp ? 'local app' : 'official app link'}`);
