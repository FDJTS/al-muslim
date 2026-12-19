'use strict';

const get = id => document.getElementById(id);
const text = (id, content) => {
  const node = get(id);
  if (node.textContent !== content) node.textContent = content;
};
const label = (id, content) => {
  get(id).setAttribute('aria-label', content);
  get(id).title = content;
};
document.querySelectorAll('[data-action]').forEach(button => {
  button.addEventListener('click', () => window.widget.command(button.dataset.action));
});

let nextTime = null;
let lastSchedule;
let tick;
function countdown() {
  clearTimeout(tick);
  if (!nextTime || document.hidden) return;
  const seconds = Math.max(0, Math.ceil((nextTime - Date.now()) / 1000));
  text('countdown', [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':'));
  if (seconds) tick = setTimeout(countdown, 1000 - Date.now() % 1000);
}
document.addEventListener('visibilitychange', countdown);

const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
let preferredMode = 'system';
function applyTheme() {
  document.documentElement.dataset.mode = preferredMode === 'system'
    ? (systemTheme.matches ? 'dark' : 'light') : preferredMode;
}
systemTheme.addEventListener('change', applyTheme);

window.widget.onChange((kind, data, track) => {
  const ar = data.rtl;
  const documentRoot = document.documentElement;
  documentRoot.dir = ar ? 'rtl' : 'ltr';
  documentRoot.lang = ar ? 'ar' : 'en';
  preferredMode = data.mode;
  applyTheme();
  documentRoot.dataset.palette = data.palette;
  get(kind).hidden = false;
  label('close', ar ? 'إغلاق' : 'Close widget');

  if (kind === 'prayers') {
    text('heading', data.location);
    text('when', data.next?.tomorrow ? (ar ? 'غدًا' : 'Tomorrow') : (ar ? 'اليوم' : 'Today'));
    text('next', data.next ? data.next.name + '  ·  ' + data.next.time :
      (ar ? 'افتح التطبيق لمراجعة مواقيت الصلاة' : 'Open the app to review prayer times'));
    nextTime = data.next?.at;
    if (!data.next) text('countdown', '');
    countdown();
    const art = get('landscape');
    art.hidden = !data.next;
    const src = '/art/mobile/' + data.scene + '.svg';
    if (data.next && art.getAttribute('src') !== src) art.src = src;
    const schedule = JSON.stringify([data.prayers, data.next]);
    if (lastSchedule === schedule) return;
    lastSchedule = schedule;
    get('schedule').hidden = !data.prayers.length;
    get('schedule').replaceChildren(...data.prayers.flatMap(prayer => {
      const name = document.createElement('dt');
      const time = document.createElement('dd');
      name.textContent = prayer.name;
      time.textContent = prayer.time;
      if (!data.next?.tomorrow && prayer.name === data.next?.name && prayer.time === data.next.time) {
        name.className = time.className = 'active';
      }
      return [name, time];
    }));
  } else if (kind === 'reading') {
    text('heading', data.hijri);
    const plan = data.plan;
    text('title', plan?.name || (ar ? 'خطة الختمة' : 'Reading plan'));
    get('title').title = get('title').textContent;
    get('progress').hidden = !plan;
    get('progress').value = plan?.read ?? 0;
    text('read', plan ? plan.read + ' / 6236' : '');
    label('progress', ar ? 'تقدّم الختمة' : 'Khatma progress');
    text('remaining', !plan ? (ar ? 'ابدأ خطة قراءة' : 'Start a reading plan') :
      plan.read === 6236 ? (ar ? 'اكتملت الختمة' : 'Plan completed') :
        plan.today === 0 ? (ar ? 'اكتمل ورد اليوم' : 'Daily portion complete') :
          (ar ? 'المتبقّي اليوم ' : 'Left today ') + plan.today + (ar ? ' آية' : plan.today === 1 ? ' ayah' : ' ayahs'));
    text('morning', ar ? 'أذكار الصباح' : 'Morning adhkar');
    text('evening', ar ? 'أذكار المساء' : 'Evening adhkar');
  } else {
    text('heading', track?.artist || (ar ? 'تلاوة القرآن' : 'Recitation'));
    text('reader', track?.title || (ar ? 'افتح القرآن لبدء الاستماع' : 'Open the Quran to start listening'));
    get('reader').title = get('reader').textContent;
    get('controls').hidden = !track;
    get('play').hidden = !!track?.playing;
    get('pause').hidden = !track?.playing;
    get('next-track').disabled = !track?.hasNext;
    label('play', ar ? 'تشغيل' : 'Play');
    label('pause', ar ? 'إيقاف مؤقت' : 'Pause');
    label('previous', ar ? 'الآية السابقة' : 'Previous ayah');
    label('next-track', ar ? 'الآية التالية' : 'Next ayah');
  }
});
