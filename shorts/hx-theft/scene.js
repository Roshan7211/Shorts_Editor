/*
 * HEXAVO "Phone trick #1": two settings that protect a stolen phone. A flat 2D explainer drawn on the page's canvas
 * (no 3D), one beat a line, no story:
 *
 *   0  hook from frame 0: two phones, their protection switches OFF (the cover)
 *   1  Android: Settings › Google › All services › Theft protection, each tap on its word, the path as chips
 *   2  Theft Detection Lock on; a sudden jolt, motion lines, the screen locks itself
 *   3  Remote Lock on; a second phone opens android.com/lock, types a number, the lock flies across
 *   4  iPhone: Settings › Face ID & Passcode › Stolen Device Protection on
 *   5  away from home or work: saved passwords and erase phone need face or fingerprint; the passcode is crossed out
 *   6  changing the passcode: a one-hour timer
 *   7  70,000+ phones stolen in London in 2025, over a skyline; both switches go on
 *   8  the end card: save & share
 */
import { finish } from './stage.js';
import { timeline } from './narration.js';
import { BRAND, FONT as DOM_FONT, accent, brandHook, endCard, keyLabel } from './hexavo.js';
import { QUESTION } from './script.js';
import { VOICE } from './voice.js';
import {
  C as COL, SH, SW, TAU, android, back, backdrop, browser, card, clamp, crumbs, fit, home, iconCentre, ios, lerp, locked,
  lockscreen, phone, prog, ripple, rr, skyline, smooth, text, ANDROID_GOOGLE_ROW, IOS_FACE_ROW,
} from './ui.js';

await Promise.all(['900 80px', '800 40px', '700 40px', '600 20px', '500 20px', '300 60px'].map((f) => document.fonts.load(`${f} ${DOM_FONT.split(',')[0]}`).catch(() => null)));
await document.fonts.load('64px "Noto Color Emoji"', '🛡️🔐🔒👤⚙️📶🔗🔔🔋☀️🙂✋♿📷🔑🗑️📍🏠🏢⏳✅🌐📱📳🔖');

