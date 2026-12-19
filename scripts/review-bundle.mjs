import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const out = 'artifacts/v' + version + '/screens';
const sections = [
  ['desktop', 'Windows · تطبيق الكمبيوتر', 'screenshots/desktop', /^windows-.*\.png$/],
  ['widgets', 'Windows · النوافذ المصغّرة وأحجام الشاشة', 'desktop/artifacts/review', /^windows-.*\.png$/],
  [
    'reader',
    'القراءة والدراسة والختمة · Chromium',
    'test-results',
    /^reader-(320|390|1366)-(empty|focus|jump|juz2?|library|log|new|plan|surah|tafsir)\.png$/,
  ],
  ['web', 'الويب والمشغّل · Chromium', 'screenshots/web', /^[a-z-]+\.(png|webp)$/],
  ['site', 'الموقع والتنزيلات · Chromium', 'screenshots/site', /^[a-z-]+\.png$/],
];
assert.ok(existsSync('screenshots/review/index.html'), 'Run npm run review first');
cpSync('screenshots/review', join(out, 'review'), { recursive: true });
const content = sections
  .map(([id, title, source, pattern]) => {
    if (!existsSync(source)) return '';
    const files = readdirSync(source)
      .filter((f) => pattern.test(f))
      .sort();
    if (!files.length) return '';
    mkdirSync(join(out, id), { recursive: true });
    const rows = files.map((file) => {
      copyFileSync(join(source, file), join(out, id, file));
      const name = file.split('.')[0].replaceAll('-', ' ');
      return (
        '<a href="' +
        id +
        '/' +
        file +
        '"><img loading="lazy" alt="' +
        name +
        '" src="' +
        id +
        '/' +
        file +
        '"><span dir="ltr">' +
        name +
        '</span></a>'
      );
    });
    return (
      '<section id="' +
      id +
      '"><h2>' +
      title +
      ' · ' +
      files.length +
      '</h2><div>' +
      rows.join('') +
      '</div></section>'
    );
  })
  .join('');
writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>المسلم · مراجعة الواجهات ${version}</title>
<style>*{box-sizing:border-box}body{max-width:1380px;padding:24px;margin:auto;background:#f5f6f3;color:#17241e;font:16px/1.6 system-ui}section{border-top:1px solid #c6d3cb;margin-top:32px}h1{font-size:1.8rem}h2{font-weight:500;font-size:1.32rem}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:16px}a{color:#205747}section a{display:grid;padding:10px;border-radius:10px;background:white;gap:10px;text-align:center;text-decoration:none}img{max-width:100%;width:100%;height:250px;object-fit:contain}a:hover,a:focus-visible{outline:3px solid #205747}header a{display:inline-block;padding:12px 20px;border-radius:9px;background:#205747;color:#fff;text-decoration:none}p{max-width:68ch}</style>
<header><h1>المسلم · <bdi>v${version}</bdi></h1><p>اللقطات من جلسات اختبار مستقلة. شاشات الهاتف تعرض تطبيق الويب في المتصفح بعرض هاتف. اختر أي لقطة لفتحها كاملة.</p>
<a href="review/index.html">استعرض كل الشاشات حسب السمة واللغة والمقاس</a></header>${content}</html>`,
);
console.log(out);
