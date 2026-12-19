// Navigation and screenshots stay usable when scripting is unavailable.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const menu = document.querySelector('.narrow');
document.addEventListener('click', event => {
  if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});

function tour(root) {
  const strip = root.querySelector('.selection');
  const controls = root.querySelector('.controls');
  const stage = root.querySelector('.slides');
  const buttons = Array.from(strip.children);
  const slides = Array.from(stage.children);
  const play = controls.querySelector('[data-play]');
  const rtl = document.documentElement.dir === 'rtl';
  const delta = rtl ? -1 : 1;
  let current = 0;
  let timer;
  let visible = false;
  let playing = !motion.matches;
  let hover = false;

  function schedule() {
    clearTimeout(timer);
    const running = playing && visible && !document.hidden && !hover;
    play.setAttribute('aria-label', playing ? play.dataset.pause : play.dataset.play);
    play.dataset.running = String(playing);
    stage.setAttribute('aria-live', running ? 'off' : 'polite');
    if (running) timer = setTimeout(() => show(current + 1), 6500);
  }
  function show(index,manual = false) {
    if (manual) playing = false;
    current = (index + slides.length) % slides.length;
    slides.forEach((item,i) => {
      item.hidden = i !== current;
      buttons[i].setAttribute('aria-pressed', String(i === current));
    });
    schedule();
  }
  function step(amount) {
    show(current + amount,true);
  }
  buttons.forEach((button,i) => button.addEventListener('click', () => show(i,true)));
  controls.querySelector('[data-prev]').addEventListener('click', () => step(-1));
  controls.querySelector('[data-next]').addEventListener('click', () => step(1));
  play.addEventListener('click', () => {
    playing = !playing;
    schedule();
  });
  root.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key) || event.target.closest('details')) return;
    event.preventDefault();
    if (event.key === 'Home' || event.key === 'End') show(event.key === 'Home' ? 0 : slides.length-1,true);
    else step(event.key === 'ArrowRight' ? delta : -delta);
    if (strip.contains(event.target)) buttons[current].focus();
    else if (stage.contains(event.target)) slides[current].querySelector('a').focus({preventScroll:true});
  });
  let start;
  stage.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.pointerType !== 'mouse') start = [event.clientX,event.clientY];
  });
  stage.addEventListener('pointercancel', () => { start = null; });
  stage.addEventListener('pointerup', event => {
    if (!start || !event.isPrimary) return;
    const [x,y] = start;
    start = null;
    const dx = x-event.clientX;
    if (Math.abs(dx)>45 && Math.abs(dx)>1.5*Math.abs(y-event.clientY)) step(Math.sign(dx)*delta);
  });
  stage.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') { hover = true; schedule(); }
  });
  stage.addEventListener('pointerleave', () => { hover = false; schedule(); });
  root.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible') && event.target!==play) { playing = false; schedule(); }
  });
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => { playing = false; schedule(); });
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    schedule();
  },{threshold:.2}).observe(stage);
  controls.hidden = strip.hidden = false;
  show(0);
}
const gallery = document.querySelector('.gallery');
if (gallery && 'IntersectionObserver' in window) {
  tour(gallery);
  const appear = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
      appear.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.story, .privacy .split, #get .split').forEach(el => appear.observe(el));
}
