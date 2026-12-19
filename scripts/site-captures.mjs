// Select reviewed gallery views. Preserve the exact pixels from scripts/review.mjs.
// Run after the app's Playwright review, then run "npm run site".
import { copyFileSync } from 'node:fs';

const common = { prayers:'prayers',adhkar:'adhkar-morning',day:'day',calendar:'calendar' };
const localized = { ramadan:'ramadan',qiblah:'qiblah',settings:'settings-appearance',trust:'trust' };
for (const lang of ['ar','en']) {
  for (const [size,view] of [[1366,'desktop'],[390,'mobile']]) {
    copyFileSync(`screenshots/review/${lang}-dark-${size}-home.webp`,`screenshots/web/${view==='desktop' ? 'dark' : 'mobile-dark'}-${lang}.webp`);
  }
  const shots = lang === 'ar' ? {...common, ...localized} : common;
  for (const [key,slug] of Object.entries(shots)) {
    const path = `screenshots/review/${lang}-light-1366-${slug}.webp`;
    copyFileSync(path,`screenshots/web/${key}${lang==='ar' ? '-ar' : ''}.webp`);
  }
}
