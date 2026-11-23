/*
 * The HEXAVO account's own pieces (TikTok @hexavo.co.uk), shared by every one of its videos so they all look like
 * one series: "Everyday tech, explained". The rules they follow are in shorts/HEXAVO_FORMAT.md.
 *
 *   const label = keyLabel(over);                  a keyword pill near the top: label.show(html, from, t) each frame,
 *                                                  label.hide() otherwise. One idea per beat, read in under a second.
 *   const hook = brandHook(over, parts);           the cover headline, popped in with the voice (kit/hook.js)
 *   const end = endCard(over, { question });       logo, who we are, the follow button and the spoken question:
 *                                                  end.update(t, start), end.sounds(start), end.LENGTH seconds
 *
 * Nothing here names or shows another company. HEXAVO is described as a team ("we build apps and websites"),
 * never as a registered company (see the hexavo-company memory).
 */
import { hookHeadline } from './hook.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';

export const BRAND = { blue: '#545AEB', cyan: '#09B7DC', navy: '#0B1028', violet: '#6a3df0', paper: '#f7f8ff' };
export const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";

const clamp = (x) => Math.min(1, Math.max(0, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const back = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const div = (style, parent, html = '') => {
  const d = document.createElement('div');
  Object.assign(d.style, { position: 'absolute', ...style });
  d.innerHTML = html;
  parent.appendChild(d);
  return d;
};

/** The keyword pill: navy glass with a cyan edge, centred at `top` (inside the safe box, clear of the right rail). */
export function keyLabel(over, { top = 300 } = {}) {
  const pill = div({
    left: '50%', top: `${top}px`, transform: 'translateX(-50%)', padding: '14px 34px 16px', borderRadius: '999px',
    background: 'rgba(11,16,40,.86)', border: `4px solid ${BRAND.cyan}`, color: '#fff', fontFamily: FONT, fontWeight: '800',
    fontSize: '50px', whiteSpace: 'nowrap', boxShadow: '0 12px 30px rgba(0,0,0,.35)', opacity: '0', letterSpacing: '-.01em',
  }, over);
  let last = '';
  return {
    show(html, from, t) {
      if (html !== last) { pill.innerHTML = html; last = html; }
      const p = back(prog(t, from - 0.06, from + 0.16));
      pill.style.opacity = String(clamp(p * 3));
      pill.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * p})`;
    },
    hide() { pill.style.opacity = '0'; },
  };
}

/** The cover headline in the brand's colours; `parts` as for hookHeadline ({html, at, size}). */
export function brandHook(over, parts, { top = 262, fade } = {}) {
  return hookHeadline(over, parts, { top, font: FONT, ink: BRAND.navy, fill: '#ffffff', stroke: 24, fade });
}
/** A word of the hook in the accent colour. */
export const accent = (text) => `<span style="color:${BRAND.cyan}">${text}</span>`;

/**
 * The end card: the picture dims, a white card brings in the logo, "HEXAVO", what we do and the website; the
 * follow button and the question under it. All inside x 117-963, y 240-1540.
 */
export function endCard(over, { question, line = 'We build apps &amp; websites', site = 'hexavo.co.uk', series = 'Everyday tech, explained' }) {
  const dim = div({ inset: '0', background: 'radial-gradient(ellipse at 50% 45%, rgba(11,16,40,.35), rgba(11,16,40,.72))', opacity: '0' }, over);
  const card = div({
    left: '50%', top: '330px', width: '700px', marginLeft: '-350px', padding: '44px 40px 40px', boxSizing: 'border-box', borderRadius: '44px',
    background: BRAND.paper, boxShadow: '0 30px 70px rgba(0,0,0,.45)', textAlign: 'center', fontFamily: FONT, color: BRAND.navy, opacity: '0',
  }, over);
  const logo = document.createElement('img');
  logo.src = 'hexavo-logo.png';
  Object.assign(logo.style, { width: '200px', height: '200px', display: 'block', margin: '0 auto 18px' });
  card.appendChild(logo);
  const word = div({ position: 'relative', fontSize: '88px', fontWeight: '800', letterSpacing: '.16em', lineHeight: '1', marginLeft: '.16em' }, card, 'HEXAVO');
  const what = div({ position: 'relative', fontSize: '44px', fontWeight: '700', marginTop: '22px', color: '#2b3160' }, card, line);
  const web = div({ position: 'relative', fontSize: '38px', fontWeight: '800', marginTop: '12px', color: BRAND.blue }, card, site);
  const tag = div({
    left: '50%', top: '262px', transform: 'translateX(-50%)', padding: '8px 22px 10px', borderRadius: '999px', background: BRAND.cyan,
    color: BRAND.navy, fontFamily: FONT, fontWeight: '800', fontSize: '34px', whiteSpace: 'nowrap', opacity: '0', letterSpacing: '.02em',
  }, over, series);
  const follow = followButton(over, { top: 1150, font: FONT });
  const ask = div({
    left: '50%', top: '1330px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '50px', color: '#fff', whiteSpace: 'nowrap',
    opacity: '0', textShadow: `0 0 2px ${BRAND.navy}, 0 4px 0 ${BRAND.navy}, 4px 0 0 ${BRAND.navy}, -4px 0 0 ${BRAND.navy}, 0 -4px 0 ${BRAND.navy}, 0 8px 18px rgba(0,0,0,.45)`,
  }, over, question);
  const parts = [logo, word, what, web];

  return {
    LENGTH: FOLLOW_LENGTH + 0.5,
    /** `start`: when the card comes in; `asked`: when the question is said (it shows then). */
    update(t, start, asked = start + 0.6) {
      const local = t - start;
      const on = local >= 0;
      dim.style.opacity = String(on ? clamp(local / 0.3) : 0);
      const p = back(prog(local, 0, 0.35));
      card.style.opacity = String(on ? clamp(local / 0.12) : 0);
      card.style.transform = `translateY(${(1 - p) * 60}px) scale(${0.85 + 0.15 * p})`;
      parts.forEach((el, k) => { const q = back(prog(local, 0.1 + k * 0.08, 0.35 + k * 0.08)); el.style.opacity = String(on ? clamp(q * 2) : 0); el.style.transform = `scale(${0.8 + 0.2 * q})`; });
      tag.style.opacity = String(on ? clamp((local - 0.3) / 0.2) : 0);
      follow.update(t, on ? start + 0.45 : Infinity);
      const a = clamp(prog(t, asked, asked + 0.15));
      ask.style.opacity = String(on ? a : 0);
      ask.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * a})`;
    },
    sounds(start) {
      return [{ t: start, kind: 'whoosh', gain: 0.14, dur: 0.4 }, { t: start + 0.12, kind: 'pop', gain: 0.22 }, ...follow.sounds(start + 0.45)];
    },
  };
}
