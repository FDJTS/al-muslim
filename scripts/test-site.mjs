/* global document, location, window */
// node scripts/test-site.mjs [--capture] after npm run build && npm run site
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import axe from 'axe-core';
import { loadSite, serveLocal } from './test-static-server.mjs';

const files = loadSite('dist-site');
const capture = process.argv.includes('--capture');
const preview = process.argv.includes('--preview');
const shots = preview ? 'test-results/site' : 'screenshots/site';
if (capture || preview) {
  assert.ok([...files.keys()].some(k=>k.startsWith('/assets/screenshots/')), 'Capture the running app first');
  mkdirSync(shots,{ recursive:true });
}
const server = await serveLocal(files);
const browser = await chromium.launch().catch(error=>{server.close();throw error;});
const faults = new Set();
const routes = ['/','/ar/','/download/','/ar/download/'];
const anchors = new Set();
const targets = [];
const published = process.env.SITE_RELEASE && JSON.parse(readFileSync(process.env.SITE_RELEASE,'utf8'));
const releaseRoot = 'https://github.com/fut0r/al-muslim/releases/download/';
let runs=0;
try {
  const page=await browser.newPage();
  // Crawlers fetch these resources independently of the document's CSP.
  const robots=await page.request.get(server.origin+'/robots.txt');
  assert.equal(robots.status(),200);
  assert.match(await robots.text(),/^Sitemap: https:\/\/almuslim\.arabdev\.site\/sitemap\.xml$/m);
  const map=await page.request.get(server.origin+'/sitemap.xml');
  assert.equal(map.status(),200);
  const xml=await map.text();
  for (const route of routes) assert.ok(xml.includes('<loc>https://almuslim.arabdev.site'+route+'</loc>'));
  page.on('pageerror',err=>faults.add(err.message));
  page.on('console',msg=>{ if (msg.type()==='error') faults.add(msg.text()); });
  page.on('response',r=>{ if (r.status()>=400) faults.add(r.url()); });
  page.on('request',r=>{ if (new URL(r.url()).origin!==server.origin) faults.add('External request '+r.url()); });
  for (const route of routes) {
    const lang=route.startsWith('/ar/') ? 'ar':'en';
    for (const width of [320,360,390,430,768,1024,1366,1920]) {
      const height=({320:568,360:800,390:844,430:932,768:1024,1024:600,1366:768,1920:1080})[width];
      await page.setViewportSize({width,height});
      for (const colorScheme of ['light','dark']) {
        await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
        await page.goto(server.origin+route);
        const state=await page.evaluate(async()=>{
          const images=[...document.images];
          for (const img of images) img.loading='eager';
          await Promise.all(images.map(img=>img.decode()));
          await document.fonts.ready;
          const loaded = [...document.fonts].filter(face=>face.status==='loaded' && face.family.includes('IBM Plex Sans'));
          const root=document.documentElement;
          return {
            overflow:root.scrollWidth>root.clientWidth,
            previews:[...document.querySelectorAll('.preview img')].map(img=>new URL(img.currentSrc).pathname),
            dir:root.dir, lang:root.lang, fonts:loaded.map(face=>face.weight),
            title:document.title, headings:document.querySelectorAll('h1').length,
            ids:[...document.querySelectorAll('[id]')].map(tag=>location.pathname+'#'+tag.id),
            links:[...document.links].map(tag=>tag.href),
            schema:JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent),
            canonical:document.querySelector('link[rel="canonical"]').href,
          };
        });
        const id = [route,width,colorScheme].join(' ');
        if (state.overflow) faults.add('Overflow '+id);
        assert.equal(state.dir,lang==='ar'?'rtl':'ltr');
        assert.equal(state.lang,lang);
        for (const weight of [400,500,600]) assert.ok(state.fonts.includes(String(weight)),id+' missing Plex '+weight);
        assert.equal(state.headings,1);
        if (route.includes('download')) {
          assert.ok(state.links.includes(releaseRoot+'v2.1.0/al-muslim-v2.1.0.apk'),id+' previous Android');
          const links=state.links.filter(link=>link.startsWith(releaseRoot+'v3.'));
          assert.equal(links.length,published ? 9 : 0,id+' current download count');
          for (const link of links) {
            const asset=published.assets.find(item=>item.browser_download_url===link);
            assert.ok(asset && !link.endsWith('.aab') && asset.size>0,id+' installer '+link);
            assert.ok((await page.locator('.packages').allTextContents()).some(s=>s.includes(asset.digest.slice(7))),id+' digest');
          }
        }
        if(!route.includes('download')) {
          assert.equal(state.previews.length,2,id+' device screenshots');
          for(const path of state.previews) {
            assert.equal(path.includes('-dark-'),colorScheme==='dark',id+' screenshot scheme');
            assert.equal(path.includes('-ar-'),lang==='ar',id+' screenshot language');
          }
          for (const section of ['features','privacy','guide','faq','get','screens','changes']) assert.ok(state.ids.includes(route+'#'+section),id+' missing '+section);
        }
        assert.equal(state.canonical,'https://almuslim.arabdev.site'+route);
        assert.equal(state.schema['@type'],'SoftwareApplication');
        state.ids.forEach(hash=>anchors.add(hash));
        for (const url of state.links) {
          const {origin,pathname,hash,protocol}=new URL(url);
          if (origin!==server.origin) {
            if (protocol!=='https:') faults.add('Non-HTTPS link '+url);
            continue;
          }
          if (!files.has(pathname.endsWith('/') ? pathname+'index.html':pathname)) faults.add('Broken link '+pathname);
          if (hash) targets.push(pathname+hash);
        }
        if (width===390 || width===1366) {
          // Use DevTools evaluation in the test context. Leave the site's CSP intact.
          await page.evaluate(axe.source);
          const issues=await page.evaluate(async()=>{
            const report=await window.axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']});
            return report.violations.map(v=>v.id+' '+v.nodes.map(n=>n.target.join()).join(' '));
          });
          issues.forEach(issue=>faults.add(id+' '+issue));
          if (capture || preview) {
            const device=width===390?'mobile':'desktop';
            const suffix = (route.includes('download') ? '-download' : '') + (colorScheme==='light' ? '' : '-dark');
            await page.screenshot({path:shots+'/'+device+'-'+lang+suffix+'.png'});
            if (preview) await page.screenshot({path:shots+'/'+device+'-'+lang+suffix+'-full.png',fullPage:true});
          }
        }
        if (width===320 || width===1366) {
          for (const summary of await page.locator('details > summary').all()) {
            if (!await summary.isVisible()) continue;
            await summary.focus();
            await summary.press('Enter');
            const open = await summary.evaluate(el=>el.parentElement.open && document.documentElement.scrollWidth<=document.documentElement.clientWidth);
            assert.equal(open,true,id+' detail failed to open cleanly');
            await summary.press('Enter');
          }
        }
        runs++;
      }
    }
  }
  for (const target of targets) if (!anchors.has(target)) faults.add('Broken anchor '+target);
  for (const route of ['/','/ar/']) {
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto(server.origin+route);
    const play=page.locator('[data-play]');
    const selected=()=>page.locator('.slide:visible').getAttribute('id');
    assert.equal(await play.getAttribute('data-running'),'false');
    await page.locator('[data-next]').click();
    assert.equal(await selected(),'slide-quran');
    await page.locator('.selection button[aria-pressed=true]').press(route==='/'?'ArrowRight':'ArrowLeft');
    assert.equal(await selected(),'slide-adhkar');
    await page.locator('[data-prev]').click();
    assert.equal(await selected(),'slide-quran');
    await page.locator('.selection button').last().click();
    assert.equal(await selected(),'slide-settings');
    await page.locator('[data-next]').click();
    assert.equal(await selected(),'slide-prayers');
    const stage=page.locator('.slides');
    const touch={pointerType:'touch',isPrimary:true,clientY:50};
    await stage.dispatchEvent('pointerdown',{...touch,clientX:180});
    await stage.dispatchEvent('pointerup',{...touch,clientX:route==='/'?60:300});
    assert.equal(await selected(),'slide-quran');
    await play.click();
    assert.equal(await play.getAttribute('data-running'),'true');
    await play.click();
    assert.equal(await play.getAttribute('data-running'),'false');
    assert.equal(await page.locator('.slide:visible').count(),1);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(server.origin+'/ar/');
  await page.mouse.move(0,0);
  await page.locator('.slides').scrollIntoViewIfNeeded();
  await page.locator('#slide-quran').waitFor({state:'visible',timeout:15000});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-running=false]').waitFor();
  assert.deepEqual([...faults],[]);
  console.log(`Passed ${runs} layouts in Chromium ${browser.version()}. Checked links, local assets, network and axe ${axe.version} at 390/1366.`);
} finally {
  await browser.close();
  server.close();
}
