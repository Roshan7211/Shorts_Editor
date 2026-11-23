/*
 * A narrated Short's clock and captions, from its script.js and the voice.js
 * that `make.ts <name> --voice` wrote.
 *
 * The voice is read first and the picture is cut to it: `timeline` lays the
 * lines end to end a breath apart (longer where a line asks for a pause) and
 * says when each caption is spoken; `captions` shows them one at a time, in
 * capitals with a dark edge, inside the 600px in the middle of the frame that
 * every phone shows clear of the buttons Shorts lays over the right side.
 */
import { clamp, eBack, prog } from './common3d.js';

/**
 * When everything is said. `pauses[i]` is extra silence after line i, for a
 * joke to land or a picture to play. Returns {starts, C(i, k), E(i), end}:
 * when line i starts, when its caption k starts, when it ends, and when the last one does.
 */
export function timeline(VOICE, { lead = 0.12, gap = 0.3, pauses = {} } = {}) {
  const starts = [];
  let at = lead;
  VOICE.forEach((v, i) => { starts.push(at); at += v.duration + gap + (pauses[i] ?? 0); });
  const C = (i, k) => starts[i] + VOICE[i].captions[k][0];
  const E = (i) => starts[i] + VOICE[i].duration;
  return { starts, C, E, end: E(VOICE.length - 1) };
}

/**
 * NOT FOR NEW SHORTS: viewers saw these push-ins as zooming in and out for no reason. Kept only so Pig War and
 * La Tomatina, which went out with them, still render the same. New picture changes must be real shots or moves
 * that follow the action.
 *
 * A push-in on every other caption: from the line's second caption on, the lens tightens by `amount` over a tenth
 * of a second and lets go at the next, so the picture changes every couple of seconds even within one shot.
 * Returns the factor to multiply the shot's field of view by (1 on a line's first caption).
 */
export function punchIn(VOICE, clock, t, amount = 0.12) {
  const line = clock.starts.findLastIndex((s) => s <= t);
  if (line < 0) return 1;
  const caps = VOICE[line].captions;
  let k = 0;
  while (k + 1 < caps.length && clock.C(line, k + 1) <= t) k++;
  if (k === 0) return 1;
  const e = clamp(prog(t, clock.C(line, k), clock.C(line, k) + 0.1));
  return k % 2 ? 1 - amount * e : 1 - amount + amount * e;
}

/**
 * The captions. `colours[i]` is what line i's *starred* words are coloured; `extra` adds captions that are not
 * spoken ({from, to, html}); `skip` lists lines the scene shows in its own way (a headline, say), which get no
 * caption. Returns update(t), to be called every frame.
 */
export function captions(LINES, shown, clock, { colours = [], top = 1186, size = 72, font = '"Montserrat", "Arial Rounded MT Bold", "Noto Color Emoji", sans-serif', ink = '#080b22', extra = [], skip = [] } = {}) {
  // Emoji from the open-licence font, whatever text face the scene asks for.
  if (!font.includes('Noto Color Emoji')) font = font.replace(/(,\s*(sans-serif|serif))?\s*$/, ', "Noto Color Emoji"$1');
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'absolute', left: '240px', right: '240px', top: `${top}px`, textAlign: 'center', textWrap: 'balance', fontFamily: font, fontWeight: '800', fontSize: `${size}px`, lineHeight: '1.08', textTransform: 'uppercase', letterSpacing: '-.01em', transformOrigin: '50% 30%' });
  const edge = document.createElement('div'), face = document.createElement('div');
  Object.assign(edge.style, { position: 'relative', color: ink, webkitTextStroke: `${Math.round(size / 4)}px ${ink}`, textShadow: '0 10px 24px rgba(0,0,0,.5)' });
  Object.assign(face.style, { position: 'absolute', left: '0', right: '0', top: '0', color: '#fff' });
  box.append(edge, face);
  document.getElementById('over').appendChild(box);
  const list = [];
  LINES.forEach((line, i) => !skip.includes(i) && line.forEach((c, k) => {
    const html = shown(c).replace(/[.,]+(\*?)$/, '$1').replace(/\*(.+?)\*/g, `<span style="color:${colours[i] ?? '#ffe14a'}">$1</span>`);
    list.push({ from: i + k ? clock.C(i, k) - 0.05 : 0, to: k + 1 < line.length ? clock.C(i, k + 1) - 0.05 : clock.E(i) + 0.14, html });
  }));
  list.push(...extra);
  let showing = null;
  return (t) => {
    const now = list.find((c) => t >= c.from && t < c.to) ?? null;
    if (now !== showing) {
      showing = now;
      edge.innerHTML = face.innerHTML = now ? now.html : '';
    }
    box.style.transform = now ? `scale(${0.8 + 0.2 * eBack(clamp(prog(t, now.from, now.from + 0.1)))})` : '';
  };
}
