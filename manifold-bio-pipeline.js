document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  if (!window.gsap) {
    root.classList.remove('mf-anim');
    return;
  }
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* -- Pipeline bars -- */
  const STAGE = 100 / 3;
  const snap = (value) => [STAGE, STAGE * 2].reduce((out, line) => (Math.abs(value - line) < 0.5 ? line : out), value);
  const progressOf = (row) => snap(gsap.utils.clamp(0, 100, parseFloat(row.dataset.progress) || 0));
  const stageFor = (value) => {
    if (value < STAGE) return 'Discovery';
    if (value < STAGE * 2) return 'Lead optimization';
    return 'IND-enabling';
  };

  const head = document.querySelector('.pipeline_head');
  const stageLabels = head ? Array.from(head.querySelectorAll('.pipeline_label')).slice(-3) : [];
  const rows = gsap.utils.toArray('.pipeline_row');

  const boundaries = () => {
    if (stageLabels.length < 3) return [1 / 3, 2 / 3];
    const start = stageLabels[0].getBoundingClientRect().left;
    const span = head.getBoundingClientRect().right - start;
    if (span <= 0) return [1 / 3, 2 / 3];
    return stageLabels.slice(1).map((label) => (label.getBoundingClientRect().left - start) / span);
  };

  const toWidth = (value, [first, second]) => {
    if (value <= STAGE) return (value / STAGE) * first;
    if (value <= STAGE * 2) return first + ((value - STAGE) / STAGE) * (second - first);
    return second + ((value - STAGE * 2) / STAGE) * (1 - second);
  };

  const layoutBars = () => {
    const lines = boundaries();
    rows.forEach((row) => {
      const bar = row.querySelector('.pipeline_bar');
      if (bar) gsap.set(bar, { width: `${(toWidth(progressOf(row), lines) * 100).toFixed(3)}%` });
    });
  };

  rows.forEach((row) => {
    const track = row.querySelector('.pipeline_track');
    const name = row.querySelector('.pipeline_program');
    if (track && name) track.setAttribute('aria-label', `${name.textContent.trim()}: ${stageFor(progressOf(row))}`);
  });

  layoutBars();
  let resizeCall;
  window.addEventListener('resize', () => {
    if (resizeCall) resizeCall.kill();
    resizeCall = gsap.delayedCall(0.1, layoutBars);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutBars);

  if (!root.classList.contains('mf-anim')) return;

  /* -- Reveal -- */
  const prepare = (targets, y) => {
    const items = gsap.utils.toArray(targets);
    const natural = items.map((el) => parseFloat(getComputedStyle(el).opacity) || 1);
    gsap.set(items, { visibility: 'visible', opacity: 0, y });
    return { items, to: { opacity: (i) => natural[i], y: 0 } };
  };

  const onView = (trigger, tl) => {
    if (window.ScrollTrigger) {
      ScrollTrigger.create({ trigger, start: 'top 85%', once: true, onEnter: () => tl.play() });
    } else {
      tl.play();
    }
  };

  gsap.utils.toArray('.pipeline_group').forEach((group) => {
    const dot = group.querySelector('.pipeline_area .status-dot');
    const label = prepare(group.querySelectorAll('.pipeline_area-name'), 8);
    const programs = prepare(group.querySelectorAll('.pipeline_program'), 8);
    const bars = group.querySelectorAll('.pipeline_bar');
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
    if (dot) {
      gsap.set(dot, { visibility: 'visible', scale: 0 });
      tl.to(dot, { scale: 1, duration: 0.5, ease: 'back.out(2.2)' }, 0);
    }
    tl.to(label.items, { ...label.to, duration: 0.6 }, 0.05);
    tl.to(programs.items, { ...programs.to, duration: 0.6, stagger: 0.12 }, 0.1);
    gsap.set(bars, { scaleX: 0, transformOrigin: '0% 50%' });
    tl.to(bars, { scaleX: 1, duration: 1.4, ease: 'expo.out', stagger: 0.14 }, 0.15);
    onView(group, tl);
  });

  const cta = document.querySelector('.cta-card');
  if (cta) {
    const parts = prepare(cta.querySelectorAll('.status-dot, .cta-card_title, .cta-card_text, .cta-card_action'), 12);
    const tl = gsap.timeline({ paused: true });
    tl.to(parts.items, { ...parts.to, duration: 0.7, ease: 'power3.out', stagger: 0.08 });
    onView(cta, tl);
  }
});
