# توقيع نسخ المسلم 3.0.0 قبل النشر

[بيئة التوقيع على GitHub](https://github.com/fut0r/al-muslim/settings/environments/31388023089/edit) مخصصة للفرع `release/3.0.0` والوسم `v3.0.0` وتحتاج مراجعة `fut0r`. يمكن للمالك الموافقة على تشغيله الخاص. راجع رقم الالتزام والتغييرات قبل الموافقة. لا ترسل أي مفتاح أو كلمة مرور في محادثة أو تذكرة أو مستودع، ولا تضعها في متغيرات عامة. أضفها إلى **Environment secrets** في `desktop-signing` فقط.

## Windows

اختر مسارًا واحدًا بحسب البلد ونوع الشهادة. شهادة الاختبار الذاتية لا تمنح ثقة عامة.

### السحابة

تحقق من [أهلية Microsoft Artifact Signing](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart) قبل الاشتراك. خدمة Public Trust للأفراد متاحة حاليًا في الولايات المتحدة وكندا. للمنظمات قائمة دول أوسع. يلزم اشتراك Azure مؤهل، والتحقق من الهوية وإنشاء حساب توقيع وملف شهادة **Public Trust**.

1. أنشئ تطبيق Microsoft Entra وربطه بهوية GitHub عبر [OIDC](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure). امنحه دور `Artifact Signing Certificate Profile Signer` على ملف الشهادة المحدد.
2. استخدم المُصدر `https://token.actions.githubusercontent.com` والجمهور `api://AzureADTokenExchange`. صيغة الموضوع التقليدية لهذا المستودع هي `repo:fut0r/al-muslim:environment:desktop-signing`. طابق [صيغة الموضوع الفعلية](https://docs.github.com/en/actions/reference/security/oidc) إذا فُعّلت المعرّفات الثابتة أو تخصيص الموضوع.
3. ضع القيم التالية في **Environment variables** في البيئة نفسها. لا يحتاج هذا المسار كلمة مرور Azure.

| المتغير | القيمة |
| --- | --- |
| `WINDOWS_SIGNING_PROVIDER` | `azure` |
| `AZURE_CLIENT_ID` | معرّف تطبيق Entra |
| `AZURE_TENANT_ID` | معرّف الدليل |
| `AZURE_SUBSCRIPTION_ID` | معرّف الاشتراك |
| `AZURE_SIGNING_ENDPOINT` | عنوان HTTPS الإقليمي المنسوخ من حساب التوقيع |
| `AZURE_SIGNING_ACCOUNT` | اسم حساب التوقيع |
| `AZURE_SIGNING_PROFILE` | اسم ملف شهادة الثقة العامة |

### شهادة من جهة موثوقة

إذا كان لديك بالفعل ملف PFX موثوق لتوقيع البرامج ومسموح بتصدير مفتاحه الخاص واستخدامه بهذه الطريقة، اختر `WINDOWS_SIGNING_PROVIDER=pfx`. أضف الملف المشفر بكلمة مرور بصيغة Base64 إلى سر `WIN_CSC_LINK` وكلمة مروره إلى `WIN_CSC_KEY_PASSWORD`. إذا كان المفتاح على USB أو داخل HSM أو لدى مزود سحابي آخر فاستخدم تكامل المزود أو جهاز توقيع مخصصًا. لا تحاول استخراج المفتاح. يلزم ربط ذلك المسار بالمشروع قبل تشغيل التوقيع.

## macOS

للتوزيع المباشر بصيغتي DMG وZIP، يلزم فريق مشترك في Apple Developer Program. ينشئ صاحب الحساب شهادة [Developer ID Application](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/). صدّر هوية التوقيع مع مفتاحها الخاص من Keychain Access إلى ملف P12 محمي بكلمة مرور. يلزم تفعيل المصادقة الثنائية لحساب Apple وإنشاء [كلمة مرور خاصة بالتطبيق](https://support.apple.com/en-us/102654) من إعدادات الحساب.

| السر | القيمة |
| --- | --- |
| `CSC_LINK` | ملف P12 مع المفتاح الخاص بترميز Base64 |
| `CSC_KEY_PASSWORD` | كلمة مرور تصدير الملف |
| `APPLE_ID` | بريد حساب Apple المصرح له بالتوثيق |
| `APPLE_TEAM_ID` | معرّف الفريق في بوابة المطورين |
| `APPLE_APP_SPECIFIC_PASSWORD` | كلمة المرور الخاصة بالتطبيق، مع إبقاء كلمة مرور الحساب الرئيسية سرية |

يرسل سير العمل التطبيق وملفات DMG إلى [خدمة التوثيق لدى Apple](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution). ويتحقق من التوقيع والتذكرة لكل معمارية. توقيع iOS يحتاج إعدادات مستقلة.

## مفتاح تحديث مشترك للأنظمة الثلاثة

يحتاج التحقق من التحديثات إلى زوج Ed25519 مستقل ويجب الاحتفاظ به للإصدارات التالية. إذا كانت لديك مفاتيح منشورة فاستعمل الزوج المطابق لها. لا تنشئ بديلًا تلقائيًا. عند الإنشاء الأول يمكن لصاحب المشروع تشغيل الأوامر التالية في Bash على جهاز موثوق، خارج شجرة المشروع وبعيدًا عن مجلدات المزامنة. يلزم OpenSSL 3 و[GitHub CLI](https://cli.github.com/manual/gh_secret_set) بحساب المالك. احتفظ بنسخة احتياطية مشفّرة من الملف وكلمة مروره في موضعين آمنين.

```bash
set -euo pipefail
umask 077
mkdir al-muslim-release-keys
cd al-muslim-release-keys
openssl genpkey -algorithm ED25519 -aes-256-cbc -out updates.pem
openssl pkey -in updates.pem -pubout -outform DER -out public.der
openssl pkcs8 -in updates.pem -topk8 -nocrypt -outform DER \
  | openssl base64 -A \
  | gh secret set DESKTOP_UPDATE_SIGNING_KEY -R fut0r/al-muslim --env desktop-signing
gh variable set DESKTOP_UPDATE_PUBLIC_KEY -R fut0r/al-muslim --env desktop-signing \
  --body "$(openssl base64 -A -in public.der)"
```

استخدم نفس نمط الإدخال المباشر للملفات المحمية، واختر فقط الملف المطابق لمسار التوقيع. أدخل كلمات المرور في واجهة GitHub من دون وضعها في سطر الأوامر.

```bash
openssl base64 -A -in DeveloperID.p12 | gh secret set CSC_LINK -R fut0r/al-muslim --env desktop-signing
openssl base64 -A -in Windows.pfx | gh secret set WIN_CSC_LINK -R fut0r/al-muslim --env desktop-signing
```

## تشغيل المراجعة

بعد نجاح البناء غير الموقّع على الالتزام ذاته، افتح [Desktop](https://github.com/fut0r/al-muslim/actions/workflows/desktop.yml) واختر `Run workflow` ثم `release/3.0.0` مع تفعيل `sign`. راجع الالتزام قبل الموافقة على بيئة التوقيع. لن ينشر هذا التشغيل إصدارًا. يفحص سير العمل توقيع Windows والختم الزمني وملفات macOS وتوقيعات التحديث وSHA-256 ويولّد SBOM وإثباتات المصدر. أبقِ ملفات `.sig` و`.sha256` بجوار كل حزمة.

راجع [نتائج الاختبار](stable-3.0.0.md) و[قائمة الاعتماد](release-checklist.md) قبل النشر. تبقى موافقة نشر الإصدار وإطلاق الموقع خطوة بشرية منفصلة عن السماح بالتوقيع.
