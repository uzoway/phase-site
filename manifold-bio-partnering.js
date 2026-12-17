document.addEventListener('DOMContentLoaded', () => {
  if (!window.gsap) return;
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pillQuery = window.matchMedia('(max-width: 991px)');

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
      onUpdate: () => { target[prop] = scroller[axis]; }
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
    const STATE = 'color,backgroundColor,opacity';
    let active = links.findIndex((link) => link.classList.contains('is-active'));
    let locked = false;

    const snapshot = (el) => {
      const style = getComputedStyle(el);
      return { color: style.color, backgroundColor: style.backgroundColor, opacity: parseFloat(style.opacity) };
    };

    const paint = (link, on, instant) => {
      if (link.classList.contains('is-active') === on && !gsap.isTweening(link)) return;
      const from = snapshot(link);
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      if (instant || reduceMotion.matches) {
        gsap.set(link, { clearProps: STATE });
        return;
      }
      gsap.set(link, { clearProps: STATE });
      const to = snapshot(link);
      gsap.fromTo(link, from, {
        ...to,
        duration: pillQuery.matches ? 0.32 : 0.4,
        ease: on ? 'power2.out' : 'power2.inOut',
        overwrite: 'auto',
        clearProps: STATE
      });
    };

    const paintIndicator = () => gsap.set(indicator, { y: edges.a, height: edges.b - edges.a });

    const moveIndicator = (index, instant) => {
      if (pillQuery.matches) return;
      const box = links[index].getBoundingClientRect();
      const frame = list.getBoundingClientRect();
      const next = { a: box.top - frame.top, b: box.bottom - frame.top };
      const forward = index > active;
      if (instant || reduceMotion.matches) {
        gsap.killTweensOf(edges);
        Object.assign(edges, next);
        paintIndicator();
        return;
      }
      const lead = { duration: 0.42, ease: 'power3.out' };
      const trail = { duration: 0.62, ease: 'power3.out', delay: 0.06 };
      gsap.to(edges, { a: next.a, ...(forward ? trail : lead), overwrite: false, onUpdate: paintIndicator });
      gsap.to(edges, { b: next.b, ...(forward ? lead : trail), overwrite: false, onUpdate: paintIndicator });
    };

    const updateFades = () => {
      if (!pillQuery.matches) {
        nav.style.removeProperty('mask-image');
        nav.style.removeProperty('-webkit-mask-image');
        return;
      }
      const max = nav.scrollWidth - nav.clientWidth;
      const left = nav.scrollLeft > 2 ? 24 : 0;
      const right = nav.scrollLeft < max - 2 ? 24 : 0;
      const mask = `linear-gradient(90deg, transparent 0, #000 ${left}px, #000 calc(100% - ${right}px), transparent 100%)`;
      nav.style.maskImage = mask;
      nav.style.webkitMaskImage = mask;
    };

    const centerPill = (link, instant) => {
      if (!pillQuery.matches) return;
      const max = nav.scrollWidth - nav.clientWidth;
      if (max <= 0) return;
      const x = gsap.utils.clamp(0, max, link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2);
      if (Math.abs(x - nav.scrollLeft) < 1) return;
      if (instant || reduceMotion.matches) {
        nav.scrollLeft = x;
        updateFades();
        return;
      }
      tweenScroll('x', nav, x, { duration: 0.55, ease: 'power3.out', onUpdate: updateFades });
    };

    const setActive = (index, instant) => {
      if (index < 0 || index >= links.length) return;
      if (index === active && !instant) return;
      moveIndicator(index, instant || active === -1);
      links.forEach((link, i) => paint(link, i === index, instant));
      if (!pillQuery.matches) gsap.to(links[index], { x: 0, duration: instant ? 0 : 0.4, ease: 'power3.out' });
      active = index;
      centerPill(links[index], instant);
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
        const offset = stickyTop + (pillQuery.matches ? nav.offsetHeight + 24 : 0);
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

      link.addEventListener('pointerdown', () => {
        if (!pillQuery.matches) return;
        gsap.to(link, { scale: 0.96, duration: 0.14, ease: 'power2.out', overwrite: 'auto' });
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((type) => {
        link.addEventListener(type, () => {
          if (!pillQuery.matches) return;
          gsap.to(link, { scale: 1, duration: 0.45, ease: 'back.out(2.4)', overwrite: 'auto' });
        });
      });

      link.addEventListener('mouseenter', () => {
        if (pillQuery.matches || i === active) return;
        gsap.to(link, { x: 4, opacity: 0.8, duration: 0.3, ease: 'power3.out', overwrite: 'auto' });
      });
      link.addEventListener('mouseleave', () => {
        if (pillQuery.matches || i === active) return;
        gsap.to(link, { x: 0, opacity: 0.5, duration: 0.4, ease: 'power3.out', overwrite: 'auto', clearProps: 'opacity' });
      });
    });

    if (window.ScrollTrigger) {
      sections.forEach((section, i) => {
        if (!section) return;
        ScrollTrigger.create({
          trigger: section,
          start: 'top 45%',
          end: 'bottom 45%',
          onToggle: (self) => {
            if (self.isActive && !locked) setActive(i);
          }
        });
      });
      ScrollTrigger.addEventListener('refresh', () => {
        gsap.set(links, { x: 0, scale: 1 });
        if (active > -1) setActive(active, true);
        updateFades();
      });
    }

    nav.addEventListener('scroll', updateFades, { passive: true });
    pillQuery.addEventListener('change', () => {
      gsap.set(indicator, { clearProps: 'all' });
      gsap.set(links, { clearProps: 'transform,' + STATE });
      setActive(Math.max(active, 0), true);
      updateFades();
    });

    const hashIndex = sections.findIndex((section) => section && `#${section.id}` === window.location.hash);
    const start = hashIndex > -1 ? hashIndex : Math.max(active, 0);
    active = -1;
    setActive(start, true);
    updateFades();
    if (!pillQuery.matches) gsap.from(indicator, { autoAlpha: 0, duration: 0.6, ease: 'power2.out', delay: 0.2 });
  }

  /* -- Logo card hover -- */
  gsap.utils.toArray('.logo-card').forEach((card) => {
    const arrow = card.querySelector('.logo-card_arrow');
    const logo = card.querySelector('.logo-card_logo');
    card.addEventListener('mouseenter', () => {
      gsap.to(card, { y: -3, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
      gsap.to(arrow, { x: 5, duration: 0.4, ease: 'power3.out', overwrite: 'auto' });
      gsap.to(logo, { scale: 1.04, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
    });
    card.addEventListener('mouseleave', () => {
      gsap.to([card, arrow], { x: 0, y: 0, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
      gsap.to(logo, { scale: 1, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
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
  const dot = (parent, x, y, r, code) => {
    const [color, alpha] = PALETTE[code] || PALETTE.a;
    const c = make('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r, 'data-dot': '' });
    c.style.fill = `var(${color})`;
    if (alpha < 1) c.style.fillOpacity = alpha;
    parent.appendChild(c);
    return c;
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
  visuals.forEach((el) => {
    el.replaceChildren(builders[el.dataset.illustration]());
  });

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    visuals.forEach((el, index) => {
      const dots = el.querySelectorAll('[data-dot]');
      const lines = el.querySelectorAll('[data-brain-line]');
      const fill = el.querySelector('[data-brain-fill]');
      lines.forEach((line) => {
        const length = line.getTotalLength();
        gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
      });
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'expo.out' }
      });
      tl.from(dots, {
        x: () => gsap.utils.random(-18, 18),
        y: () => gsap.utils.random(-14, 14),
        scale: 0,
        opacity: 0,
        transformOrigin: '50% 50%',
        duration: 1.1,
        stagger: { amount: 0.7, from: 'random' }
      });
      if (fill) tl.from(fill, { opacity: 0, duration: 0.8, ease: 'power2.out' }, 0.3);
      if (lines.length) tl.to(lines, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.04 }, 0.35);
      if (window.ScrollTrigger) {
        ScrollTrigger.create({
          trigger: el.closest('.process') || el,
          start: 'top 80%',
          once: true,
          onEnter: () => gsap.delayedCall((index % 4) * 0.12, () => tl.play())
        });
      } else {
        tl.play();
      }
    });
  });
});
