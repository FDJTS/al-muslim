<p align="center"><img src="public/logo.svg" alt="" width="78"></p>

# المسلم · Al-Muslim

[English](README.md) · [الموقع](https://almuslim.arabdev.site/) · [التنزيلات المنشورة](https://github.com/fut0r/al-muslim/releases) · [ما الجديد في 3.0](release-notes/v3.0.0.md)

[![GitHub Actions](https://github.com/fut0r/al-muslim/actions/workflows/ci.yml/badge.svg)](https://github.com/fut0r/al-muslim/actions/workflows/ci.yml)
[![Published release](https://img.shields.io/github/v/release/fut0r/al-muslim)](https://github.com/fut0r/al-muslim/releases)
[![GPL v3](https://img.shields.io/badge/code-GPL_3.0_only-205747)](LICENSE)
[![Local checks](https://img.shields.io/badge/local_checks-Web_%C2%B7_Windows_x64-205747)](docs/qa-matrix.md)
[![Build targets](https://img.shields.io/badge/targets-Android_%C2%B7_Linux_%C2%B7_macOS_%C2%B7_iOS-526259)](docs/platform-support.md)

اختر مدينتك لمعرفة الصلاة القادمة، ثم ارجع إلى آخر آية توقفت عندها. يجمع «المسلم» بين المواقيت والمصحف والأذكار وسجل يومي اختياري. يعمل بالعربية والإنجليزية دون حساب أو إعلانات أو تتبع للاستخدام.

**[نزّل المسلم 3.0.0](https://github.com/fut0r/al-muslim/releases/tag/v3.0.0)** لأندرويد وويندوز وماك ولينكس، أو افتح [تطبيق الويب](https://almuslim.arabdev.site/app/). تحمل حزم أندرويد شهادة التوقيع الأصلية. حزم سطح المكتب بلا توقيع توزيع موثوق.

![الرئيسية على ويندوز مع شريط الصلاة ومواقيت اليوم](screenshots/desktop/windows-home-ar.png)

## جولة في التطبيق

| القراءة والدراسة | التخطيط للختمة |
| --- | --- |
| ![قارئ القرآن في المتصفح](screenshots/web/quran.png) | ![خطة أُنشئت أثناء اختبار المتصفح](screenshots/web/khatma.png) |
| اقرأ بالنمط المتصل أو آية بآية. انتقل بالسورة أو الجزء أو الحزب أو الصفحة. افتح التفسير أو احفظ علامة أو أخفِ مقطعًا للمراجعة. | حدّد تاريخ البداية والنهاية أو عدد الأيام. يتغير مقدار الورد مع المتبقي. تفتح خانة التسجيل فارغة وتحتاج إلى تأكيدك. |
| **الوضع الداكن** | **المشغّل** |
| ![المسلم في الوضع الداكن](screenshots/web/dark-ar.webp) | ![تشغيل فعلي لتلاوة الحصري على ويندوز](screenshots/desktop/windows-player.png) |

<p><img src="screenshots/web/mobile-ar.png" alt="المتصفح بعرض هاتف" width="25%"> <img src="screenshots/web/quran-ar.png" alt="القراءة على شاشة صغيرة" width="25%"> <img src="screenshots/desktop/windows-widget.png" alt="نافذة الصلاة المصغّرة على ويندوز" width="43%"></p>

[أداة الورد](screenshots/desktop/windows-reading-widget.png) · [أداة التلاوة](screenshots/desktop/windows-audio-widget.png) · [المواقيت](screenshots/web/prayers-ar.webp) · [التقويم](screenshots/web/calendar-ar.webp) · [الأذكار](screenshots/web/adhkar-ar.webp) · [الموقع](screenshots/site/desktop-ar.png)

| [ماك](https://github.com/fut0r/al-muslim/actions/runs/50459490463) | [لينكس](https://github.com/fut0r/al-muslim/actions/runs/50460532444) |
| --- | --- |
| ![الرئيسية على ماك](screenshots/desktop/macos-home-ar.png) | ![الرئيسية على لينكس](screenshots/desktop/linux-home-ar.png) |
| [الوضع الداكن](screenshots/desktop/macos-dark.png) · [أداة الصلاة](screenshots/desktop/macos-widget.png) | [الوضع الداكن](screenshots/desktop/linux-dark.png) · [أداة الصلاة](screenshots/desktop/linux-widget.png) |

صور الهاتف في الأعلى من متصفح بعرض هاتف. التُقطت صور سطح المكتب من تطبيق Electron على كل نظام. يُنشئ الأمر `npm run review` بعد البناء معرضًا محليًا في `screenshots/review/index.html` مع مرشحات اللغة والسمة والمقاس.

## الاستخدام اليومي

- ابحث في الصفحات والسور والآيات والتفضيلات باستخدام **Ctrl أو Cmd مع K**. استخدم **Alt مع 1 إلى 5** لفتح الرئيسية أو المواقيت أو القرآن أو الأذكار أو الإعدادات.
- رتّب أقسام الرئيسية، واحفظ مدينة للسفر، واضبط الفروق لكل صلاة، وافحص أذونات التنبيهات. قارن المواقيت بمرجع مدينتك وراجع المسجد لموعد الجمعة.
- استمع إلى واحد من سبعة قراء عبر الإنترنت. يمكنك تكرار مقطع وتعديل قائمة الاستماع وضبط مؤقت النوم ومتابعة التلاوة أثناء التنقل.
- تصفّح التاريخين الهجري والميلادي وجدول رمضان وصدّر المواقيت واعرف اتجاه القبلة. قد تختلف بداية الشهر بحسب الرؤية المحلية.
- فعّل «يومي» لتسجيل العبادات والأهداف يدويًا. وصول التنبيه لا يسجّل الصلاة من تلقاء نفسه.

### [محاكي أندرويد 15](https://github.com/fut0r/al-muslim/actions/runs/50461770738)

<p dir="rtl"><img width="31%" src="screenshots/android/home.png" alt="الرئيسية"> <img width="31%" src="screenshots/android/quran.png" alt="سورة الفاتحة"> <img width="31%" src="screenshots/android/qiblah.png" alt="القبلة"></p>

## التنزيل

افتح **Assets** في [صفحة إصدار 3.0.0](https://github.com/fut0r/al-muslim/releases/tag/v3.0.0) وقارن بصمة SHA-256 للملف الذي نزّلته بالبصمة المسجلة في `SHA256SUMS`.

| الجهاز | الملف المناسب |
| --- | --- |
| [أندرويد](https://almuslim.arabdev.site/ar/download/#android) | ملف `.apk` الموقّع للتثبيت المباشر. ملف `.aab` مخصّص للمتجر. |
| [ويندوز x64](https://almuslim.arabdev.site/ar/download/#windows) | مثبّت `.exe` |
| [ماك بمعالج Apple Silicon](https://almuslim.arabdev.site/ar/download/#mac) | نسخة `arm64` بصيغة `.dmg` أو ملف مضغوط `.zip` |
| [ماك بمعالج Intel](https://almuslim.arabdev.site/ar/download/#mac) | نسخة `x64` بصيغة `.dmg` أو ملف مضغوط `.zip` |
| [لينكس x64](https://almuslim.arabdev.site/ar/download/#linux) | ملف `.AppImage` للتشغيل المباشر أو حزمة `.deb` أو `.rpm` حسب توزيعتك |
| الويب | افتح [تطبيق الويب](https://almuslim.arabdev.site/app/) واختر «تثبيت» في متصفح يدعم ذلك. |

**توقيع سطح المكتب.** مثبّت ويندوز بلا توقيع Authenticode موثوق. نسخ ماك بلا توقيع Developer ID أو توثيق من Apple. قد يمنع النظام التثبيت، ويمكنك عندئذ استخدام تطبيق الويب. فحص التحديثات داخل تطبيق الكمبيوتر معطّل في هذه النسخة. راجع [تقرير فحوص 3.0.0](docs/stable-3.0.0.md) و[دليل توقيع ويندوز وماك](docs/signing.ar.md) و[حالة المنصات](docs/platform-support.md) و[دليل الهاتف](docs/native.md) و[دليل الكمبيوتر](docs/desktop.md).

عند الترقية من 2.1.0 أو النسخة التجريبية، صدّر نسخة احتياطية أولًا. راجع صوت التنبيه والمنطقة الزمنية للمواقع التي أدخلتها يدويًا. [تفاصيل الترقية](release-notes/v3.0.0.md#عند-الترقية).

## التطوير

استخدم Node 24.20.0 وnpm 11.19.0 مع ملف القفل. شغّل خادم التطوير والمعاينة كلًا على حدة.

```sh
npm ci
npm run dev
npm run check
npm run build
npm run site
npm run site:preview
```

تجد التطبيق في `dist/` والموقع ثنائي اللغة في `dist-site/` ويتضمن التطبيق تحت `/app/`. استخدم HTTPS أو localhost. نفّذ اختبارات المتصفحات بعد بناء الإنتاج. يتطلب اختبار Electron جلسة رسومية.

```sh
npx --no-install playwright install chromium firefox webkit
npm run test:web
npm run test:engines
npm run test:reader
node scripts/test-daily.mjs
node scripts/test-site.mjs
node scripts/test-artwork.mjs
npm run desktop:test
npm run desktop:smoke
```

للتشغيل على الكمبيوتر استخدم `npm run desktop`. لاختبار الترقية ابنِ 2.1.0 بمعزل عن النسخة الحالية ثم شغّل `npm run test:upgrade -- /path/to/old/dist`. [نتائج الاختبارات](docs/qa-matrix.md) · [مقارنات المواقيت](docs/prayer-validation.md) · [تقرير النسخة التجريبية](docs/release-report.md).

## البنية والخصوصية

تعمل واجهات React وTypeScript في المتصفح وCapacitor وElectron. تُحسب المواقيت والتواريخ محليًا وتُفحص البيانات عند قراءتها. تفصل خدمات المنصات التعامل مع الحساسات والإشعارات ونوافذ الكمبيوتر. [البنية](ARCHITECTURE.md) · [نظام التصميم](DESIGN_SYSTEM.md).

بعد اكتمال التخزين الأول تعمل المدن والمصحف والتفسير والأذكار دون اتصال. يتلقى MP3Quran بيانات اتصال الشبكة عند طلب التلاوة. تتصل تحديثات الكمبيوتر الاختيارية بـGitHub عند إعدادها. قد يستخدم تحديد الموقع خدمات نظام التشغيل. اختر كلمة مرور لتشفير النسخ التي قد تحتوي على بيانات شخصية. [الأمان والإبلاغ الخاص](SECURITY.md).

طوّر المشروع [زياد محمد](https://github.com/fut0r) و[ArabDev](https://arabdev.site/). [المساهمة](CONTRIBUTING.md) · [رخصة الكود](LICENSE) · [نص تنزيل](https://tanzil.net/) · [مصادر البيانات والحقوق](DATA_SOURCES.md) · [تراخيص الأطراف الأخرى](THIRD_PARTY_LICENSES.md) · [الرسوم](ASSET_CREDITS.md).
