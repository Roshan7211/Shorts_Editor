/*
 * App Store preview: the app's own screen recordings as the picture, with
 * captions, in motion. Drawn by headless Chrome one frame at a time through
 * window.render(t), like the 3D ads.
 *
 * Apple allows an App Preview to show only captures of the app itself, with
 * text overlays, voiceover and transitions (App Review Guideline 2.3.4). So
 * the app is always the picture: no world, no props, no device frame. The 3D
 * is in how the screen moves — floating, turning like a cube between scenes,
 * leaning in to the action — and in captions that flip up word by word, with
 * the accent word sewn underneath.
 */
(() => {
  const P = window.PREVIEW;
  const W = P.width;
  const H = P.height;
  const k = W / 886; // Sizes are designed at 886 wide: an iPhone preview.
  const T = P.transition; // Seconds a scene change takes, centred on the cut.
  const C = P.palette;
  const scenes = P.scenes;
  const last = scenes.length - 1;

  const stage = document.getElementById('stage');
  stage.style.width = `${W}px`;
  stage.style.height = `${H}px`;

  // ─── Easing ───
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const easeInOut = (x) => {
    x = clamp(x);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
  const easeBack = (x) => {
    x = clamp(x);
    const c1 = 1.5;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  // ─── Layout ───
  // Full screen: the recording fills the picture, as App Review requires of
  // an App Preview (Guideline 2.3.4): no floating card, no drawn status bar or
  // home indicator, nothing that reads as a device.
  const full = P.frame === 'fullscreen';
  const captionTop = Math.round((full ? 132 : 92) * k);
  const screenRatio = P.screen.height / P.screen.width;
  let cardTop = Math.round((P.phone ? 372 : 330) * k);
  let cardH = H - cardTop - Math.round(58 * k);
  let cardW = cardH / screenRatio;
  if (cardW > W * 0.8) {
    cardW = W * 0.8;
    cardH = cardW * screenRatio;
  }
  if (full) {
    cardTop = 0;
    cardH = H;
    cardW = W;
  }
  const cardLeft = (W - cardW) / 2;
  const pt = cardW / P.screen.width; // One point of the device's screen.

  // ─── Backdrop: a quilted ground with a pool of light and drifting dust ───
  const bg = document.getElementById('bg');
  bg.width = W;
  bg.height = H;
  const g = bg.getContext('2d');
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  {
    const b = base.getContext('2d');
    const grad = b.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, C.top);
    grad.addColorStop(1, C.bottom);
    b.fillStyle = grad;
    b.fillRect(0, 0, W, H);
    const cx = W / 2;
    const cy = cardTop + cardH * 0.38;
    const glow = b.createRadialGradient(cx, cy, 0, cx, cy, W * 0.95);
    glow.addColorStop(0, C.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = glow;
    b.fillRect(0, 0, W, H);
    const vignette = b.createRadialGradient(cx, H * 0.45, H * 0.3, cx, H * 0.45, H * 0.85);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.32)');
    b.fillStyle = vignette;
    b.fillRect(0, 0, W, H);
  }
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const dust = Array.from({ length: 70 }, () => ({
    x: rnd() * W, y: rnd() * H, r: (0.8 + rnd() * 2.2) * k, speed: (6 + rnd() * 16) * k,
    phase: rnd() * 6.28, sway: (4 + rnd() * 10) * k,
  }));

  function drawBackdrop(t) {
    g.drawImage(base, 0, 0);
    // Diamond quilting in running stitch, drifting slowly.
    const gap = 74 * k;
    const drift = (t * 9 * k) % gap;
    g.save();
    g.strokeStyle = C.quilting;
    g.lineWidth = 1.6 * k;
    g.setLineDash([7 * k, 6 * k]);
    g.lineCap = 'round';
    g.beginPath();
    for (let o = -H - gap; o < W + H + gap; o += gap) {
      g.moveTo(o + drift, 0);
      g.lineTo(o + drift + H, H);
      g.moveTo(o - drift, 0);
      g.lineTo(o - drift - H, H);
    }
    g.stroke();
    g.restore();
    for (const d of dust) {
      const y = (((d.y - t * d.speed) % H) + H) % H;
      const x = d.x + Math.sin(t * 0.8 + d.phase) * d.sway;
      const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.1 + d.phase * 3));
      g.globalAlpha = a;
      g.fillStyle = C.dust;
      g.beginPath();
      g.arc(x, y, d.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  // ─── Status bar, drawn over the recording as the phone draws it ───
  function statusBar() {
    const ink = '#1b1611';
    const h = 54 * pt;
    const y = 30 * pt;
    const bars = [0, 1, 2, 3]
      .map((i) => {
        const bh = (4 + i * 2.6) * pt;
        return `<rect x="${i * 5 * pt}" y="${11.5 * pt - bh}" width="${3.3 * pt}" height="${bh}" rx="${pt}" fill="${ink}"/>`;
      })
      .join('');
    const arc = (r, sw) => {
      const a0 = -Math.PI * 0.75;
      const a1 = -Math.PI * 0.25;
      const cx = 8.5 * pt;
      const cy = 11.5 * pt;
      const p = (a) => `${cx + Math.cos(a) * r * pt},${cy + Math.sin(a) * r * pt}`;
      return `<path d="M${p(a0)} A${r * pt},${r * pt} 0 0 1 ${p(a1)}" stroke="${ink}" stroke-width="${sw * pt}" fill="none"/>`;
    };
    return `
      <div style="position:absolute;left:${52 * pt}px;top:${y}px;transform:translateY(-50%);
        font:600 ${17 * pt}px -apple-system,'SF Pro Text',system-ui,sans-serif;letter-spacing:${-0.2 * pt}px;color:${ink}">9:41</div>
      <svg style="position:absolute;right:${26 * pt}px;top:${y - 6 * pt}px" width="${78 * pt}" height="${13 * pt}">
        <g>${bars}</g>
        <g transform="translate(${23 * pt},0)">${arc(4.2, 4.2)}${arc(8.4, 2.3)}${arc(12.6, 2.3)}
          <circle cx="${8.5 * pt}" cy="${11.5 * pt}" r="${1.4 * pt}" fill="${ink}"/></g>
        <g transform="translate(${49 * pt},${0.5 * pt})">
          <rect x="${0.5 * pt}" y="${0.5 * pt}" width="${24 * pt}" height="${11 * pt}" rx="${3.6 * pt}" fill="none"
            stroke="${ink}" stroke-opacity="0.4" stroke-width="${pt}"/>
          <rect x="${2 * pt}" y="${2 * pt}" width="${21 * pt}" height="${8 * pt}" rx="${2 * pt}" fill="${ink}"/>
          <rect x="${25.7 * pt}" y="${4 * pt}" width="${1.6 * pt}" height="${4 * pt}" rx="${pt}" fill="${ink}" fill-opacity="0.4"/>
        </g>
      </svg>`.replace(/\s+</g, '<') + `<div style="height:${h}px"></div>`;
  }

  // ─── Scenes: a card of the recording and a caption each ───
  const radius = full ? 0 : (P.phone ? 55 : 18) * pt;
  const cards = [];
  const captions = [];
  for (const [i, s] of scenes.entries()) {
    const card = document.createElement('div');
    card.className = 'card';
    Object.assign(card.style, {
      left: `${cardLeft}px`, top: `${cardTop}px`, width: `${cardW}px`, height: `${cardH}px`,
      borderRadius: `${radius}px`, zIndex: String(10 + i),
      boxShadow: full
        ? 'none'
        : `0 ${70 * k}px ${130 * k}px rgba(25,8,0,0.55), 0 ${22 * k}px ${46 * k}px rgba(25,8,0,0.35)`,
    });
    const zoom = document.createElement('div');
    zoom.className = 'zoom';
    const img = document.createElement('img');
    zoom.appendChild(img);
    card.appendChild(zoom);
    if (P.statusBar && !full) {
      const sb = document.createElement('div');
      sb.className = 'status';
      sb.innerHTML = statusBar();
      card.appendChild(sb);
    }
    if (P.phone && !full) {
      const home = document.createElement('div');
      home.className = 'home';
      Object.assign(home.style, {
        bottom: `${8 * pt}px`, width: `${134 * pt}px`, height: `${5 * pt}px`, borderRadius: `${3 * pt}px`,
        background: 'rgba(27,22,17,0.55)',
      });
      card.appendChild(home);
    }
    const sheen = document.createElement('div');
    sheen.className = 'sheen';
    if (!full) {
      card.appendChild(sheen);
      const edge = document.createElement('div');
      edge.className = 'edge';
      edge.style.boxShadow = `inset 0 0 0 ${2 * k}px rgba(255,255,255,0.22)`;
      card.appendChild(edge);
    }
    stage.appendChild(card);
    cards.push({ el: card, zoom, img, sheen, src: '' });

    // Caption: eyebrow, a stitched rule with a button, and the headline.
    const cap = document.createElement('div');
    cap.className = 'caption';
    cap.style.top = `${captionTop}px`;
    cap.style.zIndex = '100';
    const eyebrow = document.createElement('div');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = s.eyebrow || '';
    Object.assign(eyebrow.style, { fontSize: `${25 * k}px`, color: C.eyebrow, height: `${32 * k}px` });
    const rule = document.createElement('div');
    rule.className = 'rule';
    Object.assign(rule.style, { width: `${150 * k}px`, height: `${22 * k}px`, margin: `${8 * k}px auto ${10 * k}px` });
    const dashL = document.createElement('div');
    const dashR = document.createElement('div');
    for (const [d, side] of [[dashL, 'left'], [dashR, 'right']]) {
      d.className = 'dash';
      Object.assign(d.style, {
        [side]: '0', width: `${52 * k}px`, borderTopWidth: `${2.6 * k}px`, borderTopColor: C.eyebrow, opacity: '0.85',
      });
      rule.appendChild(d);
    }
    const bead = document.createElement('div');
    bead.className = 'bead';
    Object.assign(bead.style, {
      width: `${14 * k}px`, height: `${14 * k}px`, background: C.eyebrow,
      boxShadow: `inset ${-2 * k}px ${-2 * k}px 0 rgba(0,0,0,0.18)`,
    });
    rule.appendChild(bead);
    const head = document.createElement('div');
    head.className = 'headline';
    Object.assign(head.style, {
      fontSize: `${(P.phone ? 70 : 64) * k}px`, lineHeight: '1.08', color: C.headline,
      letterSpacing: `${-0.8 * k}px`, textShadow: `0 ${4 * k}px ${18 * k}px rgba(0,0,0,0.28)`,
    });
    // Words, each its own little card; *starred* words are the accent.
    const words = [];
    const seams = [];
    let accent = false;
    for (const [li, line] of s.headline.split('\n').entries()) {
      if (li) head.appendChild(document.createElement('br'));
      const parts = line.split(/(\*)/).filter((p) => p !== '');
      for (const part of parts) {
        if (part === '*') {
          accent = !accent;
          continue;
        }
        for (const w of part.split(/(\s+)/)) {
          if (!w) continue;
          if (/^\s+$/.test(w)) {
            head.appendChild(document.createTextNode(' '));
            continue;
          }
          const span = document.createElement('span');
          span.className = 'word' + (accent ? ' accent' : '');
          span.textContent = w;
          if (accent) {
            span.style.color = C.accent;
            const seam = document.createElement('span');
            seam.className = 'seam';
            seam.style.background = `repeating-linear-gradient(90deg, ${C.accent} 0 ${0.22}em, transparent ${0.22}em ${0.36}em)`;
            span.appendChild(seam);
            seams.push(seam);
          }
          head.appendChild(span);
          words.push(span);
        }
      }
    }
    cap.append(eyebrow, rule, head);
    // Without captions it is built but never shown, so the timing code
    // stays the same.
    if (P.captions !== false) stage.appendChild(cap);
    captions.push({ el: cap, eyebrow, dashL, dashR, bead, words, seams });
  }

  // In full screen the captions sit over the recording, on a soft scrim so
  // they read against any screen.
  if (full && P.captions !== false) {
    const scrim = document.createElement('div');
    Object.assign(scrim.style, {
      position: 'absolute', left: '0', right: '0', top: '0', height: `${600 * k}px`, zIndex: '90',
      pointerEvents: 'none',
      background: `linear-gradient(180deg, ${C.bottom} 0%, ${C.bottom} 74%, ${C.bottom}00 100%)`,
    });
    stage.appendChild(scrim);
  }

  // ─── Sound cues, read by the server for the soundtrack ───
  window.AD_EVENTS = {
    ticks: [],
    chimes: scenes.filter((s) => /\*/.test(s.headline)).map((s, i) => (i ? s.start : 0.3) + 0.55),
    swooshes: [],
  };

  // ─── A frame ───
  function cardState(i, t) {
    const s = scenes[i];
    const inStart = i ? s.start - T / 2 : 0;
    const outEnd = i < last ? s.end + T / 2 : P.duration + 1;
    if (t < inStart || t > outEnd) return null;
    if (full) {
      // A plain dissolve, as Apple recommends for previews: the next
      // recording fades in over this one, which stays put underneath.
      const opacity = i > 0 ? easeInOut(clamp((t - inStart) / T)) : 1;
      return { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, opacity, scale: 1 };
    }
    let tx = 0, ty = 0, tz = 0, turn = 0, rx = 0, ry = 0, opacity = 1, scale = 1;
    // Arriving: the first card rises in, tipped back; the others turn in like
    // the next face of a cube.
    if (i === 0) {
      const e = easeOut(t / 1.1);
      ty += (1 - e) * 420 * k;
      rx += (1 - e) * 28;
      scale *= 0.92 + 0.08 * e;
    } else {
      const e = easeInOut((t - inStart) / T);
      turn += (1 - e) * 78;
      tx += (1 - e) * W * 0.62;
      tz -= Math.sin(Math.PI * e) * 260 * k;
    }
    if (i < last) {
      const e = easeInOut((t - (s.end - T / 2)) / T);
      turn -= e * 78;
      tx -= e * W * 0.62;
      tz -= Math.sin(Math.PI * e) * 260 * k;
    }
    if (Math.abs(turn) > 70) opacity = clamp((84 - Math.abs(turn)) / 14);
    // Floating: a slow lean and bob, settling flat for the last moments.
    const settle = i === last ? 1 - easeInOut((t - (P.duration - 1.2)) / 1.0) : 1;
    rx += (4.5 + Math.sin(t * 0.7 + i) * 1.4) * settle;
    ry += Math.sin(t * 0.55 + i * 1.7) * 4 * settle;
    ty += Math.sin(t * 0.9 + i) * 6 * k * settle;
    // Leaning in over the scene.
    scale *= 1 + 0.03 * clamp((t - s.start) / Math.max(0.1, s.end - s.start));
    return { tx, ty, tz, rx, ry: ry + turn, opacity, scale };
  }

  function frameFor(i, t) {
    const s = scenes[i];
    const lead = i ? T / 2 : 0;
    const clipTime = s.from - lead + (t - (s.start - lead));
    const f = Math.floor((clipTime - s.frames.from) * P.fps + 1e-6);
    return clamp(f, 0, s.frames.count - 1);
  }

  function setCaption(i, t) {
    const s = scenes[i];
    const c = captions[i];
    const a0 = i ? s.start - T * 0.15 : 0.35;
    const a1 = i < last ? s.end - T / 2 : P.duration + 1;
    const visible = t >= a0 - 0.01 && t <= a1 + 0.5;
    c.el.style.display = visible ? 'block' : 'none';
    if (!visible) return;
    const out = (d) => clamp((t - a1 - d) / 0.32);
    // Eyebrow: letter spacing closes as it fades in.
    const pe = easeOut((t - a0) / 0.6);
    const qe = out(0);
    c.eyebrow.style.opacity = String(pe * (1 - qe));
    c.eyebrow.style.letterSpacing = `${(7 + (1 - pe) * 12) * k}px`;
    c.eyebrow.style.transform = `translateY(${(-qe * 24) * k}px)`;
    // The rule's stitches run out from the button.
    const pr = easeOut((t - a0 - 0.1) / 0.5);
    c.dashL.style.width = c.dashR.style.width = `${52 * pr * k}px`;
    c.bead.style.transform = `translate(-50%,-50%) scale(${easeBack((t - a0) / 0.45)})`;
    c.dashL.style.opacity = c.dashR.style.opacity = c.bead.style.opacity = String(0.85 * (1 - qe));
    // Words flip up off the page one after another.
    for (const [j, w] of c.words.entries()) {
      const p = clamp((t - a0 - 0.12 - j * 0.07) / 0.55);
      const q = out(0.03 * j);
      const rise = easeBack(p);
      w.style.opacity = String(clamp(p * 2.2) * (1 - q));
      w.style.transform =
        `translateY(${((1 - rise) * 46 - q * 30) * k}px) rotateX(${(1 - easeOut(p)) * -88 + q * 70}deg)`;
    }
    // The accent's seam is sewn left to right.
    for (const seam of c.seams) {
      seam.style.width = `${92 * easeInOut((t - a0 - 0.45) / 0.7)}%`;
      seam.style.opacity = String(1 - qe);
    }
  }

  function renderCards(t) {
    drawBackdrop(t);
    const waits = [];
    for (let i = 0; i < scenes.length; i++) {
      const c = cards[i];
      const st = cardState(i, t);
      setCaption(i, t);
      if (!st) {
        c.el.style.display = 'none';
        continue;
      }
      c.el.style.display = 'block';
      c.el.style.opacity = String(st.opacity);
      c.el.style.transform =
        `perspective(${2400 * k}px) translate3d(${st.tx}px,${st.ty}px,${st.tz}px) ` +
        `rotateX(${st.rx}deg) rotateY(${st.ry}deg) scale(${st.scale})`;
      // Zooming in on the action, eased in at the start of the scene.
      const s = scenes[i];
      const f = full ? null : s.focus;
      if (f) {
        const z = 1 + (f.zoom - 1) * easeInOut((t - s.start + 0.15) / 1.1);
        c.zoom.style.transformOrigin = `${f.x * 100}% ${f.y * 100}%`;
        c.zoom.style.transform = `scale(${z})`;
      }
      // Light sliding over the glass as it turns.
      const glint = clamp(0.5 + st.ry / 60, 0, 1);
      c.sheen.style.background =
        `linear-gradient(${115 + st.ry}deg, rgba(255,255,255,0) ${20 + glint * 40}%, ` +
        `rgba(255,255,255,0.16) ${32 + glint * 40}%, rgba(255,255,255,0) ${46 + glint * 40}%)`;
      const src = `${s.frames.base}f${String(frameFor(i, t) + 1).padStart(4, '0')}.jpg`;
      if (c.src !== src) {
        c.src = src;
        c.img.src = src;
        waits.push(c.img.decode().catch(() => {}));
      }
    }
    return waits.length ? Promise.all(waits) : undefined;
  }

  // ─── Or: the recording on a real 3D iPhone (phone3d.js) ───
  //
  // The phone floats and leans so its titanium edge catches the light,
  // pushes in on the action rather than cropping the recording, and between
  // scenes spins a full turn — the new screen arrives while its back, camera
  // and all, is to us.
  const SPIN = 1.0;
  let phone = null;
  let screenCtx = null;
  let hand = null;
  const frameImages = new Map();
  let shownSrc = '';
  /** The phone's height on the canvas at rest, and where its centre sits. */
  const phoneH = (H - cardTop) * 0.93;
  const phoneCY = cardTop + phoneH / 2 + 6 * k;
  /** createPhone frames the phone ~0.526 of the canvas tall at scale 1. */
  const phoneScale = phoneH / (0.526 * H);

  function drawStatusBar(c, w) {
    const u = w / P.screen.width;
    const ink = '#1b1611';
    const y = 30 * u;
    c.fillStyle = ink;
    c.font = `600 ${17 * u}px -apple-system, 'SF Pro Text', system-ui, sans-serif`;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText('9:41', 66 * u, y);
    // Battery, Wi-Fi and signal, right to left.
    const bx = w - 26 * u - 27 * u;
    c.globalAlpha = 0.4;
    c.lineWidth = u;
    c.strokeStyle = ink;
    c.beginPath();
    c.roundRect(bx + 0.5 * u, y - 5.5 * u, 24 * u, 11 * u, 3.6 * u);
    c.stroke();
    c.beginPath();
    c.roundRect(bx + 25.7 * u, y - 2 * u, 1.6 * u, 4 * u, u);
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    c.roundRect(bx + 2 * u, y - 4 * u, 21 * u, 8 * u, 2 * u);
    c.fill();
    const wx = bx - 6 * u - 8.5 * u;
    const wy = y + 5.5 * u;
    c.lineCap = 'butt';
    for (const [r, sw] of [[4.2, 4.2], [8.4, 2.3], [12.6, 2.3]]) {
      c.lineWidth = sw * u;
      c.beginPath();
      c.arc(wx, wy, r * u, -Math.PI * 0.75, -Math.PI * 0.25);
      c.stroke();
    }
    c.beginPath();
    c.arc(wx, wy, 1.4 * u, 0, Math.PI * 2);
    c.fill();
    const sx = wx - 13.5 * u;
    for (let i = 0; i < 4; i++) {
      const h = (4 + i * 2.6) * u;
      c.beginPath();
      c.roundRect(sx - (4 - i) * 5 * u, y + 5.5 * u - h, 3.3 * u, h, u);
      c.fill();
    }
  }

  function loadFrame(src) {
    let img = frameImages.get(src);
    if (!img) {
      img = new Image();
      img.src = src;
      frameImages.set(src, img);
      // Only the last few are ever needed again.
      if (frameImages.size > 8) frameImages.delete(frameImages.keys().next().value);
    }
    return img.decode().then(() => img, () => img);
  }

  async function renderPhone(t) {
    drawBackdrop(t);
    for (const c of cards) c.el.style.display = 'none';
    for (let i = 0; i < scenes.length; i++) setCaption(i, t);

    // Which scene is on the screen, and how far round the phone has spun.
    let i = 0;
    while (i < last && t >= scenes[i + 1].start) i++;
    let spin = 0;
    let dip = 0;
    for (let j = 1; j < scenes.length; j++) {
      const e = easeInOut((t - (scenes[j].start - SPIN / 2)) / SPIN);
      spin += (j % 2 ? 1 : -1) * 360 * e;
      dip = Math.max(dip, Math.sin(Math.PI * e));
    }
    const s = scenes[i];

    // Pose: floating, leaning, pushing in on the focus point.
    const settle = 1 - easeInOut((t - (P.duration - 1.2)) / 1.0);
    let rx = (5 + Math.sin(t * 0.7) * 1.6) * settle;
    let ry = Math.sin(t * 0.5 + 0.6) * 9 * settle + spin;
    const rz = Math.sin(t * 0.4) * 1.1 * settle;
    let y = phoneCY - H / 2 + Math.sin(t * 0.9) * 7 * k * settle;
    let scale = phoneScale * (1 + 0.025 * clamp((t - s.start) / Math.max(0.1, s.end - s.start)));
    if (s.focus) {
      // Half the push of a frameless preview: the whole phone stays in view.
      const z = 1 + (s.focus.zoom - 1) * 0.5 * easeInOut((t - s.start + 0.15) / 1.1);
      // Keep the focus point where it was while the phone comes closer.
      y -= (s.focus.y - 0.5) * phoneH * (z - 1);
      scale *= z;
    }
    scale *= 1 - 0.14 * dip; // Pulled back a little as it spins, so it never clips.
    // The opening: rising into place, tipped back.
    const rise = easeOut(t / 1.15);
    y += (1 - rise) * 900 * k;
    rx += (1 - rise) * 34;

    // A soft shadow cast on the ground behind it.
    const sw = phoneH * 0.36 * (scale / phoneScale);
    const sh = phoneH * 0.5 * (scale / phoneScale);
    const scx = W / 2 + 26 * k;
    const scy = H / 2 + y + 46 * k;
    const shadow = g.createRadialGradient(scx, scy, 0, scx, scy, 1);
    shadow.addColorStop(0, 'rgba(25,8,0,0.5)');
    shadow.addColorStop(1, 'rgba(25,8,0,0)');
    g.save();
    g.translate(scx, scy);
    g.scale(sw, sh);
    g.translate(-scx, -scy);
    g.fillStyle = shadow;
    g.beginPath();
    g.arc(scx, scy, 1, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // The screen: the recording's frame, with the status bar and home indicator.
    const src = `${s.frames.base}f${String(frameFor(i, t) + 1).padStart(4, '0')}.jpg`;
    const changed = src !== shownSrc;
    if (changed) {
      const img = await loadFrame(src);
      const w = screenCtx.canvas.width;
      const h = screenCtx.canvas.height;
      screenCtx.drawImage(img, 0, 0, w, h);
      if (P.statusBar) drawStatusBar(screenCtx, w);
      const u = w / P.screen.width;
      // The Dynamic Island: part of the phone, not the recording.
      screenCtx.fillStyle = '#000';
      screenCtx.beginPath();
      screenCtx.roundRect(w / 2 - 62.5 * u, 11 * u, 125 * u, 37 * u, 18.5 * u);
      screenCtx.fill();
      screenCtx.fillStyle = 'rgba(27,22,17,0.55)';
      screenCtx.beginPath();
      screenCtx.roundRect(w / 2 - 67 * u, h - 13 * u, 134 * u, 5 * u, 3 * u);
      screenCtx.fill();
      shownSrc = src;
    }
    if (hand) hand.place(handPose(i, t));
    phone.draw({ rx, ry, rz, y, scale, screenChanged: changed });
  }

  /** The finger at clip frame n of scene i's recording, or null. */
  function touchAt(i, n) {
    const tt = scenes[i].touches;
    if (!tt) return null;
    return tt.list[n - tt.first] ?? null;
  }

  /**
   * Where the cartoon hand is: on the recorded touch when there is one;
   * between touches, drifting from the last toward the next, lifted; and
   * out of the shot around each spin and in scenes with no touches at all.
   */
  function handPose(i, t) {
    const s = scenes[i];
    const lead = i ? T / 2 : 0;
    const clipTime = s.from - lead + (t - (s.start - lead));
    const n = Math.round(clipTime * P.fps);
    const has = s.touches && s.touches.list.some(Boolean);
    let present = has
      ? clamp(Math.min((t - s.start - 0.2) / 0.45, (s.end - 0.25 - t) / 0.4))
      : 0;
    if (i === last) present = has ? clamp((t - s.start - 0.2) / 0.45) : 0;
    const away = 1 - easeInOut(present);
    const wobble = Math.sin(t * 2.3);
    const now = touchAt(i, n);
    if (now && now[2] > 0.05) return { u: now[0], v: now[1], press: now[2], away, wobble };
    // Lifted: glide from the last touch to the next one.
    let back = null;
    let ahead = null;
    for (let d = 1; d < 120 && !back; d++) back = touchAt(i, n - d) ? { d, p: touchAt(i, n - d) } : null;
    for (let d = 1; d < 30 && !ahead; d++) ahead = touchAt(i, n + d) ? { d, p: touchAt(i, n + d) } : null;
    // Nothing to tap for a while: the hand steps out of the way until the
    // next touch (or for good), so it never sits over the result.
    const idle = ahead ? 0 : back ? clamp((back.d - 15) / 18) : 1;
    const gone = Math.max(away, easeInOut(idle));
    let u = 0.62;
    let v = 0.62;
    if (back && ahead) {
      const f = easeInOut(back.d / (back.d + ahead.d));
      u = back.p[0] + (ahead.p[0] - back.p[0]) * f;
      v = back.p[1] + (ahead.p[1] - back.p[1]) * f;
    } else if (back || ahead) {
      [u, v] = (back ?? ahead).p;
    }
    return { u, v, press: 0, away: gone, wobble };
  }

  window.render = (t) => (phone ? renderPhone(t) : renderCards(t));

  // Ready once the face is loaded, the phone (if any) is built, and the
  // first frame is drawn.
  window.AD_READY = (async () => {
    if (P.font) {
      const face = new FontFace('Display', `url(${P.font})`);
      document.fonts.add(await face.load());
    }
    if (P.frame === 'iphone') {
      const { createPhone } = await import('./phone3d.js');
      const canvas = document.createElement('canvas');
      canvas.id = 'phone';
      canvas.width = W;
      canvas.height = H;
      stage.appendChild(canvas);
      // A current iPhone: thin bezels, and titanium that shows its colour.
      phone = createPhone(canvas, {
        accent: C.accent, frame: P.phoneColor, bezel: 0.013, metalRoughness: 0.45, metalShine: 2.4,
      });
      if (phone) screenCtx = phone.screen.getContext('2d');
      else canvas.remove();
      if (phone && P.hand) {
        const { createHand } = await import('./hand3d.js');
        hand = createHand(phone.scene, phone.group, phone.display);
      }
    }
    await window.render(0);
    return true;
  })();
})();