const W = 1080, H = 1920;
const g = document.getElementById('world').getContext('2d');

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.12, gap: 0.12, pauses: { 0: 0.05, 1: 0.2, 2: 0.25, 3: 0.75, 4: 0.25, 5: 0.25, 6: 0.25 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.6;
const ASK = Math.max(starts[QUESTION.line], END + 0.5);
const DURATION = Math.ceil(Math.max(END + 2.9, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const T = {
  wiggle: C(0, 2) + 0.15,
  s1: starts[1] - 0.25,
  aSet: C(1, 1) - 0.3, aGoogle: C(1, 2) - 0.3, aAll: C(1, 3) - 0.3, aTheft: E(1) - 0.15,
  s2: starts[2] - 0.15, tdl: C(2, 0) + 0.45, motion: C(2, 1) - 0.1, jolt: C(2, 2) - 0.4, lock1: C(2, 2) + 0.35,
  s3: starts[3] - 0.15, rl: C(3, 0) + 0.4, any: C(3, 1) - 0.05, url: C(3, 2) + 0.05, num: C(3, 3) + 0.05, press: C(3, 4) + 0.15,
  s4: starts[4] - 0.1, iSet: C(4, 1) - 0.3, iFace: C(4, 2) - 0.3, sdp: E(4) - 0.35,
  s5: starts[5] - 0.15, pw: C(5, 1), erase: C(5, 2), bio: C(5, 3), nopass: C(5, 4) + 0.3,
  s6: starts[6] - 0.15, hour: C(6, 1),
  s7: starts[7] - 0.15, check: C(7, 1),
};
T.arrive = T.press + 0.55;
const URL = 'android.com/lock', NUMBER = '07700 900123';   // an Ofcom number kept for TV and film, so nobody's real one

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const hook = brandHook(over, [
  { html: '2 settings that', at: 0, size: 84 },
  { html: accent('protect a'), at: 0.35, size: 92 },
  { html: accent('stolen phone'), at: 0.6, size: 92 },
], { top: 262, fade: [T.s1, T.s1 + 0.25] });
const label = keyLabel(over, { top: 300 });
const end = endCard(over, { question: QUESTION.shown, series: 'Phone trick #1 📱' });

/** The label for the moment: the last [time, html] whose time has come, inside [from, to). */
function labels(t, list, to) {
  const now = list.filter(([at]) => t >= at - 0.06).pop();
  if (!now || !now[1] || t >= to) return label.hide();
  label.show(now[1], now[0], t);
}

/* ----------------------------------------------------------- the movement --- */

const ease = (t, a, b) => smooth(prog(t, a, b));
/** A value moved through keys [[time, value], ...], easing between neighbours over `len` seconds from each key. */
function keys(t, list, len = 0.5) {
  let v = list[0][1];
  for (let k = 1; k < list.length; k++) {
    const [at, to] = list[k];
    if (t < at) break;
    const p = ease(t, at, at + (list[k][2] ?? len));
    v = Array.isArray(v) ? v.map((x, i) => lerp(x, to[i], p)) : lerp(v, to, p);
  }
  return v;
}
/** The centre that keeps screen row `sy` (in screen units) at canvas height `Y` for a phone `w` wide. */
const holdRow = (sy, Y, w) => Y - (sy - SH / 2) * (w / SW);
/** Pages that slide in from the right, each [time, draw]; the one before slides a little left and dims. */
function pages(gg, t, list, len = 0.3) {
  let k = 0;
  while (k + 1 < list.length && t >= list[k + 1][0]) k++;
  const p = k > 0 ? ease(t, list[k][0], list[k][0] + len) : 1;
  if (p < 1) {
    gg.save(); gg.translate(-SW * 0.3 * p, 0); list[k - 1][1](gg); gg.fillStyle = `rgba(0,0,0,${0.25 * p})`; gg.fillRect(0, 0, SW, SH); gg.restore();
  }
  gg.save(); gg.translate(SW * (1 - p), 0);
  if (p < 1) { gg.shadowColor = 'rgba(0,0,0,.3)'; gg.shadowBlur = 30; gg.fillStyle = '#fff'; gg.fillRect(0, 0, SW, SH); gg.shadowColor = 'transparent'; }
  list[k][1](gg); gg.restore();
}
/** A cross-fade between screens, each [time, draw]. */
function fades(gg, t, list, len = 0.25) {
  let k = 0;
  while (k + 1 < list.length && t >= list[k + 1][0]) k++;
  if (k > 0 && t < list[k][0] + len) list[k - 1][1](gg);
  gg.save(); gg.globalAlpha = k > 0 ? clamp((t - list[k][0]) / len) : 1; list[k][1](gg); gg.restore();
}
const tapAt = (gg, t, at, x, y) => ripple(gg, x, y, prog(t, at - 0.05, at + 0.45));
const hiAt = (t, at, row) => (t > at - 0.08 && t < at + 0.3 ? row : -1);
const flip = (t, at) => back(prog(t, at, at + 0.22)) ** 1 * (t >= at ? 1 : 0);
const burst = (t, at) => prog(t, at + 0.05, at + 0.6);

/* ------------------------------------------------------------ the screens --- */

const HOOK_A = ['Theft Detection Lock', 'Remote Lock'], HOOK_I = ['Stolen Device Protection'];
const wig = (t) => (t > T.wiggle && t < T.wiggle + 0.7 ? 0.22 * Math.sin((t - T.wiggle) * 28) * (1 - (t - T.wiggle) / 0.7) : 0);
const warn = (t) => (t > T.wiggle ? 0.5 + 0.5 * Math.sin((t - T.wiggle) * 9) : 0);

function androidScreen(gg, t) {
  const theft = (gg2, focus) => android(gg2, 'theft', {
    tdl: clamp(flip(t, T.tdl)), tdlBurst: burst(t, T.tdl), rl: clamp(flip(t, T.rl)), rlBurst: burst(t, T.rl), focus,
  });
  if (t < T.s2) {
    const [ix, iy] = iconCentre();
    pages(gg, t, [
      [0, (q) => card(q, HOOK_A, { nudge: Math.max(0, wig(t)), warn: warn(t) })],
      [T.s1 + 0.15, (q) => home(q)],
      [T.aSet + 0.15, (q) => android(q, 'settings', { hi: hiAt(t, T.aGoogle, ANDROID_GOOGLE_ROW) })],
      [T.aGoogle + 0.15, (q) => android(q, 'google', { tab: t >= T.aAll ? 1 : 0, hi: hiAt(t, T.aTheft, 0) })],
      [T.aTheft + 0.15, (q) => theft(q)],
    ]);
    tapAt(gg, t, T.aSet, ix, iy);
    tapAt(gg, t, T.aGoogle, 140, 232 + ANDROID_GOOGLE_ROW * 72);
    tapAt(gg, t, T.aAll, 260, 205);
    tapAt(gg, t, T.aTheft, 160, 320);
    return;
  }
  if (t < T.s3) {
    fades(gg, t, [[0, (q) => theft(q, t > T.tdl - 0.1 ? 'tdl' : null)], [T.motion + 0.25, (q) => lockscreen(q, { ios: false })], [T.lock1, (q) => { lockscreen(q, { ios: false }); locked(q, prog(t, T.lock1, T.lock1 + 0.4)); }]]);
    tapAt(gg, t, T.tdl, SW - 67, 234);
    return;
  }
  fades(gg, t, [[0, (q) => theft(q, t > T.rl - 0.1 && t < T.any ? 'rl' : null)], [T.any + 0.1, (q) => lockscreen(q, { ios: false })], [T.arrive, (q) => { lockscreen(q, { ios: false }); locked(q, prog(t, T.arrive, T.arrive + 0.4)); }]]);
  tapAt(gg, t, T.rl, SW - 67, 474);
}

function friendScreen(gg, t) {
  const typed = (s, at, dur) => s.slice(0, Math.round(clamp((t - at) / dur) * s.length));
  browser(gg, {
    url: t < T.url ? '' : typed(URL, T.url, 0.9),
    number: t < T.num ? '' : typed(NUMBER, T.num, 0.8),
    press: t > T.press && t < T.press + 0.18 ? 1 : 0,
    done: t > T.press + 0.25 ? 1 : 0,
  });
  tapAt(gg, t, T.press, SW / 2, 408);
}

function iphoneScreen(gg, t) {
  const [ix, iy] = iconCentre();
  pages(gg, t, [
    [0, (q) => card(q, HOOK_I, { ios: true, nudge: Math.max(0, -wig(t)), warn: warn(t) })],
    [T.s4 - 0.1, (q) => home(q, { ios: true })],
    [T.iSet + 0.15, (q) => ios(q, 'settings', { hi: hiAt(t, T.iFace, IOS_FACE_ROW) })],
    [T.iFace + 0.15, (q) => ios(q, 'faceid', { sdp: clamp(flip(t, T.sdp)), sdpBurst: burst(t, T.sdp), focus: t > T.sdp - 0.1 })],
  ]);
  if (t >= T.s5) {
    gg.save(); gg.globalAlpha = ease(t, T.s5, T.s5 + 0.3);
    lockscreen(gg, { ios: true, scan: t > T.bio ? prog(t, T.bio, T.bio + 0.9) + 0.01 : 0, ok: t > T.bio + 0.9 ? 1 : 0 });
    gg.restore();
  }
  tapAt(gg, t, T.iSet, ix, iy);
  tapAt(gg, t, T.iFace, 160, 189 + IOS_FACE_ROW * 58);
  tapAt(gg, t, T.sdp, SW - 65, 310);
}

/* ------------------------------------------------------- the diagram parts --- */

/** Curved motion lines either side of a phone at (x, y), size `s`, strength `p`. */
function motionLines(x, y, s, p) {
  if (p <= 0) return;
  g.save(); g.strokeStyle = COL.cyan; g.lineCap = 'round';
  [-1, 1].forEach((side) => [0, 1, 2].forEach((k) => {
    g.globalAlpha = p * (1 - k * 0.25); g.lineWidth = 10 - k * 2;
    const r = s * (0.62 + k * 0.14);
    g.beginPath(); g.arc(x, y, r, side < 0 ? Math.PI - 0.35 : -0.35, side < 0 ? Math.PI + 0.35 : 0.35); g.stroke();
  }));
  g.restore();
}
/** A white card with an emoji and a title, and, from `bio`, a green badge with a face and a fingerprint. */
function ruleCard(y, emoji, title, t, at, bio) {
  const p = back(prog(t, at - 0.05, at + 0.25)); if (p <= 0) return;
  g.save(); g.globalAlpha *= clamp(p * 3); g.translate(540, y); g.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
  g.fillStyle = COL.paper; rr(g, -390, -64, 780, 128, 34); g.fill(); g.shadowColor = 'transparent';
  text(g, emoji, -322, 2, 62, { align: 'center' });
  text(g, title, -262, 2, 46, { weight: 800, colour: COL.navy });
  const b = back(prog(t, bio, bio + 0.25));
  if (b > 0) {
    g.save(); g.translate(286, 0); g.scale(b, b);
    g.fillStyle = COL.green; rr(g, -80, -40, 160, 80, 40); g.fill();
    text(g, '🙂', -34, 2, 44, { align: 'center' }); text(g, '👆', 34, 2, 44, { align: 'center' });
    g.restore();
  }
  g.restore();
}
/** The passcode chip, crossed out from `x`. */
function passChip(y, t, at, x) {
  const p = back(prog(t, at - 0.05, at + 0.25)); if (p <= 0) return;
  const shake = t > x && t < x + 0.4 ? Math.sin((t - x) * 50) * 12 * (1 - (t - x) / 0.4) : 0;
  g.save(); g.globalAlpha *= clamp(p * 3); g.translate(540 + shake, y); g.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
  g.fillStyle = 'rgba(11,16,40,.9)'; rr(g, -300, -56, 600, 112, 56); g.fill();
  g.strokeStyle = t > x ? COL.red : 'rgba(255,255,255,.5)'; g.lineWidth = 5; g.stroke();
  text(g, '••••', -170, 6, 60, { weight: 900, colour: '#fff', align: 'center' });
  text(g, 'Passcode alone', 60, 2, 40, { weight: 800, colour: '#fff', align: 'center' });
  const s = prog(t, x, x + 0.25);
  if (s > 0) {
    g.strokeStyle = 'rgba(239,68,68,.85)'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-270, 0); g.lineTo(-270 + 540 * s, 0); g.stroke();
    const b = back(prog(t, x + 0.15, x + 0.4));
    g.save(); g.translate(300, -50); g.scale(b, b); g.fillStyle = COL.red; g.beginPath(); g.arc(0, 0, 38, 0, TAU); g.fill();
    text(g, '✕', 0, 3, 44, { weight: 900, colour: '#fff', align: 'center' }); g.restore();
  }
  g.restore();
}
/** Home and work: a soft ring with both inside, a dashed line out to where the phone is. */
function places(t, phoneX, phoneY) {
  const p = back(prog(t, T.s5 + 0.05, T.s5 + 0.35)), out = 1 - ease(t, T.s6, T.s6 + 0.3);
  if (p <= 0 || out <= 0) return;
  const x = 290, y = 700;
  g.save(); g.globalAlpha = clamp(p * 3) * out;
  g.setLineDash([4, 22]); g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.6)';
  g.beginPath(); g.moveTo(x + 130, y); g.lineTo(phoneX - 150, phoneY); g.stroke(); g.setLineDash([]);
  g.translate(x, y); g.scale(p, p);
  g.fillStyle = 'rgba(84,90,235,.35)'; g.beginPath(); g.arc(0, 0, 125, 0, TAU); g.fill();
  g.strokeStyle = COL.cyan; g.lineWidth = 5; g.stroke();
  text(g, '🏠', -40, -12, 72, { align: 'center' }); text(g, '🏢', 42, 14, 72, { align: 'center' });
  g.restore();
}
/** The motion sensor's trace: calm wobble, then a sharp spike at the jolt; tags for what it found and did. */
function sensor(t) {
  const p = ease(t, T.motion + 0.5, T.motion + 0.85), out = 1 - ease(t, T.s3 - 0.1, T.s3 + 0.2);
  if (p <= 0 || out <= 0) return;
  const cx = 540, cy = 1405, w = 780, h = 190;
  g.save(); g.globalAlpha = p * out; g.translate(0, (1 - p) * 40);
  g.fillStyle = 'rgba(11,16,40,.88)'; rr(g, cx - w / 2, cy - h / 2, w, h, 30); g.fill();
  g.strokeStyle = 'rgba(9,183,220,.6)'; g.lineWidth = 3; g.stroke();
  text(g, '📈 Motion sensor', cx - w / 2 + 28, cy - h / 2 + 34, 30, { weight: 800, colour: '#fff' });
  const x0 = cx - w / 2 + 28, x1 = cx + w / 2 - 28, mid = cy + 28, amp = 52, N = 140;
  const v = (ts) => 0.12 * Math.sin(ts * 21) + 0.07 * Math.sin(ts * 47 + 1) + (ts > T.jolt - 0.15 ? Math.sin((ts - T.jolt + 0.15) * 34) * Math.exp(-(ts - T.jolt + 0.15) * 4.5) : 0);
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, mid); g.lineTo(x1, mid); g.stroke();
  g.lineWidth = 5; g.lineJoin = 'round'; g.lineCap = 'round';
  let prev = null;
  for (let i = 0; i <= N; i++) {
    const ts = t - (1 - i / N) * 2.2, x = x0 + (x1 - x0) * i / N, y = mid - Math.max(-1, Math.min(1, v(ts))) * amp;
    if (prev) { g.strokeStyle = ts > T.jolt - 0.15 && ts < T.jolt + 0.6 ? COL.red : COL.cyan; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(x, y); g.stroke(); }
    prev = [x, y];
  }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(prev[0], prev[1], 8, 0, TAU); g.fill();
  const tag = (s2, col, at) => {
    const q = back(prog(t, at, at + 0.25)); if (q <= 0) return;
    g.save(); g.translate(cx + w / 2 - 28, cy - h / 2 + 34); g.scale(q, q);
    g.font = `800 26px ${DOM_FONT}`; const tw = g.measureText(s2).width + 36;
    g.fillStyle = col; rr(g, -tw, -24, tw, 48, 24); g.fill();
    text(g, s2, -tw / 2, 1, 26, { weight: 800, colour: '#fff', align: 'center' });
    g.restore();
  };
  if (t < T.lock1) tag('Snatch detected!', COL.red, T.jolt + 0.1); else tag('Screen locked 🔒', COL.green, T.lock1);
  g.restore();
}
/** The one-hour ring: a timer counting down from 1:00:00, seconds ticking. */
function hourRing(t) {
  const p = ease(t, T.s6 + 0.3, T.s6 + 0.75), out = 1 - ease(t, T.s7 - 0.3, T.s7 - 0.05);
  if (p <= 0 || out <= 0) return;
  const x = 540, y = 930, R = 280, ticked = Math.max(0, Math.floor((t - T.hour) * 2));
  g.save(); g.globalAlpha = out; g.translate(x, y); g.scale(0.8 + 0.2 * p, 0.8 + 0.2 * p);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 34; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  const left = 1 - ticked / 3600;
  const ring = g.createLinearGradient(-R, -R, R, R); ring.addColorStop(0, COL.cyan); ring.addColorStop(1, COL.blue);
  g.strokeStyle = ring; g.lineWidth = 34; g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + TAU * p * left); g.stroke();
  const tip = -Math.PI / 2 + TAU * p * left;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(tip) * R, Math.sin(tip) * R, 22, 0, TAU); g.fill();
  const s = 3600 - ticked, hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  const clockText = `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  text(g, '🔐', 0, -150, 70, { align: 'center', alpha: p });
  text(g, clockText, 0, 0, 130, { weight: 800, colour: '#fff', align: 'center', alpha: p });
  text(g, 'to change passcode', 0, 120, 40, { weight: 700, colour: 'rgba(255,255,255,.8)', align: 'center', alpha: p });
  g.restore();
}
/** The number, counting up, with the skyline. */
function stat(t) {
  const p = ease(t, T.s7 - 0.1, T.s7 + 0.25);
  if (p <= 0) return;
  const up = prog(t, T.s7 + 0.1, T.s7 + 1.4), n = Math.round(70000 * (1 - (1 - up) ** 3) / 100) * 100;
  const lift = ease(t, T.check - 0.1, T.check + 0.4);
  const y = lerp(640, 545, lift);
  const sky = 1 - lift;
  skyline(g, W, 1330, t, p * sky);
  g.save(); g.globalAlpha = p;
  const sc = 1 + 0.06 * Math.max(0, 1 - Math.abs(t - (T.s7 + 1.45)) / 0.2);
  g.translate(540, y); g.scale(sc, sc);
  g.shadowColor = 'rgba(9,183,220,.6)'; g.shadowBlur = 40;
  text(g, `${n.toLocaleString('en-GB')}${up >= 1 ? '+' : ''}`, 0, 0, 176, { weight: 900, colour: '#fff', align: 'center' });
  g.shadowColor = 'transparent';
  text(g, 'phones stolen in London', 0, 120, 48, { weight: 800, colour: COL.cyan, align: 'center' });
  text(g, 'in 2025', 0, 180, 48, { weight: 800, colour: COL.cyan, align: 'center' });
  g.restore();
  text(g, 'Source: Mayor of London, Feb 2026', 540, 1400, 28, { weight: 600, colour: 'rgba(255,255,255,.65)', align: 'center', alpha: p * sky });
}

/* ------------------------------------------------------------ the sounds --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const tap = (t) => { say(t, 'click', 0.14, { pitch: 1.3 }); say(t + 0.14, 'whoosh', 0.05, { dur: 0.25 }); };
  const on = (t) => { say(t, 'click', 0.16, { pitch: 1.1 }); say(t + 0.02, 'pop', 0.2, { pitch: 1.3 }); say(t + 0.05, 'chime', 0.12, { pitch: 1568 }); };
  const lock = (t) => { say(t, 'clack', 0.22, { pitch: 0.6 }); say(t + 0.01, 'thud', 0.18, { pitch: 1.4 }); };
  say(0, 'whoosh', 0.12, { dur: 0.3 }); say(0.04, 'pop', 0.18, { pitch: 1.1 }); say(0.1, 'pop', 0.16, { pitch: 1.3 });
  [0.05, 0.4, 0.62].forEach((t, k) => say(t, 'pop', 0.12, { pitch: 1 + k * 0.2 }));
  say(T.wiggle, 'clack', 0.12, { pitch: 0.8, pan: -0.3 }); say(T.wiggle + 0.12, 'clack', 0.12, { pitch: 0.9, pan: 0.3 });
  say(T.s1, 'whoosh', 0.14, { dur: 0.45 });
  [T.aSet, T.aGoogle, T.aAll, T.aTheft].forEach(tap);
  on(T.tdl);
  say(T.s2 + 0.8, 'whoosh', 0.08, { dur: 0.35 });
  say(T.jolt - 0.1, 'whoosh', 0.18, { dur: 0.35 }); say(T.jolt, 'slap', 0.12);
  lock(T.lock1);
  say(T.s3, 'whoosh', 0.1, { dur: 0.35 }); on(T.rl);
  say(T.any, 'whoosh', 0.14, { dur: 0.45 });
  [...URL].forEach((_, k) => say(T.url + k * 0.9 / URL.length, 'tick', 0.06));
  [...NUMBER].forEach((_, k) => say(T.num + k * 0.8 / NUMBER.length, 'tick', 0.06));
  say(T.press, 'click', 0.16, { pitch: 1.2 }); say(T.press + 0.08, 'whoosh', 0.16, { dur: 0.5 }); lock(T.arrive); say(T.arrive + 0.05, 'chime', 0.1, { pitch: 1318 });
  say(T.s4, 'whoosh', 0.16, { dur: 0.45 });
  [T.iSet, T.iFace].forEach(tap); on(T.sdp);
  say(T.s5, 'whoosh', 0.1, { dur: 0.4 }); say(T.s5 + 0.15, 'pop', 0.14);
  say(T.pw, 'pop', 0.16, { pitch: 1.1 }); say(T.erase, 'pop', 0.16, { pitch: 1.25 });
  say(T.bio, 'pop', 0.14, { pitch: 1.4 }); say(T.bio + 0.9, 'chime', 0.12, { pitch: 2093 });
  say(T.nopass - 0.6, 'pop', 0.14, { pitch: 0.9 }); say(T.nopass, 'scrape', 0.12); say(T.nopass + 0.15, 'thud', 0.18);
  say(T.s6, 'whoosh', 0.14, { dur: 0.5 });
  for (let k = 0; T.hour + k * 0.5 < T.s7 - 0.1; k++) say(T.hour + k * 0.5, 'tick', 0.09);
  say(T.s7, 'whoosh', 0.12, { dur: 0.4 });
  for (let k = 0; k < 14; k++) say(T.s7 + 0.1 + 1.3 * (1 - (1 - k / 14) ** 0.5), 'tick', 0.06);
  say(T.s7 + 1.4, 'pop', 0.2, { pitch: 0.9 }); say(T.s7 + 1.42, 'chime', 0.1, { pitch: 1046.5 });
  on(T.check + 0.45); on(T.check + 0.75);
  end.sounds(END).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */

function render(t) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  backdrop(g, W, H, t);

  // Where each phone is: [x, y, screen width, turn, alpha].
  const pop = back(prog(t, 0, 0.3));
  const A = keys(t, [
    [0, [325, 1130, 330, -0.04, 1]],
    [T.s1, [540, 1000, 470, 0, 1]],
    [T.s2, [540, holdRow(234, 880, 600), 600, 0, 1]],
    [T.motion, [540, 890, 330, 0, 1]],
    [T.s3, [540, holdRow(474, 1000, 600), 600, 0, 1]],
    [T.any, [818, 1150, 215, 0.06, 1]],
    [T.s4, [-300, 1120, 230, 0.06, 1]],
    [T.check, [325, 1150, 300, -0.04, 1]],
  ]);
  const I = keys(t, [
    [0, [755, 1130, 330, 0.04, 1]],
    [T.s1, [1400, 1100, 290, 0.2, 1]],
    [T.s4, [540, 1000, 470, 0, 1]],
    [T.sdp - 0.45, [540, holdRow(310, 960, 600), 600, 0, 1], 0.4],
    [T.s5, [720, 690, 210, 0, 1]],
    [T.s6, [1400, 690, 210, 0.2, 1]],
    [T.check, [755, 1150, 300, 0.04, 1]],
  ]);
  const F = keys(t, [[0, [-400, 1000, 400, -0.1, 1]], [T.any, [375, 1000, 440, 0, 1]], [T.s4, [-500, 1000, 400, -0.1, 1]]]);
  const hookScale = 0.85 + 0.15 * pop;

  // The jolt: a quick shove sideways and back, with motion lines (no hands, no people).
  const j = prog(t, T.jolt - 0.15, T.jolt + 0.45);
  const shove = j > 0 && j < 1 ? Math.sin(j * Math.PI * 3) * (1 - j) : 0;
  const lines = t > T.motion + 0.3 && t < T.s3 ? clamp(prog(t, T.motion + 0.3, T.motion + 0.6)) * (t < T.lock1 ? 1 : 1 - prog(t, T.lock1, T.lock1 + 0.4)) : 0;
  if (lines > 0) motionLines(A[0] + shove * 60, A[1], 330 * 1.25, lines * (0.6 + 0.4 * Math.abs(shove)));

  // The stat and the timer and the rules sit behind the phones.
  stat(t); hourRing(t); places(t, I[0], I[1]); sensor(t);

  // The signal from the friend's phone to yours.
  if (t > T.press + 0.05 && t < T.arrive + 0.3) {
    const p = prog(t, T.press + 0.05, T.arrive), fx = F[0] + 40, fy = F[1] + 40, ax = A[0], ay = A[1] - 60;
    const mx = (fx + ax) / 2, my = Math.min(fy, ay) - 300;
    g.save(); g.setLineDash([2, 20]); g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(9,183,220,.8)';
    g.globalAlpha = 1 - prog(t, T.arrive, T.arrive + 0.3);
    g.beginPath(); g.moveTo(fx, fy); g.quadraticCurveTo(mx, my, ax, ay); g.stroke(); g.setLineDash([]);
    const q = Math.min(1, p), bx = (1 - q) ** 2 * fx + 2 * (1 - q) * q * mx + q * q * ax, by = (1 - q) ** 2 * fy + 2 * (1 - q) * q * my + q * q * ay;
    g.shadowColor = COL.cyan; g.shadowBlur = 30; g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, 22, 0, TAU); g.fill();
    text(g, '🔒', bx, by + 2, 26, { align: 'center' });
    g.restore();
  }

  // The phones.
  const draw = (P, kind, screen, scale = 1, dx = 0, rot = 0) => {
    if (P[0] < -250 || P[0] > 1330) return;
    phone(g, P[0] + dx, P[1], P[2] * scale, { kind, rot: P[3] + rot, alpha: P[4] * (1 - ease(t, END, END + 0.3)), draw: (q) => screen(q, t) });
  };
  if (t < T.s4 + 0.6 || t > T.check - 0.2) {
    const checkOn = t > T.check - 0.2;
    draw(A, 'android', checkOn ? (q) => card(q, HOOK_A, { on: [clamp(flip(t, T.check + 0.45)), clamp(flip(t, T.check + 0.45))] }) : androidScreen, t < T.s1 ? hookScale : 1, shove * 60, shove * 0.12);
  }
  if (t > T.any - 0.1 && t < T.s4 + 0.6) draw(F, 'friend', friendScreen);
  if (t < T.s1 + 0.6 || (t > T.s4 - 0.2 && t < T.s6 + 0.6) || t > T.check - 0.2) {
    const checkOn = t > T.check - 0.2;
    draw(I, 'iphone', checkOn ? (q) => card(q, HOOK_I, { ios: true, on: [clamp(flip(t, T.check + 0.75))] }) : iphoneScreen, t < T.s1 ? hookScale : 1);
  }

  // The rules (line 5) in front.
  if (t > T.s5 && t < T.s6 + 0.4) {
    const out = 1 - ease(t, T.s6, T.s6 + 0.3);
    g.save(); g.globalAlpha = out;
    ruleCard(1080, '🔑', 'Saved passwords', t, T.pw, T.bio + 0.1);
    ruleCard(1240, '🗑️', 'Erase phone', t, T.erase, T.bio + 0.25);
    passChip(1420, t, T.nopass - 0.6, T.nopass);
    g.restore();
  }

  // The menu path, as chips on its words.
  const path = (items, from, to) => {
    if (t < from || t > to) return;
    g.save(); g.globalAlpha = 1 - ease(t, to - 0.25, to);
    crumbs(g, items, t, { top: 300, size: 38 });
    g.restore();
  };
  path([['⚙️ Settings', T.aSet], ['Google', T.aGoogle], ['All services', T.aAll], ['Theft protection', T.aTheft]], T.aSet - 0.2, T.s2 + 0.1);
  path([['⚙️ Settings', T.iSet], ['Face ID & Passcode', T.iFace], ['Stolen Device Protection', T.sdp - 0.25]], T.iSet - 0.2, T.s5);

  // The keyword for the moment.
  labels(t, [
    [T.s1 + 0.35, '📱 On Android'],
    [T.aSet - 0.2, ''],
    [T.s2 + 0.3, '✅ Theft Detection Lock'],
    [T.motion + 0.3, '⚡ Feels a sudden snatch'],
    [T.lock1, '🔒 Locks by itself'],
    [T.rl - 0.05, '✅ Remote Lock'],
    [T.any + 0.1, '📱 From any phone'],
    [T.url, '🌐 android.com/lock'],
    [T.num, '📞 Your number'],
    [T.arrive, '🔒 Locked!'],
    [T.s4 + 0.1, '📱 On iPhone'],
    [T.iSet - 0.2, ''],
    [T.s5 + 0.1, '📍 Away from home or work'],
    [T.bio, '🙂 Face or 👆 fingerprint'],
    [T.s6 + 0.3, '🔐 Changing your passcode?'],
    [T.hour, '⏳ A one-hour wait'],
    [T.s7 + 0.1, ''],
    [T.check, '✅ Check yours today'],
  ], END);

  hook.update(t);
  end.update(t, t >= END ? END : Infinity, ASK);
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((s, line) => ({ t: line === QUESTION.line ? ASK : s, line })),
  mix: { voice: 'clear', sounds: 0.42 },
  music: {
    mood: 'pulse', seed: 1112, level: 0.24, warm: true,
    scenes: [{ start: 0, end: T.s1, kind: 'device' }, { start: T.s1, end: T.s4, kind: 'hero' }, { start: T.s4, end: T.s7, kind: 'statement' }, { start: T.s7, end: END, kind: 'hero' }, { start: END, end: DURATION, kind: 'end' }],
    drops: [T.s2, T.s4],
  },
  info: { cover: 0.85, duration: DURATION, end: +END.toFixed(2), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])) },
});
