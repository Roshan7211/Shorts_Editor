/* The ad renderer. Every position is a pure function of t — see index.html. */
(function () {
  const AD = window.AD;
  const FPS = AD.fps || 30;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, p) => a + (b - a) * p;
  const eOut = (p) => 1 - Math.pow(1 - p, 3);
  const eOut5 = (p) => 1 - Math.pow(1 - p, 5);
  const eInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const eBack = (p) => 1 + 2.5 * Math.pow(p - 1, 3) + 1.5 * Math.pow(p - 1, 2);
  const bell = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2));
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ------------------------------------------------------------ colour --- */
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const alpha = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
  const lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  const P = AD.palette;
  let ink = mix(P.primary, '#000000', 0.45);
  if (contrast(ink, P.light) < 7) ink = mix(ink, '#000000', 0.5);
  let accentOnLight = contrast(P.accent, P.light) > 3 ? P.accent : mix(P.accent, '#000000', 0.45);
  if (contrast(accentOnLight, P.light) < 3) accentOnLight = P.primary;
  const vars = {
    '--primary': P.primary, '--accent': P.accent, '--dark': P.dark, '--light': P.light,
    '--on-dark': '#FFF8F3',
    '--dark-glow': mix(mix(P.primary, P.dark, 0.5), '#000000', 0.1),
    '--dark-mid': mix(P.primary, P.dark, 0.82),
    '--accent-hi': mix(P.accent, '#FFFFFF', 0.45), '--accent-lo': mix(P.accent, '#000000', 0.22),
    '--accent-a95': alpha(P.accent, 0.95), '--accent-a35': alpha(P.accent, 0.35), '--accent-a38': alpha(P.accent, 0.38),
    '--accent-a45': alpha(P.accent, 0.45), '--accent-a50': alpha(P.accent, 0.5),
    '--primary-a60': alpha(P.primary, 0.6),
    '--dark-a55': alpha(P.dark, 0.55), '--dark-a70': alpha(P.dark, 0.7), '--dark-a85': alpha(P.dark, 0.85),
    '--light-deep': mix(P.light, P.primary, 0.07), '--light-a92': alpha(P.light, 0.92), '--light-a70': alpha(P.light, 0.7),
    '--light-a0': alpha(P.light, 0),
    '--ink': ink, '--ink-soft': mix(ink, P.light, 0.3), '--accent-on-light': accentOnLight,
    '--shadow-a16': alpha(mix(P.primary, '#000000', 0.4), 0.16), '--shadow-a18': alpha(mix(P.primary, '#000000', 0.4), 0.18),
    '--on-accent': lum(P.accent) > 0.4 ? mix(P.primary, '#000000', 0.55) : '#FFFFFF',
    '--display': "'AdDisplay', Georgia, serif", '--display-accent': "'AdAccent', 'AdDisplay', Georgia, serif",
    '--body': '"Avenir Next", "Helvetica Neue", Helvetica, sans-serif',
    '--display-case': AD.fonts.upper ? 'uppercase' : 'none',
  };
  for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);
  $('fonts').textContent =
    `@font-face { font-family: AdDisplay; src: url("${AD.fonts.display}"); }\n` +
    (AD.fonts.accent ? `@font-face { font-family: AdAccent; src: url("${AD.fonts.accent}"); }` : '');

  /* ------------------------------------------------------------ helpers --- */
  function el(tag, cls, parent, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /**
   * How wide anything to be read may be. The frame is 1080, but a phone taller than 9:16 shows a 9:16
   * video with its sides cropped — about 886px of it on a 9:19.5 screen — so text keeps well inside that.
   */
  const SAFE = 840;
  /** The highest anything to be read may start: the apps put their own tabs and search across the top. */
  const TOP = 240;

  /** Headline + accent as two lines of animatable words, shrunk until no line is wider than `max`. */
  function headline(parent, scene, cls, top, size, max = SAFE, icon = null) {
    const box = el('div', 'center headline ' + (cls || ''), parent);
    box.style.top = top + 'px';
    const lines = [];
    const words = [];
    for (const [text, extra] of [[scene.headline, ''], [scene.accent, 'accent-word']]) {
      if (!text) continue;
      const line = el('div', '', box);
      line.style.whiteSpace = 'nowrap';
      // A product's icon before its name, as the store lists it.
      if (icon && !lines.length) words.push(el('span', 'word', line, `<img class="name-icon" src="${icon}" alt="">`));
      lines.push(line);
      for (const w of text.split(' ')) {
        const span = el('span', 'word ' + extra, line, esc(w));
        line.appendChild(document.createTextNode(' '));
        words.push(span);
      }
    }
    box.dataset.size = size;
    fitters.push(() => {
      let s = size;
      box.style.setProperty('--hsize', s + 'px');
      while (s > 40 && lines.some((l) => textWidth(l) > max)) {
        s -= 4;
        box.style.setProperty('--hsize', s + 'px');
      }
    });
    return { box, words };
  }
  const fitters = [];

  /**
   * Width of the text itself. scrollWidth can't be used: on centred text the
   * overflow spills both ways and Chrome reports the box width instead.
   */
  function textWidth(e) {
    const r = document.createRange();
    r.selectNodeContents(e);
    return r.getBoundingClientRect().width;
  }

  /** Keeps a line of small caps on one line by shrinking it, never by wrapping or clipping. */
  function fitLine(e, max = SAFE) {
    fitters.push(() => {
      e.style.whiteSpace = 'nowrap';
      let size = parseFloat(getComputedStyle(e).fontSize);
      while (size > 16 && textWidth(e) > max) {
        size -= 1;
        e.style.fontSize = size + 'px';
      }
    });
  }

  /** Places `e` just under `box` once the headline has been sized, however many lines it took. */
  function below(e, box, gap, after) {
    fitters.push(() => {
      const top = box.offsetTop + box.offsetHeight + gap;
      e.style.top = top + 'px';
      if (after) after(top + e.offsetHeight);
    });
  }

  function reveal(words, t, start, stagger = 0.1, dur = 0.55, dist = 46) {
    words.forEach((w, i) => {
      const p = eOut(prog(t, start + i * stagger, start + i * stagger + dur));
      w.style.opacity = p;
      w.style.transform = `translateY(${(1 - p) * dist}px) rotateX(${(1 - p) * -50}deg)`;
      w.style.filter = p < 1 ? `blur(${(1 - p) * 10}px)` : 'none';
    });
  }
  function fadeUp(e, t, start, dur = 0.6, dist = 30, mul = 1) {
    const p = eOut(prog(t, start, start + dur));
    e.style.opacity = p * mul;
    e.style.transform = `translateY(${(1 - p) * dist}px)`;
  }
  function show(e, v) {
    e.style.display = v <= 0.001 ? 'none' : '';
    e.style.opacity = v;
  }

  const ICONS = {
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    brush: '<path d="M4 20c2.5 0 4-1.5 4-3.5S6.5 13 5 14.5 4 18 4 20z"/><path d="M8.5 15.5 19 5a1.8 1.8 0 0 0-2.5-2.5L6 13"/>',
    trace: '<path d="M3 17c3-6 6 2 9-4s6 2 9-4" stroke-dasharray="2.5 2.5"/><circle cx="21" cy="9" r="1.6"/>',
    print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    gift: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zm0 0s2-5 4.5-3.5S15 8 12 8z"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    map: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.5.7 4 2.6 4 6"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.5-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
    umbrella: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.5a2.5 2.5 0 0 1-5 0"/><path d="M12 3v-1"/>',
    shirt: '<path d="M9 3 4 6l2 4 2-1v12h8V9l2 1 2-4-5-3c0 1.7-1.3 3-3 3S9 4.7 9 3z"/>',
  };

  /* --------------------------------------------------------- timeline --- */
  const scenes = AD.scenes;
  const cuts = scenes.slice(1).map((s) => s.start);
  const events = { ticks: [], chimes: [], swooshes: [] };
  const root = $('scenes');

  /** 1 while the scene is on screen, with a crossfade either side of it. */
  function sceneVis(t, i) {
    const s = scenes[i];
    const fin = i === 0 ? 1 : prog(t, s.start - 0.3, s.start + 0.2);
    const fout = i === scenes.length - 1 ? 1 : 1 - prog(t, s.end - 0.3, s.end + 0.2);
    return Math.min(fin, fout);
  }

  /* ------------------------------------------------------------- hero --- */
  function buildHero(s, i) {
    const layer = el('div', 'layer', root);
    const morph = scenes[i + 1] && scenes[i + 1].kind === 'carousel' && s.images[0] &&
      scenes[i + 1].images[0] && scenes[i + 1].images[0].src === s.images[0].src;
    const persp = el('div', 'hero-persp', layer);
    let img = null, orb = null, iconRig = null;
    if (s.images[0]) {
      img = el('div', 'hero-img', persp, `<img src="${s.images[0].src}"><div class="hero-shade"></div>`);
    } else if (!world) {
      orb = el('div', 'hero-orb', layer);
      iconRig = el('div', 'icon-rig', layer);
      iconRig.style.top = '820px';
      iconRig.innerHTML = AD.icon
        ? `<div class="icon"><img src="${AD.icon}"><div class="shine"></div></div>`
        : `<div class="icon monogram"><span class="mono">${esc(AD.name.slice(0, 1))}</span><div class="shine"></div></div>`;
    }
    const eyebrow = el('div', 'center eyebrow', layer, esc(s.eyebrow));
    eyebrow.style.top = TOP + 10 + 'px';
    const head = headline(layer, s, '', TOP + 86, 104);
    const sub = el('div', 'center sub', layer, esc(s.sub));
    below(sub, head.box, 26);
    fitLine(eyebrow);
    const D = s.end - s.start;

    return (t) => {
      const lt = t - s.start;
      const vis = morph ? (t < s.end + 0.02 ? 1 : 0) : sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      const tOut = 1 - prog(lt, D - 0.6, D - 0.3);
      if (img) {
        const a = eOut(prog(lt, 0, D - 0.5));
        const k = morph ? eInOut(prog(lt, D - 0.6, D)) : 0;
        const scale = lerp(lerp(1.2, 1.04, a), 0.5185, k);
        const ry = lerp(-9, 0, a) * (1 - k), rx = lerp(4, 0, a) * (1 - k);
        img.style.transform = `translateY(${k * 33}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${scale})`;
        img.style.borderRadius = `${(k * 34) / scale}px`;
        img.firstElementChild.nextElementSibling.style.opacity = 1 - k;
      } else if (iconRig) {
        const ip = eBack(prog(lt, 0.2, 1.1));
        iconRig.style.transform = `translateY(${Math.sin(lt * 1.6) * 12}px) rotateY(${lerp(-60, 0, ip) + Math.sin(lt * 1.2) * 10}deg) rotateX(${lerp(30, 0, ip)}deg) scale(${lerp(0.5, 1, ip)})`;
        iconRig.style.opacity = prog(lt, 0.2, 0.5);
        iconRig.querySelector('.shine').style.backgroundPosition = `${lerp(130, -30, prog(lt, 1.0, 2.0))}% 0`;
        orb.style.transform = `scale(${1 + 0.08 * Math.sin(lt * 1.3)})`;
      }
      fadeUp(eyebrow, lt, 0.1, 0.5, 30, tOut);
      eyebrow.style.letterSpacing = `${lerp(0.6, 0.32, eOut(prog(lt, 0.1, 1.1)))}em`;
      reveal(head.words, lt, 0.38, 0.11, 0.6);
      head.box.style.opacity = tOut;
      head.box.style.transform = `translateY(${(1 - tOut) * -30}px)`;
      fadeUp(sub, lt, 0.9, 0.6, 20, tOut);
    };
  }

  /* --------------------------------------------------------- carousel --- */
  function buildCarousel(s, i) {
    const layer = el('div', 'layer', root);
    const persp = el('div', 'ring-persp', layer);
    const ring = el('div', 'ring', persp);
    const cards = s.images.map((im) => el('div', 'card', ring, `<img src="${im.src}">`));
    const morphed = i > 0 && scenes[i - 1].kind === 'hero' && scenes[i - 1].images[0] &&
      s.images[0] && scenes[i - 1].images[0].src === s.images[0].src;
    let count = null, statLabel = null, head = null;
    const eyebrow = el('div', 'center eyebrow', layer, esc(s.eyebrow));
    if (s.stat) {
      count = el('div', 'center headline', layer, '<span class="gold"></span>');
      count.style.top = '130px';
      count.style.setProperty('--hsize', '150px');
      statLabel = el('div', 'center', layer, `<span class="accent-word" style="font-size:64px;color:var(--on-dark)">${esc(s.stat.label)}</span>`);
      statLabel.style.top = '300px';
      eyebrow.style.top = '402px';
      eyebrow.style.fontSize = '24px';
    } else {
      eyebrow.style.top = '150px';
      head = headline(layer, s, '', 215, 84);
    }
    fitLine(eyebrow);
    const chip = el('div', 'chip', layer, '<i></i><span></span>');
    const chipText = chip.querySelector('span');
    const D = s.end - s.start;
    const R = 1010;
    const steps = Math.max(0, Math.min(cards.length - 1, Math.floor((D - 1.1) / 0.62)));
    for (let k = 0; k < steps; k++) events.ticks.push(s.start + 0.45 + k * 0.62 + 0.45);

    return (t) => {
      const lt = t - s.start;
      const fin = i === 0 ? 1 : prog(t, s.start - 0.45, s.start + 0.1);
      const exit = i === scenes.length - 1 ? 0 : eInOut(prog(t, s.end - 0.35, s.end + 0.2));
      const vis = Math.min(fin, 1 - exit);
      show(layer, vis);
      if (!vis) return;
      layer.style.opacity = 1;
      let st = 0;
      for (let k = 0; k < steps; k++) st += eInOut(prog(lt, 0.45 + k * 0.62, 0.45 + k * 0.62 + 0.5));
      const tilt = eInOut(prog(lt, 0, 1)) * 5;
      const bob = Math.sin(lt * 1.6) * 10 * prog(lt, 0, 0.8);
      ring.style.transform = `translateY(${bob}px) translateZ(${-R + exit * 900}px) rotateX(${-tilt}deg)`;
      ring.style.filter = exit > 0 ? `blur(${exit * 14}px)` : 'none';
      ring.style.opacity = 1 - exit;
      const others = prog(t, s.start - 0.4, s.start + 0.2);
      cards.forEach((c, n) => {
        const ang = (n - st) * 36;
        const cs = Math.cos((ang * Math.PI) / 180);
        c.style.transform = `rotateY(${ang}deg) translateZ(${R}px)`;
        c.style.filter = `brightness(${(0.22 + 0.78 * Math.pow(Math.max(0, cs), 2.2)).toFixed(3)})`;
        c.style.opacity = n === 0 ? (morphed ? (t >= s.start ? 1 : 0) : others) : others;
        c.style.display = cs < -0.05 ? 'none' : '';
      });
      const txtOut = 1 - prog(t, s.end - 0.35, s.end - 0.05);
      if (count) {
        count.firstChild.textContent = Math.round(eOut(prog(lt, 0.2, 1.4)) * s.stat.value) + (s.stat.suffix || '');
        fadeUp(count, lt, 0.2, 0.6, 40, txtOut);
        fadeUp(statLabel, lt, 0.35, 0.6, 30, txtOut);
        fadeUp(eyebrow, lt, 0.5, 0.6, 20, txtOut);
      } else {
        fadeUp(eyebrow, lt, 0.2, 0.5, 20, txtOut);
        reveal(head.words, lt, 0.3, 0.1, 0.55);
        head.box.style.opacity = txtOut;
      }
      const front = ((Math.round(st) % cards.length) + cards.length) % cards.length;
      const label = s.labels[front] || '';
      chipText.textContent = label;
      const frac = Math.abs(st - Math.round(st));
      const chipIn = eBack(prog(lt, 0.3, 0.8));
      chip.style.display = label ? '' : 'none';
      chip.style.opacity = chipIn * (1 - frac * 1.6) * txtOut;
      chip.style.transform = `translateX(-50%) scale(${(0.7 + 0.3 * chipIn) * (1 - frac * 0.12)})`;
    };
  }

  /* ------------------------------------------------------------- wall --- */
  function buildWall(s, i) {
    const layer = el('div', 'layer bg-light', root);
    const persp = el('div', 'wall-persp', layer);
    const plane = el('div', 'plane', persp);
    const tiles = [];
    for (let n = 0; n < 77; n++) {
      const im = s.images[(n * 7 + 3) % s.images.length];
      tiles.push(el('div', 'tile', plane, `<img src="${im.src}">`));
    }
    el('div', 'fog', layer);
    const panel = el('div', 'panel', layer);
    const eyebrow = el('div', 'eyebrow', panel, esc(s.eyebrow));
    fitLine(eyebrow, 720);
    const hbox = el('div', '', panel);
    const head = headline(hbox, s, '', 0, 88);
    head.box.style.position = 'relative';
    head.box.style.left = head.box.style.right = '0';
    const sub = el('div', 'sub', panel, esc(s.sub));
    if (!s.sub) sub.style.display = 'none';
    const LIFT = 38;
    const D = s.end - s.start;
    events.swooshes.push(s.start + 1.5);

    return (t) => {
      const lt = t - s.start;
      const vis = sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      const sw = eOut5(prog(lt, -0.1, 1.6));
      const ax = lerp(74, 54, sw), az = lerp(-44, -30, sw);
      const ty = lerp(900, 0, sw) - lt * 70;
      plane.style.transform = `translateY(360px) rotateX(${ax}deg) rotateZ(${az}deg) scale(${lerp(1.6, 1.25, sw)}) translateY(${ty}px)`;
      const lp = eBack(prog(lt, 1.5, 2.3)) - eInOut(prog(lt, D - 0.7, D - 0.1));
      const c = tiles[LIFT];
      c.style.transform = `translateZ(${lp * 150}px) scale(${1 + lp * 0.08})`;
      c.style.boxShadow = `0 ${16 + lp * 60}px ${34 + lp * 70}px var(--shadow-a18), 0 0 0 ${lp * 5}px ${alpha(P.accent, clamp(lp))}`;
      const pIn = eBack(prog(lt, 0.3, 1.1));
      panel.style.transform = `perspective(1200px) translateY(${(1 - pIn) * -60}px) rotateX(${(1 - pIn) * 25}deg)`;
      panel.style.opacity = prog(lt, 0.3, 0.7);
      fadeUp(eyebrow, lt, 0.5, 0.5, 16);
      reveal(head.words, lt, 0.65, 0.1, 0.6);
      fadeUp(sub, lt, 1.4, 0.6, 20);
    };
  }

  /* ----------------------------------------------------------- device --- */

  /**
   * Frames of screen recordings, loaded as they are needed and dropped once
   * played: a few seconds of 720p frames decoded at once would be gigabytes.
   */
  const frames = new Map();
  function frameImage(src) {
    let entry = frames.get(src);
    if (!entry) {
      const img = new Image();
      img.src = src;
      entry = { img, ready: false };
      entry.loading = img.decode().catch(() => {}).then(() => { entry.ready = true; });
      frames.set(src, entry);
      if (frames.size > 90) frames.delete(frames.keys().next().value);
    }
    return entry;
  }

  /** Draws `img` to fill the rect, cropping the overflow — CSS object-fit: cover. */
  function cover(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const k = Math.max(w / iw, h / ih);
    const sw = w / k, sh = h / k;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }

  /**
   * A web capture has no status bar, and on a phone the app would sit below
   * one. Drawing it — 9:41, signal, battery — plus the home indicator is what
   * makes a browser capture read as the app on an iPhone.
   */
  /*
   * The screen texture is 720x1560 for an iPhone's 430x932 points: 1.674px a
   * point. A capture is the app's own area; around it go the status bar (59pt)
   * and the home-indicator strip (34pt), as iOS lays them out.
   */
  const PT = 1560 / 932;
  const STATUS_H = Math.round(59 * PT);
  const HOME_H = Math.round(34 * PT);
  const ISLAND = { w: 126 * PT, h: 37 * PT, y: 11 * PT };

  function statusBar(ctx, W, top) {
    const ink = lum(top) > 0.45 ? '#0b0b0c' : '#ffffff';
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, STATUS_H);
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    // Centred on the island's middle, in the "ears" either side of it.
    const cy = ISLAND.y + ISLAND.h / 2;
    const ear = (W - ISLAND.w) / 4;
    ctx.font = '600 29px -apple-system, "SF Pro Text", "Helvetica Neue", Helvetica, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('9:41', ear + 6, cy + 1);
    const right = W - ear;
    // Signal: four rising bars.
    for (let b = 0; b < 4; b++) {
      const h = 7 + b * 3.4;
      ctx.beginPath();
      ctx.roundRect(right - 58 + b * 8.5, cy + 8 - h, 6, h, 1.5);
      ctx.fill();
    }
    // Wi-Fi: a dot and two arcs.
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    for (const r of [7, 13.5]) {
      ctx.beginPath();
      ctx.arc(right - 11, cy + 9, r, Math.PI * 1.27, Math.PI * 1.73);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(right - 11, cy + 7, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Battery, full.
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.roundRect(right + 9, cy - 9, 40, 19, 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(right + 50.5, cy - 3.5, 3, 7, 1.5);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.roundRect(right + 12, cy - 6, 34, 13, 3.5);
    ctx.fill();
  }

  /** The home-indicator strip: the app's own bottom colour, and the bar (134x5pt, 8pt up). */
  function homeIndicator(ctx, W, H, bottom) {
    ctx.fillStyle = bottom;
    ctx.fillRect(0, H - HOME_H, W, HOME_H);
    ctx.fillStyle = lum(bottom) > 0.45 ? 'rgba(0,0,0,.85)' : 'rgba(255,255,255,.9)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 67 * PT, H - 13 * PT, 134 * PT, 5 * PT, 2.5 * PT);
    ctx.fill();
  }

  function buildDevice(s, i) {
    const layer = el('div', 'layer', root);
    if (world) {
      // The world is the backdrop.
    } else if (s.backdrop) {
      el('div', 'bg-img', layer, `<img src="${s.backdrop}">`);
      el('div', 'tint', layer);
    } else {
      el('div', 'layer bg-dark', layer);
    }
    const floor = el('div', 'floor', layer);
    if (world) floor.style.display = 'none';
    const D = s.end - s.start;
    const screens = s.images.slice(0, 5);

    let phone3d = null;
    if (window.Phone3D && screens.length) {
      const canvas = el('canvas', 'phone3d', layer);
      canvas.width = 1080;
      canvas.height = 1920;
      phone3d = window.Phone3D.createPhone(canvas, { accent: P.accent });
      if (!phone3d) canvas.remove();
    }
    const head = headline(layer, s, '', TOP, 80);
    const sub = el('div', 'center sub', layer, esc(s.sub));
    below(sub, head.box, 18);
    if (!phone3d) return buildCssDevice(s, i, layer, head, sub, D);
    // Labels name each screen in a chip over the foot of the phone, and the phone is shown bigger.
    const caps = (s.labels || []).filter(Boolean);
    const chip = caps.length ? el('div', 'cap-chip', layer) : null;
    if (chip) {
      Object.assign(chip.style, {
        position: 'absolute', left: '540px', top: '1408px', transform: 'translateX(-50%)', whiteSpace: 'nowrap',
        background: '#FFFDF9', color: 'var(--primary)', fontSize: '46px', fontWeight: '700', padding: '20px 40px 20px 34px',
        borderRadius: '999px', boxShadow: '0 14px 40px rgba(20,8,4,.38)', display: 'flex', alignItems: 'center', gap: '18px',
      });
    }
    let chipText = '';

    // Each screen holds for a while, then the next swipes in over it. A
    // recording holds for as long as it plays; all holds stretch or shrink
    // together to fill the scene.
    const SWIPE = 0.5;
    const want = screens.map((im) => (im.clip ? Math.min(im.clip.count / im.clip.fps, 8) : 1.6));
    const room = Math.max(0.6 * screens.length, D - 0.5 - (screens.length - 1) * SWIPE);
    const k = room / want.reduce((a, b) => a + b, 0);
    const starts = [];
    let cursor = 0;
    for (const w of want) {
      starts.push(cursor);
      cursor += w * k + SWIPE;
    }
    starts.slice(1).forEach((st) => events.swooshes.push(s.start + st - SWIPE + 0.05));
    screens.forEach((im) => { if (!im.clip) preload.push(im.src); });

    const ctx = phone3d.screen.getContext('2d');
    const SW = phone3d.screen.width, SH = phone3d.screen.height;
    /** The picture on screen `n` at local time `lt`: a still, or this moment's frame of its recording. */
    const sourceFor = (n, lt) => {
      const im = screens[n];
      if (!im.clip) return frameImage(im.src);
      // Recordings start once the phone has landed, and rest on their last frame.
      // Time is snapped to the output frame first: with motion blur both
      // sub-frames must show the same recording frame, or a scroll doubles up
      // instead of blurring.
      const snapped = Math.floor((lt + s.start) * FPS + 1e-6) / FPS - s.start;
      const f = clamp(Math.floor((snapped - Math.max(starts[n], 0.9)) * im.clip.fps + 1e-6), 0, im.clip.count - 1);
      return frameImage(`${im.clip.base}f${String(f + 1).padStart(4, '0')}.jpg`);
    };
    const paintScreen = (n, img, x, shade) => {
      const im = screens[n];
      ctx.save();
      ctx.translate(x, 0);
      ctx.fillStyle = im.top || '#000';
      ctx.fillRect(0, 0, SW, SH);
      if (im.statusBar) {
        // The capture is exactly the app's area, so this fits without cropping.
        cover(ctx, img, 0, STATUS_H, SW, SH - STATUS_H - HOME_H);
        statusBar(ctx, SW, im.top || '#ffffff');
        homeIndicator(ctx, SW, SH, im.bottom || im.top || '#ffffff');
      } else {
        cover(ctx, img, 0, 0, SW, SH);
      }
      if (shade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.fillRect(0, 0, SW, SH);
      }
      ctx.restore();
    };
    let lastKey = '';

    return (t) => {
      const lt = t - s.start;
      const vis = sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      reveal(head.words, lt, 0.25, 0.1, 0.6);
      fadeUp(sub, lt, 0.8, 0.6, 20);

      // Which screen is up, and how far the next one has swiped in.
      let n = 0;
      while (n + 1 < screens.length && lt >= starts[n + 1] - SWIPE) n++;
      let cur = n, p = 0;
      if (n > 0 && lt < starts[n]) {
        cur = n - 1;
        p = eInOut(prog(lt, starts[n] - SWIPE, starts[n]));
      }
      const a = sourceFor(cur, lt);
      const b = p > 0 ? sourceFor(cur + 1, lt) : null;

      const land = eBack(prog(lt, 0.1, 1.2));
      const turn = eInOut(prog(lt, 1.2, D));
      const pose = {
        rx: lerp(28, 7, land) - turn * 4,
        ry: lerp(-75, -20, land) + Math.sin(lt * 1.1) * 5 * prog(lt, 1.0, 1.8) + turn * 26,
        rz: lerp(-10, -2, land),
        // A little below the middle: the headline above it starts lower than the apps' own top bar.
        y: 60 + (1 - land) * 160 + Math.sin(lt * 1.6) * 8,
        scale: caps.length ? 1.1 + 0.03 * turn : 0.97 + 0.05 * turn,
      };
      if (chip) {
        // The chip changes with the screen: out as a screen swipes away, in with the next.
        const shown = caps[Math.min(p > 0.5 ? cur + 1 : cur, caps.length - 1)] || '';
        if (shown !== chipText) {
          chipText = shown;
          chip.innerHTML = `<span style="width:18px;height:18px;border-radius:50%;background:var(--accent);display:inline-block"></span>${esc(shown)}`;
        }
        const swap = p > 0 ? Math.abs(p - 0.5) * 2 : 1;
        const inn = eBack(prog(lt, 0.6, 1.1));
        chip.style.opacity = Math.min(inn, swap);
        chip.style.transform = `translateX(-50%) scale(${(0.8 + 0.2 * inn) * (0.9 + 0.1 * swap)})`;
      }
      floor.style.opacity = 0.8 * land;
      layer.querySelector('.phone3d').style.opacity = prog(lt, 0.05, 0.35);

      const paint = () => {
        const key = `${cur}|${p.toFixed(3)}|${a.img.src}|${b ? b.img.src : ''}`;
        const changed = key !== lastKey;
        if (changed) {
          lastKey = key;
          paintScreen(cur, a.img, -p * SW * 0.3, p * 0.35);
          if (b) {
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,.35)';
            ctx.shadowBlur = 40;
            paintScreen(cur + 1, b.img, (1 - p) * SW, 0);
            ctx.restore();
          }
          // The Dynamic Island sits over whatever is on screen.
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.roundRect(SW / 2 - ISLAND.w / 2, ISLAND.y, ISLAND.w, ISLAND.h, ISLAND.h / 2);
          ctx.fill();
        }
        phone3d.draw({ ...pose, screenChanged: changed });
      };
      if (a.ready && (!b || b.ready)) return paint();
      return Promise.all([a.loading, b && b.loading]).then(paint);
    };
  }

  /** The flat phone, for when WebGL isn't available: CSS 3D, two screenshots and a flip. */
  function buildCssDevice(s, i, layer, head, sub, D) {
    const persp = el('div', 'phone-persp', layer);
    const phone = el('div', 'phone', persp);
    const screen = el('div', 'screen', phone);
    const shots = s.images.slice(0, 2).map((im) => el('img', '', screen));
    shots.forEach((img, n) => (img.src = s.images[n].src));
    el('div', 'island', screen);
    const glare = el('div', 'glare', screen);
    // Text stays above the phone.
    layer.appendChild(head.box);
    layer.appendChild(sub);
    const flipAt = D * 0.55;
    if (shots.length > 1) events.swooshes.push(s.start + flipAt - 0.2);

    return (t) => {
      const lt = t - s.start;
      const vis = sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      const p = eBack(prog(lt, 0.1, 1.2));
      const sway = Math.sin(lt * 1.1) * 9 * prog(lt, 1.0, 1.8);
      const flip = shots.length > 1 ? eInOut(prog(lt, flipAt - 0.35, flipAt + 0.35)) : 0;
      const spin = Math.sin(flip * Math.PI) * 28;
      phone.style.transform = `translateY(${(1 - p) * 160 + Math.sin(lt * 1.6) * 8}px) rotateX(${lerp(28, 6, p)}deg) rotateY(${lerp(-75, -16, p) + sway + spin}deg) rotateZ(${lerp(-10, -2, p)}deg)`;
      phone.style.opacity = prog(lt, 0.05, 0.35);
      if (shots[1]) shots[1].style.opacity = flip;
      glare.style.backgroundPosition = `${lerp(120, -40, prog(lt, 0.8, 2.2))}% 0`;
      reveal(head.words, lt, 0.25, 0.1, 0.6);
      fadeUp(sub, lt, 0.8, 0.6, 20);
    };
  }

  /* --------------------------------------------------------- features --- */
  function buildFeatures(s, i) {
    const layer = el('div', 'layer', root);
    if (world) {
      // The world is the backdrop.
    } else if (s.backdrop) {
      el('div', 'bg-img', layer, `<img src="${s.backdrop}">`);
      el('div', 'tint', layer);
    } else {
      el('div', 'layer bg-dark', layer);
    }
    const head = headline(layer, s, '', TOP, 90);
    const sub = el('div', 'center sub', layer, esc(s.sub));
    const pills = s.pills.slice(0, 3);
    // Fewer pills leave more room: the stack moves down to stay centred in what's left.
    const drop = (3 - pills.length) * 55;
    const floor = el('div', 'floor', layer);
    floor.style.top = 1150 + drop + 'px';
    const persp = el('div', 'paper-persp', layer);
    const rig = el('div', 'rig', persp);
    rig.style.top = 400 + drop + 'px';
    let sheet2 = null, sheet3 = null, glossEl = null;
    const im = s.images[0];
    if (im) {
      sheet3 = el('div', 'sheet back', rig);
      sheet2 = el('div', 'sheet back', rig);
      sheet2.style.background = mix(P.light, '#FFFFFF', 0.5);
      const top = el('div', 'sheet top', rig, `<img class="${im.w / im.h > 0.62 ? 'cover' : ''}" src="${im.src}">`);
      glossEl = el('div', 'glare', top);
    } else {
      rig.style.left = '350px';
      rig.style.width = rig.style.height = '380px';
      rig.style.top = 520 + drop + 'px';
      rig.innerHTML = AD.icon
        ? `<div class="icon"><img src="${AD.icon}"><div class="shine"></div></div>`
        : `<div class="icon monogram"><span class="mono">${esc(AD.name.slice(0, 1))}</span><div class="shine"></div></div>`;
      glossEl = rig.querySelector('.shine');
    }
    // The picture starts under the copy, however much copy there is.
    const baseTop = parseFloat(rig.style.top);
    below(sub, head.box, 22, (bottom) => {
      // ...but never so low that it runs into the pills.
      const pillsTop = 1236 + drop;
      const top = Math.min(Math.max(baseTop, (s.sub ? bottom : bottom - 40) + 50), pills.length ? pillsTop - (im ? 770 : 430) : 1e9);
      rig.style.top = top + 'px';
      floor.style.top = top + (im ? 750 : 400) + 'px';
    });
    const pillEls = pills.map((p, n) => {
      const e = el('div', 'pill', layer, `<div class="ic"><svg viewBox="0 0 24 24">${ICONS[p.icon] || ICONS.sparkle}</svg></div>${esc(p.text)}`);
      e.style.top = 1236 + drop + n * 114 + 'px';
      return e;
    });
    const D = s.end - s.start;
    events.swooshes.push(s.start + 0.35);
    pills.forEach((_, n) => events.chimes.push(s.start + 1.5 + n * 0.28));

    return (t) => {
      const lt = t - s.start;
      const vis = sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      reveal(head.words, lt, 0.25, 0.2, 0.6);
      fadeUp(sub, lt, 0.9, 0.6, 20);
      const fl = eBack(prog(lt, 0.35, 1.35));
      const sway = Math.sin((lt - 1.35) * 1.1) * 10 * prog(lt, 1.15, 1.95);
      const lift = Math.sin(lt * 1.7) * 8;
      rig.style.transform = `translateY(${lift + (1 - fl) * 120}px) rotateX(${lerp(30, 9, fl)}deg) rotateY(${lerp(-95, -14, fl) + sway}deg) rotateZ(${lerp(-12, -3, fl)}deg)`;
      rig.style.opacity = prog(lt, 0.35, 0.65);
      if (sheet2) {
        const spread = eOut(prog(lt, 1.05, 1.85));
        sheet2.style.transform = `translateZ(${-10 - spread * 14}px) rotateZ(${spread * 3.5}deg) translate(${spread * 10}px, ${spread * 6}px)`;
        sheet3.style.transform = `translateZ(${-20 - spread * 28}px) rotateZ(${spread * 7}deg) translate(${spread * 22}px, ${spread * 12}px)`;
      }
      glossEl.style.backgroundPosition = `${lerp(120, -40, prog(lt, 1.2, 2.8))}% 0`;
      floor.style.opacity = 0.8 * fl;
      pillEls.forEach((e, n) => {
        const p = eOut5(prog(lt, 1.5 + n * 0.28, 2.35 + n * 0.28));
        e.style.opacity = p;
        e.style.transform = `perspective(1000px) translateZ(${(1 - p) * -500}px) rotateX(${(1 - p) * 70}deg) translateY(${(1 - p) * 60}px)`;
      });
    };
  }

  /* -------------------------------------------------------------- end --- */
  function buildEnd(s, i) {
    const layer = el('div', world ? 'layer' : 'layer bg-dark', root);
    const persp = el('div', 'end-persp', layer);
    const spots = [
      { x: -60, y: 180, z: -700, ry: 28, rz: -8 }, { x: 820, y: 120, z: -900, ry: -30, rz: 7 },
      { x: -120, y: 1200, z: -800, ry: 32, rz: 6 }, { x: 880, y: 1150, z: -650, ry: -26, rz: -6 },
      { x: 390, y: -260, z: -1300, ry: 0, rz: 3 },
    ];
    const floaters = world ? [] : (AD.floaters || []).slice(0, spots.length).map((src) => el('div', 'floater', persp, `<img src="${src}">`));
    if (!world) el('div', 'glow', layer);
    const rig = el('div', 'icon-rig', layer);
    rig.style.top = 420 - END_LIFT + 'px';
    // With a world, the app icon is a 3D object there, lined up with this spot.
    if (world) rig.style.visibility = 'hidden';
    rig.innerHTML = AD.icon
      ? `<div class="icon"><img src="${AD.icon}"><div class="shine"></div></div>`
      : `<div class="icon monogram"><span class="mono">${esc(AD.name.slice(0, 1))}</span><div class="shine"></div></div>`;
    const shine = rig.querySelector('.shine');
    // Narrower than a headline: the apps put their own buttons down the right-hand edge at this height.
    const title = headline(layer, { headline: s.headline || AD.name, accent: '' }, '', 900 - END_LIFT, 124, 800);
    // Gold on a golden sky disappears; over the world the name is white.
    if (!world) title.box.querySelectorAll('.word').forEach((w) => w.classList.add('gold'));
    const tag = el('div', 'center eyebrow', layer, esc(s.sub));
    tag.style.top = 1075 - END_LIFT + 'px';
    // As narrow as the name above it, for the same reason.
    fitLine(tag, 800);
    tag.style.fontSize = '30px';
    tag.style.letterSpacing = '.3em';
    const cta = el('div', 'cta', layer, `<span>${esc(AD.cta)}</span><div class="sweep"></div>`);
    cta.style.top = 1250 - END_LIFT + 'px';
    const sweep = cta.querySelector('.sweep');
    // The stores' own badges where the app is on them; otherwise the words.
    // The stores' own badges where the app is on them, and the website by
    // name beneath them; with neither, the words of the brief.
    const badges = AD.badges || [];
    // An availability that begins with an asterisk is small print for the button above it, and is shown whole.
    const smallPrint = /^\s*\*/.test(AD.availability || '');
    const stores = badges.length
      ? el('div', 'badges', layer, badges.map((b) => `<img src="${b.src}" style="height:${b.height}px" alt="">`).join(''))
      : el('div', 'center sub', layer, esc(AD.website && !smallPrint ? AD.website : AD.availability));
    stores.style.top = (badges.length ? 1410 : 1418) - END_LIFT + 'px';
    if (!badges.length) stores.style.fontSize = AD.website && !smallPrint ? '40px' : '30px';
    const site = badges.length && AD.website ? el('div', 'center site', layer, esc(AD.website)) : null;
    if (site) site.style.top = `${1410 - END_LIFT + Math.max(...badges.map((b) => b.height)) + 34}px`;
    events.chimes.push(s.start + 1.5);

    return (t) => {
      const lt = t - s.start;
      const vis = sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      spots.forEach((f, n) => {
        if (!floaters[n]) return;
        const p = eOut(prog(lt, 0, 1.3));
        const drift = Math.sin(lt * 0.8 + n) * 18;
        floaters[n].style.transform = `translate3d(${f.x}px, ${f.y + drift + (1 - p) * 160}px, ${f.z + (1 - p) * -400}px) rotateY(${f.ry + lt * 2}deg) rotateZ(${f.rz}deg)`;
        floaters[n].style.opacity = 0.55 * p;
        floaters[n].style.filter = `blur(${2 + (-f.z - 600) / 120}px) brightness(.8)`;
      });
      const ip = eBack(prog(lt, 0.2, 1.1));
      const settle = prog(lt, 0.9, 1.7);
      rig.style.transform = `translateY(${Math.sin(lt * 1.6) * 10}px) rotateX(${lerp(35, 0, ip) + Math.cos(lt * 1.1) * 6 * settle}deg) rotateY(${lerp(-70, 0, ip) + Math.sin(lt * 1.3) * 12 * settle}deg) scale(${lerp(0.55, 1, ip)})`;
      rig.style.opacity = prog(lt, 0.2, 0.5);
      shine.style.backgroundPosition = `${lerp(130, -30, prog(lt, 1.0, 1.9))}% 0`;
      const ti = eOut(prog(lt, 0.8, 1.5));
      title.box.style.opacity = ti;
      title.box.style.transform = `translateY(${(1 - ti) * 40}px) scale(${0.94 + 0.06 * ti})`;
      title.box.style.letterSpacing = `${(1 - ti) * 0.08}em`;
      fadeUp(tag, lt, 1.2, 0.6, 20);
      const cp = eBack(prog(lt, 1.5, 2.2));
      const pulse = 1 + Math.max(0, Math.sin((lt - 2.3) * 4.2)) * 0.035 * prog(lt, 2.3, 2.7);
      cta.style.opacity = prog(lt, 1.5, 1.8);
      cta.style.transform = `translateX(-50%) perspective(900px) rotateX(${(1 - cp) * 60}deg) scale(${(0.7 + 0.3 * cp) * pulse})`;
      sweep.style.backgroundPosition = `${lerp(130, -30, prog(lt, 2.4, 3.2))}% 0`;
      fadeUp(stores, lt, 1.9, 0.6, 16);
      if (site) fadeUp(site, lt, 2.15, 0.6, 16);
    };
  }

  /* -------------------------------------------------------- statement --- */
  /** Big kinetic type over the world: a hook, a problem, a promise. The world does the rest. */
  function buildStatement(s, i) {
    const layer = el('div', 'layer statement', root);
    const eyebrow = el('div', 'center eyebrow', layer, esc(s.eyebrow));
    eyebrow.style.top = TOP + 10 + 'px';
    fitLine(eyebrow);
    // A square picture among a statement's is the icon of what it names.
    const icon = s.images.find((im) => im.w && im.w === im.h);
    const head = headline(layer, s, '', TOP + 86, 124, SAFE, icon ? icon.src : null);
    const sub = el('div', 'center sub', layer, esc(s.sub));
    below(sub, head.box, 30);
    const D = s.end - s.start;
    return (t) => {
      const lt = t - s.start;
      const vis = sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      const out = prog(lt, D - 0.55, D - 0.1);
      fadeUp(eyebrow, lt, 0.15, 0.5, 26, 1 - out);
      reveal(head.words, lt, 0.3, 0.12, 0.65, 70);
      head.box.style.opacity = 1 - out;
      head.box.style.transform = `translateY(${-out * 60}px) scale(${1 + out * 0.06})`;
      head.box.style.filter = out > 0 ? `blur(${out * 12}px)` : 'none';
      fadeUp(sub, lt, 0.95, 0.6, 22, 1 - out);
    };
  }

  /* ------------------------------------------------------------ icons --- */
  /**
   * TikTok, Reels and Shorts lay their own caption and buttons over about the
   * bottom quarter of the frame. The end card sits this much higher than the
   * middle, so its button and store badge are clear of them.
   */
  const END_LIFT = 100;

  /** Where the icons scene puts each feature's tile; the world lines its 3D tiles up with it. */
  const LAYOUT = {
    iconRow: (n, count) => ({ x: 250, y: 1010 + (n - (Math.min(count, 3) - 1) / 2) * 300, size: 230 }),
    endIcon: { x: 540, y: 610 - END_LIFT, size: 380 },
  };

  function buildIcons(s, i) {
    const layer = el('div', 'layer', root);
    const head = headline(layer, s, '', TOP, 90);
    const sub = el('div', 'center sub', layer, esc(s.sub));
    below(sub, head.box, 22);
    const pills = s.pills.slice(0, 3);
    const rows = pills.map((p, n) => {
      const spot = LAYOUT.iconRow(n, pills.length);
      // Without a world there are no 3D tiles, so the row brings a flat one.
      const flat = world ? '' : `<div class="ic"><svg viewBox="0 0 24 24">${ICONS[p.icon] || ICONS.sparkle}</svg></div>`;
      const e = el('div', 'icon-row', layer, `${flat}<span>${esc(p.text)}</span>`);
      e.style.top = spot.y - 85 + 'px';
      return e;
    });
    pills.forEach((_, n) => events.chimes.push(s.start + 1.25 + n * 0.28));
    events.swooshes.push(s.start + 1.0);
    const D = s.end - s.start;
    return (t) => {
      const lt = t - s.start;
      const vis = sceneVis(t, i);
      show(layer, vis);
      if (!vis) return;
      const out = prog(lt, D - 0.5, D - 0.1);
      reveal(head.words, lt, 0.25, 0.14, 0.6);
      head.box.style.opacity = 1 - out;
      fadeUp(sub, lt, 0.8, 0.6, 20, 1 - out);
      rows.forEach((e, n) => {
        const p = eOut5(prog(lt, 1.25 + n * 0.28, 2.0 + n * 0.28));
        e.style.opacity = p * (1 - out);
        e.style.transform = `translateX(${(1 - p) * 120}px)`;
        e.style.filter = p < 1 ? `blur(${(1 - p) * 8}px)` : 'none';
      });
    };
  }

  const BUILDERS = {
    hero: buildHero, carousel: buildCarousel, wall: buildWall, device: buildDevice, features: buildFeatures,
    statement: buildStatement, icons: buildIcons, end: buildEnd,
  };
  /** The 3D world behind every scene, when the ad has a theme and WebGL is there. */
  let world = null;
  /** Built once the 3D module has had its chance to load; see AD_READY. */
  let renders = [];
  /** Pictures drawn into canvases, which document.images doesn't cover. */
  const preload = [];

  const bokeh = [];
  for (let n = 0; n < 34; n++) {
    const d = el('div', 'bokeh', $('bokeh'));
    const depth = rnd();
    const size = 10 + depth * 70;
    d.style.width = d.style.height = size + 'px';
    bokeh.push({ d, x: rnd() * 1080, y: rnd() * 2000, depth, ph: rnd() * 6.28 });
  }

  function render(t) {
    // Ambient light is for the dark scenes; the light wall gets clean paper.
    let light = 0;
    scenes.forEach((s, i) => { if (s.kind === 'wall') light = Math.max(light, sceneVis(t, i)); });
    if (world) world.render(t);
    show($('bokeh'), world ? 0 : 1 - light);
    bokeh.forEach((b) => {
      const y = (((b.y - t * (18 + b.depth * 60)) % 2080) + 2080) % 2080 - 80;
      const x = b.x + Math.sin(t * 0.6 + b.ph) * 26 * b.depth;
      b.d.style.transform = `translate(${x}px, ${y}px)`;
      b.d.style.opacity = (0.12 + 0.5 * b.depth) * (0.6 + 0.4 * Math.sin(t * 2.1 + b.ph));
    });
    const pending = renders.map((r) => r(t)).filter((r) => r && r.then);
    const lk = cuts.reduce((m, c) => Math.max(m, bell(t, c, 0.27)), 0);
    $('leak').style.opacity = lk;
    $('leak').style.background = `radial-gradient(60% 45% at ${30 + 50 * Math.sin(t * 1.3)}% 40%, ${alpha(mix(P.accent, '#FF9A50', 0.5), 0.75)}, ${alpha(P.primary, 0.25)} 45%, transparent 75%)`;
    const f = Math.floor(t * FPS);
    $('grain').style.transform = `translate(${((f * 37) % 128) - 64}px, ${((f * 53) % 128) - 64}px)`;
    return pending.length ? Promise.all(pending) : undefined;
  }

  window.render = render;
  window.AD_EVENTS = events;
  window.AD_READY = (async () => {
    await document.fonts.ready;
    if (AD.theme) {
      try {
        const { createWorld } = await import('./world3d.js');
        const canvas = document.createElement('canvas');
        canvas.id = 'world';
        canvas.width = 1080;
        canvas.height = 1920;
        $('stage').insertBefore(canvas, $('shade'));
        world = await createWorld(canvas, AD, { icons: ICONS, layout: LAYOUT });
        if (!world) canvas.remove();
        // What the world wants heard: something landing, a shutter, a climb.
        for (const [kind, times] of Object.entries((world && world.events) || {})) events[kind] = (events[kind] || []).concat(times);
      } catch (err) {
        console.warn('3D world unavailable, using flat backgrounds:', err);
        world = null;
      }
      if (world) {
        document.body.classList.add('has-world');
        $('bgDark').style.display = 'none';
        $('shade').style.display = 'block';
      }
    }
    if (scenes.some((s) => s.kind === 'device')) {
      try {
        window.Phone3D = await import('./phone3d.js');
      } catch (err) {
        console.warn('3D phone unavailable, using the CSS one:', err);
      }
    }
    renders = scenes.map((s, i) => (BUILDERS[s.kind] || buildFeatures)(s, i));
    await Promise.all([
      ...[...document.images].map((im) => im.decode().catch(() => {})),
      ...preload.map((src) => frameImage(src).loading),
    ]);
    // Measure with every scene laid out; render() hides the ones off screen.
    document.querySelectorAll('#scenes > .layer').forEach((l) => (l.style.display = ''));
    fitters.forEach((fit) => fit());
    const q = new URLSearchParams(location.search).get('t');
    await render(q ? Number(q) : 0);
    return true;
  })();
})();
