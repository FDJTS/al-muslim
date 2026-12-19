/* global document, requestAnimationFrame */
// Capture the web app at the visible sizes inside the two device frames.
import { chromium } from 'playwright';
import { loadSite, serveLocal } from './test-static-server.mjs';
import sharp from 'sharp';

const server = await serveLocal(loadSite('dist'));
const browser = await chromium.launch().catch(error => { server.close(); throw error; });
try {
  for (const lang of ['ar', 'en']) {
    const page = await browser.newPage({
      locale:'en-US', timezoneId:'Africa/Cairo', reducedMotion:'reduce', deviceScaleFactor:2,
    });
    page.setDefaultTimeout(12000);
    const go = async path => {
      await page.goto(server.origin + '/#/' + path);
      await page.waitForURL(server.origin + '/#/' + path);
    };
    const button = name => page.getByRole('button', {name, exact:true}).first();
    await page.goto(server.origin);
    await button('Choose a city').click();
    await page.getByPlaceholder('City name').fill('Cairo');
    await page.locator('dialog button').filter({hasText:/Cairo.*Egypt/i}).first().click();
    await button('Start using Al-Muslim').click();
    await page.getByRole('timer').waitFor();
    await go('settings?find=language');
    await page.locator('button[lang=' + lang + ']').click();
    await page.locator('html[lang=' + lang + ']').waitFor();
    for (const theme of ['light', 'dark']) {
      await go('settings?find=appearance');
      await page.locator('[data-theme=' + theme + ']').click();
      await page.locator('html[data-mode=' + theme + ']').waitFor();
      await go('');
      await page.getByRole('timer').waitFor();
      for (const [device,width,height] of [['laptop',1278,803],['phone',393,796]]) {
        await page.setViewportSize({width, height});
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode()));
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        });
        const capture = await page.screenshot({animations:'disabled'});
        await sharp(capture).resize(device==='laptop'?1917:786).webp({quality:93,smartSubsample:true})
          .toFile(`screenshots/web/${device}-${theme}-${lang}.webp`);
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
