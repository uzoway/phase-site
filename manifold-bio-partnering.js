document.addEventListener('DOMContentLoaded', () => {
  if (!window.gsap) return;
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pillQuery = window.matchMedia('(max-width: 991px)');
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const EASE = 'power4.out';

  /* -- Smooth scroll -- */
  const scroller = { y: 0, x: 0 };
  const tweenScroll = (axis, el, to, vars) => {
    const prop = axis === 'y' ? 'scrollTop' : 'scrollLeft';
    const target = el === window ? document.scrollingElement : el;
    scroller[axis] = target[prop];
    gsap.killTweensOf(scroller, axis);
    return gsap.to(scroller, {
      [axis]: to,
      ...vars,
      onUpdate: () => {
        target[prop] = scroller[axis];
        if (vars.onUpdate) vars.onUpdate();
      }
    });
  };

  /* -- Section nav -- */
  const nav = document.querySelector('[data-section-nav]');
  if (nav) {
    const list = nav.querySelector('.section-nav_list');
    const indicator = nav.querySelector('.section-nav_indicator');
    const links = gsap.utils.toArray(nav.querySelectorAll('[data-section-link]'));
    const sections = links.map((link) => document.getElementById(link.dataset.sectionLink));
    const edges = { a: 0, b: 0 };
    const STATE = 'color,opacity';
    let active = links.findIndex((link) => link.classList.contains('is-active'));
    let pills = pillQuery.matches;
    let locked = false;
    let width = window.innerWidth;

    const snapshot = (el) => {
      const style = getComputedStyle(el);
      return { color: style.color, opacity: parseFloat(style.opacity) };
    };

    const paint = (link, on, instant) => {
      if (on) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      if (link.classList.contains('is-active') === on) return;
      const from = snapshot(link);
      link.classList.toggle('is-active', on);
      gsap.killTweensOf(link, STATE);
      gsap.set(link, { clearProps: STATE });
      if (instant || reduceMotion.matches) return;
      gsap.fromTo(link, from, {
        ...snapshot(link),
        duration: pills ? 0.35 : 0.4,
        ease: 'power2.out',
        clearProps: STATE
      });
    };

    const paintEdges = () => gsap.set(indicator, { y: edges.a, height: edges.b - edges.a });

    const moveLine = (index, instant, previous) => {
      const box = links[index].getBoundingClientRect();
      const frame = list.getBoundingClientRect();
      const next = { a: box.top - frame.top, b: box.bottom - frame.top };
      if (instant || reduceMotion.matches || previous < 0) {
        gsap.killTweensOf(edges);
        Object.assign(edges, next);
        paintEdges();
        return;
      }
      const forward = index > previous;
      const lead = { duration: 0.42, ease: 'power3.out' };
      const trail = { duration: 0.62, ease: 'power3.out', delay: 0.06 };
      gsap.to(edges, { a: next.a, ...(forward ? trail : lead), overwrite: false, onUpdate: paintEdges });
      gsap.to(edges, { b: next.b, ...(forward ? lead : trail), overwrite: false, onUpdate: paintEdges });
    };

    const movePill = (index, instant) => {
      const link = links[index];
      const to = { x: link.offsetLeft, width: link.offsetWidth };
      if (instant || reduceMotion.matches) {
        gsap.killTweensOf(indicator);
        gsap.set(indicator, to);
        return;
      }
      gsap.to(indicator, { ...to, duration: 0.5, ease: EASE, overwrite: 'auto' });
    };

    const updateFades = () => {
      if (!pills) {
        list.style.removeProperty('mask-image');
        list.style.removeProperty('-webkit-mask-image');
        return;
      }
      const max = list.scrollWidth - list.clientWidth;
      const left = gsap.utils.clamp(0, 24, list.scrollLeft);
      const right = gsap.utils.clamp(0, 24, max - list.scrollLeft);
      const mask = `linear-gradient(90deg, transparent 0, #000 ${left.toFixed(1)}px, #000 calc(100% - ${right.toFixed(1)}px), transparent 100%)`;
      list.style.maskImage = mask;
      list.style.webkitMaskImage = mask;
    };

    const centerPill = (link, instant) => {
      const max = list.scrollWidth - list.clientWidth;
      if (max <= 0) return;
      const x = gsap.utils.clamp(0, max, link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2);
      if (Math.abs(x - list.scrollLeft) < 1) return;
      if (instant || reduceMotion.matches) {
        list.scrollLeft = x;
        updateFades();
        return;
      }
      tweenScroll('x', list, x, { duration: 0.5, ease: EASE, onUpdate: updateFades });
    };

    const setActive = (index, instant) => {
      if (index < 0 || index >= links.length) return;
      if (index === active && !instant) return;
      const previous = active;
      active = index;
      links.forEach((link, i) => paint(link, i === index, instant));
      if (pills) {
        movePill(index, instant);
        centerPill(links[index], instant);
      } else {
        moveLine(index, instant, previous);
        gsap.to(links[index], { x: 0, duration: instant ? 0 : 0.4, ease: 'power3.out' });
      }
    };

    const layout = () => {
      pills = pillQuery.matches;
      gsap.killTweensOf([indicator, edges]);
      gsap.killTweensOf(scroller, 'x');
      gsap.set(indicator, { clearProps: 'all' });
      gsap.set(links, { clearProps: 'transform,backgroundColor' });
      if (pills) gsap.set(links, { backgroundColor: 'transparent' });
      const current = Math.max(active, 0);
      active = -1;
      setActive(current, true);
      updateFades();
    };

    const readerLine = () => {
      const stickyTop = parseFloat(getComputedStyle(nav).top) || 0;
      return Math.max(stickyTop + nav.offsetHeight + 32, window.innerHeight * 0.45);
    };

    const spy = () => {
      if (locked) return;
      const line = readerLine();
      let index = 0;
      sections.forEach((section, i) => {
        if (section && section.getBoundingClientRect().top <= line) index = i;
      });
      setActive(index);
    };

    links.forEach((link, i) => {
      link.addEventListener('click', (event) => {
        const section = sections[i];
        if (!section) return;
        event.preventDefault();
        event.stopPropagation();
        locked = true;
        setActive(i);
        const stickyTop = parseFloat(getComputedStyle(nav).top) || 0;
        const offset = stickyTop + (pills ? nav.offsetHeight + 24 : 0);
        const top = Math.max(0, section.getBoundingClientRect().top + window.scrollY - offset);
        let tween;
        const done = () => {
          locked = false;
          window.removeEventListener('wheel', cancel);
          window.removeEventListener('touchstart', cancel);
          history.replaceState(null, '', `#${section.id}`);
        };
        const cancel = () => {
          if (tween) tween.kill();
          done();
        };
        if (reduceMotion.matches) {
          window.scrollTo(0, top);
          done();
          return;
        }
        window.addEventListener('wheel', cancel, { passive: true });
        window.addEventListener('touchstart', cancel, { passive: true });
        const distance = Math.abs(top - window.scrollY);
        tween = tweenScroll('y', window, top, {
          duration: gsap.utils.clamp(0.6, 1.1, distance / 1600),
          ease: 'power3.inOut',
          onComplete: done
        });
      });

      link.addEventListener('mouseenter', () => {
        if (pills || !canHover.matches || i === active) return;
        gsap.to(link, { x: 4, opacity: 0.8, duration: 0.3, ease: 'power3.out', overwrite: 'auto' });
      });
      link.addEventListener('mouseleave', () => {
        if (pills || !canHover.matches || i === active) return;
        gsap.to(link, { x: 0, opacity: 0.5, duration: 0.4, ease: 'power3.out', overwrite: 'auto', clearProps: 'opacity' });
      });
    });

    ['touchstart', 'wheel'].forEach((type) => {
      list.addEventListener(type, () => gsap.killTweensOf(scroller, 'x'), { passive: true });
    });
    list.addEventListener('scroll', updateFades, { passive: true });
    pillQuery.addEventListener('change', layout);

    if (window.ScrollTrigger) {
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: spy });
      ScrollTrigger.addEventListener('refresh', () => {
        if (window.innerWidth === width) return;
        width = window.innerWidth;
        layout();
      });
    }

    const hashIndex = sections.findIndex((section) => section && `#${section.id}` === window.location.hash);
    if (hashIndex > -1) active = hashIndex;
    layout();
    if (!pills) gsap.from(indicator, { autoAlpha: 0, duration: 0.6, ease: 'power2.out', delay: 0.2 });
  }

  /* -- Logo card hover -- */
  gsap.utils.toArray('.logo-card').forEach((card) => {
    const arrow = card.querySelector('.logo-card_arrow');
    const glow = { x: 100, y: 100, s: 1 };
    let inside = false;
    const paintGlow = () => {
      card.style.backgroundImage = `radial-gradient(${(161.13 * glow.s).toFixed(2)}% ${(92.29 * glow.s).toFixed(2)}% at ${glow.x.toFixed(2)}% ${glow.y.toFixed(2)}%, var(--_color---primary--tint) 0%, var(--_color---neutral--white) 100%)`;
    };
    card.addEventListener('mouseenter', () => {
      if (!canHover.matches || reduceMotion.matches) return;
      inside = true;
      gsap.to(glow, { s: 1.18, duration: 0.7, ease: 'power3.out', overwrite: 'auto', onUpdate: paintGlow });
      if (arrow) gsap.to(arrow, { x: 4, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
    });
    card.addEventListener('mousemove', (event) => {
      if (!inside) return;
      const box = card.getBoundingClientRect();
      const px = ((event.clientX - box.left) / box.width) * 100;
      const py = ((event.clientY - box.top) / box.height) * 100;
      gsap.to(glow, {
        x: gsap.utils.interpolate(100, px, 0.35),
        y: gsap.utils.interpolate(100, py, 0.35),
        duration: 0.9,
        ease: 'power3.out',
        overwrite: 'auto',
        onUpdate: paintGlow
      });
    });
    card.addEventListener('mouseleave', () => {
      if (!inside) return;
      inside = false;
      gsap.to(glow, {
        x: 100,
        y: 100,
        s: 1,
        duration: 0.8,
        ease: 'power3.out',
        overwrite: 'auto',
        onUpdate: paintGlow,
        onComplete: () => card.style.removeProperty('background-image')
      });
      if (arrow) gsap.to(arrow, { x: 0, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
    });
  });

  /* -- Illustrations -- */
  const ART = window.MF_ILLUSTRATIONS;
  if (!ART) return;
  const NS = 'http://www.w3.org/2000/svg';
  const PALETTE = {
    a: ['--_color---primary--primary', 1],
    b: ['--_color---primary--primary', 0.3],
    c: ['--_color---pipeline--brain', 1],
    d: ['--_color---illustration--orange', 1],
    e: ['--_color---illustration--plum', 1],
    f: ['--_color---illustration--mint', 1],
    g: ['--_color---pipeline--heart', 1]
  };
  const make = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  };
  const points = (str) => str.trim().split(/\s+/).map((p) => {
    const code = /^[a-z]/.test(p) ? p[0] : null;
    const [x, y] = (code ? p.slice(1) : p).split(',').map(Number);
    return { code, x, y };
  });
  const layers = new WeakMap();
  const layer = (parent, code) => {
    if (!layers.has(parent)) layers.set(parent, {});
    const cache = layers.get(parent);
    if (!cache[code]) {
      const [color, alpha] = PALETTE[code];
      const g = make('g');
      g.style.fill = `var(${color})`;
      if (alpha < 1) g.style.fillOpacity = alpha;
      parent.appendChild(g);
      cache[code] = g;
    }
    return cache[code];
  };
  const dot = (parent, x, y, r, code) => {
    layer(parent, PALETTE[code] ? code : 'a').appendChild(make('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r }));
  };
  const svgFrame = (w, h, fade) => {
    const svg = make('svg', { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'xMidYMid meet', role: 'presentation', focusable: 'false' });
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.overflow = 'visible';
    if (fade) {
      const edge = `${((fade / w) * 100).toFixed(1)}%`;
      const mask = `linear-gradient(90deg, transparent 0, #000 ${edge}, #000 calc(100% - ${edge}), transparent 100%)`;
      svg.style.maskImage = mask;
      svg.style.webkitMaskImage = mask;
    }
    return svg;
  };
  const antibody = (parent, ox, oy, tail) => {
    const g = make('g', { transform: `translate(${ox} ${oy})` });
    points(ART.antibody.a).forEach((p) => dot(g, p.x, p.y, 1.35, 'a'));
    points(ART.antibody.b).forEach((p) => dot(g, p.x, p.y, 1.35, 'b'));
    points(ART.antibody.x).forEach((p) => dot(g, p.x, p.y, 1.35, tail));
    parent.appendChild(g);
    return g;
  };

  const builders = {
    pool: () => {
      const svg = svgFrame(245, 68, 82);
      const pill = points(ART.pill);
      points(ART.pool).forEach((p) => pill.forEach((d) => dot(svg, p.x + d.x, p.y + d.y, 1.3, p.code)));
      return svg;
    },
    library: () => {
      const svg = svgFrame(234, 68, 82);
      const halfA = points(ART.halfA);
      const halfB = points(ART.halfB);
      ART.library.trim().split(/\s+/).forEach((entry) => {
        const isB = entry[0] === '1';
        const tail = isB ? entry[1] : null;
        const [x, y] = entry.slice(isB ? 2 : 1).split(',').map(Number);
        (isB ? halfB : halfA).forEach((d) => dot(svg, x + d.x, y + d.y, 0.63, d.code === 'x' ? tail : (d.code || 'a')));
      });
      return svg;
    },
    lead: () => {
      const svg = svgFrame(180, 68);
      ['c', 'd', 'c'].forEach((tail, i) => antibody(svg, 5 + i * 61, 1.5, tail));
      return svg;
    },
    candidate: () => {
      const svg = svgFrame(128, 69);
      antibody(svg, 0, 2, 'c');
      const brain = make('g', { transform: 'translate(62 0)', 'data-brain': '' });
      const defs = make('defs');
      const id = `mf-brain-${Math.random().toString(36).slice(2, 8)}`;
      const grad = make('radialGradient', { id, cx: '50%', cy: '50%', r: '60%' });
      const s1 = make('stop', { offset: '0%' });
      const s2 = make('stop', { offset: '100%' });
      s1.style.stopColor = 'var(--_color---primary--tint)';
      s2.style.stopColor = 'var(--_color---neutral--white)';
      grad.append(s1, s2);
      defs.appendChild(grad);
      svg.appendChild(defs);
      const fill = make('path', { d: ART.brainFill, fill: `url(#${id})`, 'data-brain-fill': '' });
      brain.appendChild(fill);
      ART.brainLines.forEach((d) => {
        const line = make('path', { d, fill: 'none', 'stroke-width': '1.17', 'stroke-linecap': 'round', 'data-brain-line': '' });
        line.style.stroke = 'var(--_color---primary--primary)';
        brain.appendChild(line);
      });
      svg.appendChild(brain);
      return svg;
    }
  };

  const visuals = gsap.utils.toArray('[data-illustration]').filter((el) => builders[el.dataset.illustration]);

  const timelines = new Map();

  const build = (el) => {
    if (timelines.has(el)) return timelines.get(el);
    el.replaceChildren(builders[el.dataset.illustration]());
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
    timelines.set(el, tl);
    if (reduceMotion.matches) return tl;
    const dots = el.querySelectorAll('circle');
    const lines = el.querySelectorAll('[data-brain-line]');
    const fill = el.querySelector('[data-brain-fill]');
    lines.forEach((line) => {
      const length = line.getTotalLength();
      gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
    });
    tl.from(dots, {
      x: () => gsap.utils.random(-18, 18),
      y: () => gsap.utils.random(-14, 14),
      scale: 0,
      transformOrigin: '50% 50%',
      duration: 1.1,
      stagger: { amount: 0.7, from: 'random' }
    });
    if (fill) tl.from(fill, { opacity: 0, duration: 0.8, ease: 'power2.out' }, 0.3);
    if (lines.length) tl.to(lines, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.04 }, 0.35);
    return tl;
  };

  const played = new Set();
  const animate = (el, index) => {
    if (played.has(el)) return;
    played.add(el);
    const tl = build(el);
    gsap.delayedCall((index % 4) * 0.12, () => tl.play());
  };

  if (!window.ScrollTrigger || window.matchMedia('(min-width: 992px)').matches) {
    const idle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 400 }) : setTimeout(fn, 60));
    const queue = [...visuals];
    const next = () => {
      const el = queue.shift();
      if (!el) return;
      animate(el, visuals.indexOf(el));
      idle(next);
    };
    const start = () => idle(next);
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return;
  }
  visuals.forEach((el, index) => {
    const trigger = el.closest('.process') || el;
    ScrollTrigger.create({ trigger, start: 'top bottom', end: 'max', once: true, onEnter: () => build(el) });
    ScrollTrigger.create({ trigger, start: 'top 80%', end: 'max', once: true, onEnter: () => animate(el, index) });
  });
});
