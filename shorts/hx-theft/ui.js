/*
 * The 2D "Phone trick" kit: a flat-vector phone, its screens (an Android-style and an iPhone-style settings app, a
 * browser), toggles, tap ripples, chips, a London skyline. Everything is drawn on a 2D canvas as a pure function of
 * the state it is given. The phones are generic: no maker's logo, no copied icons; menu names are as the official
 * help pages give them.
 */
export const TAU = Math.PI * 2;
export const FONT = 'Montserrat, "Arial Rounded MT Bold", "Helvetica Neue", "Noto Color Emoji", sans-serif';
export const C = { navy: '#0B1028', ink: '#141a33', blue: '#545AEB', cyan: '#09B7DC', green: '#22c55e', red: '#ef4444', amber: '#f59e0b', paper: '#f7f8fc', grey: '#c5cad6' };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (p) => p * p * p * (p * (p * 6 - 15) + 10);
export const back = (p) => { const c = 1.9; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };
export const lerp = (a, b, p) => a + (b - a) * p;
export const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export function mixHex(a, b, p) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, p));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
export function text(g, s, x, y, size, { weight = 700, colour = '#fff', align = 'left', base = 'middle', alpha = 1 } = {}) {
  g.save(); g.globalAlpha *= alpha;
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = colour; g.textAlign = align; g.textBaseline = base;
  g.fillText(s, x, y); g.restore();
}

/* ------------------------------------------------------------------ backdrop --- */

/** Deep navy, a faint grid drifting, three soft glows wandering, a vignette. */
export function backdrop(g, W, H, t) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d1433'); bg.addColorStop(1, '#141d48');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  [[C.blue, 0.38, 520, 0.12], [C.cyan, 0.22, 440, 0.09], ['#8b5cf6', 0.18, 380, 0.07]].forEach(([col, a, r, sp], k) => {
    const x = W * (0.5 + 0.38 * Math.sin(t * sp * 2 + k * 2.1)), y = H * (0.45 + 0.32 * Math.cos(t * sp * 1.6 + k * 1.3));
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.globalAlpha = a; g.fillStyle = rg; g.fillRect(0, 0, W, H); g.restore();
  });
  g.save(); g.strokeStyle = 'rgba(255,255,255,.045)'; g.lineWidth = 2;
  const off = (t * 14) % 72;
  for (let x = -72 + off; x < W; x += 72) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = -72 + off; y < H; y += 72) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.restore();
  for (let k = 0; k < 34; k++) {
    const sx = ((k * 0.6180339) % 1) * W, sp = 12 + (k % 5) * 7, r = 2 + (k % 4) * 1.6;
    const y = (((k * 0.3819) % 1) * (H + 200) - t * sp) % (H + 200);
    const yy = y < -100 ? y + H + 200 : y, x = sx + 30 * Math.sin(t * 0.4 + k);
    g.fillStyle = `rgba(${k % 3 ? '160,200,255' : '120,240,255'},${0.12 + 0.1 * Math.sin(t * 1.1 + k * 2.3) ** 2})`;
    g.beginPath(); g.arc(x, yy, r, 0, TAU); g.fill();
  }
  const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

/* ------------------------------------------------------------------ the phone --- */

export const SW = 390, SH = 844;   // screen units

/**
 * A phone at centre (cx, cy), screen `w` px wide, turned by `rot`; `draw(g)` paints the screen in 390x844 units.
 * `kind` 'iphone': a flat metal band, even black bezel, big round corners, a pill-shaped camera cutout, buttons on
 * both sides. 'android' (graphite) or 'friend' (blue): a thinner bezel, a small round punch-hole camera, the volume
 * rocker and power key both on the right. No maker's logo on either.
 */
export function phone(g, cx, cy, w, { kind = 'android', rot = 0, alpha = 1, draw }) {
  const ios = kind === 'iphone';
  const s = w / SW, h = SH * s, pad = (ios ? 15 : 10) * s, bw = w + pad * 2, bh = h + pad * 2, r = (ios ? 64 : 46) * s;
  const band = ios ? ['#d9d4cc', '#a9a49c', '#e6e1d9'] : kind === 'friend' ? ['#6f86c9', '#3d4f86', '#6a80c2'] : ['#4a4f59', '#202329', '#454a54'];
  g.save(); g.globalAlpha *= alpha; g.translate(cx, cy); g.rotate(rot);
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 60 * s; g.shadowOffsetY = 30 * s;
  g.fillStyle = band[1]; rr(g, -bw / 2, -bh / 2, bw, bh, r); g.fill(); g.restore();
  // Side buttons, drawn first so the band covers their inner half.
  g.fillStyle = band[1];
  const btn = (x, y, len) => { rr(g, x, y, 8 * s, len * s, 3 * s); g.fill(); };
  if (ios) { btn(-bw / 2 - 4 * s, -bh * 0.33, 34); btn(-bw / 2 - 4 * s, -bh * 0.24, 62); btn(-bw / 2 - 4 * s, -bh * 0.15, 62); btn(bw / 2 - 4 * s, -bh * 0.25, 96); }
  else { btn(bw / 2 - 4 * s, -bh * 0.3, 110); btn(bw / 2 - 4 * s, -bh * 0.1, 56); }
  const fr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  fr.addColorStop(0, band[0]); fr.addColorStop(0.5, band[1]); fr.addColorStop(1, band[2]);
  g.fillStyle = fr; rr(g, -bw / 2, -bh / 2, bw, bh, r); g.fill();
  if (ios) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5 * s; rr(g, -bw / 2 + 1.5 * s, -bh / 2 + 1.5 * s, bw - 3 * s, bh - 3 * s, r - 1.5 * s); g.stroke(); }
  const inset = (ios ? 4 : 3) * s;
  g.fillStyle = '#05060a'; rr(g, -bw / 2 + inset, -bh / 2 + inset, bw - inset * 2, bh - inset * 2, r - inset); g.fill();
  const sr = r - pad;
  g.save(); rr(g, -w / 2, -h / 2, w, h, sr); g.clip();
  g.translate(-w / 2, -h / 2); g.scale(s, s);
  draw(g);
  g.restore();
  // The front camera: a pill on the iPhone, a small hole on Android.
  g.fillStyle = '#000';
  if (ios) { rr(g, -62 * s, -h / 2 + 11 * s, 124 * s, 36 * s, 18 * s); g.fill(); g.fillStyle = 'rgba(40,60,110,.8)'; g.beginPath(); g.arc(40 * s, -h / 2 + 29 * s, 6 * s, 0, TAU); g.fill(); }
  else { g.beginPath(); g.arc(0, -h / 2 + 20 * s, 8 * s, 0, TAU); g.fill(); g.fillStyle = 'rgba(80,120,200,.45)'; g.beginPath(); g.arc(-2 * s, -h / 2 + 18 * s, 2.6 * s, 0, TAU); g.fill(); }
  g.save(); rr(g, -w / 2, -h / 2, w, h, sr); g.clip();
  const sh = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  sh.addColorStop(0, 'rgba(255,255,255,.10)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(-w / 2, -h / 2, w, h);
  g.restore();
  g.restore();
}

/** A tap ripple at (x, y) in screen units, p 0..1. */
export function ripple(g, x, y, p) {
  if (p <= 0 || p >= 1) return;
  g.save(); g.globalAlpha = 0.35 * (1 - p); g.fillStyle = '#5b6cff';
  g.beginPath(); g.arc(x, y, 14 + p * 70, 0, TAU); g.fill();
  g.globalAlpha = 0.9 * (1 - p); g.beginPath(); g.arc(x, y, 18 * (1 - p * 0.4), 0, TAU); g.fill();
  g.restore();
}

export const ANDROID_PRIMARY = '#3d5afe';
const IOS_GREEN = '#34c759';

/**
 * A switch at (x, y) (its left-middle), `on` 0..1, with a ring burst as it lands. iOS: the green pill with a big
 * white knob. Android: the Material switch, an outlined track and a small grey thumb that grows, turns white and
 * shows a tick on a filled blue track.
 */
export function toggle(g, x, y, on, { ios = false, burst = 0 } = {}) {
  const w = ios ? 62 : 58, h = ios ? 36 : 34, ring = ios ? IOS_GREEN : ANDROID_PRIMARY;
  if (ios) {
    g.fillStyle = mixHex('#e1e1e6', IOS_GREEN, on); rr(g, x, y - h / 2, w, h, h / 2); g.fill();
    const kx = x + h / 2 + (w - h) * on;
    g.save(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(kx, y, h / 2 - 2.5, 0, TAU); g.fill(); g.restore();
  } else {
    g.fillStyle = mixHex('#e1e2ec', ANDROID_PRIMARY, on); rr(g, x, y - h / 2, w, h, h / 2); g.fill();
    if (on < 1) { g.save(); g.globalAlpha *= 1 - on; g.strokeStyle = '#75777f'; g.lineWidth = 2.2; rr(g, x + 1.1, y - h / 2 + 1.1, w - 2.2, h - 2.2, h / 2); g.stroke(); g.restore(); }
    const kr = lerp(8, 12.5, on), kx = x + h / 2 + (w - h) * on;
    g.fillStyle = mixHex('#75777f', '#ffffff', on); g.beginPath(); g.arc(kx, y, kr, 0, TAU); g.fill();
    if (on > 0.6) {
      g.save(); g.globalAlpha *= (on - 0.6) / 0.4; g.strokeStyle = ANDROID_PRIMARY; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(kx - 5.5, y + 0.5); g.lineTo(kx - 1.5, y + 4.5); g.lineTo(kx + 6, y - 4); g.stroke(); g.restore();
    }
  }
  if (burst > 0 && burst < 1) {
    g.save(); g.strokeStyle = ring; g.globalAlpha = 1 - burst; g.lineWidth = 5 * (1 - burst);
    rr(g, x - 10 * burst * 3, y - h / 2 - 10 * burst * 3, w + 60 * burst, h + 60 * burst, (h + 60 * burst) / 2); g.stroke(); g.restore();
  }
}

/** The status bar: iOS puts a bold time and the icons either side of the camera pill; Android a small time and a percentage. */
function status(g, dark, ios = false) {
  const ink = dark ? '#fff' : '#111';
  g.fillStyle = ink; g.strokeStyle = ink;
  if (ios) {
    text(g, '9:41', 62, 30, 18, { weight: 800, colour: ink, align: 'center' });
    [0, 1, 2, 3].forEach((k) => { rr(g, 284 + k * 5.5, 34 - 3 - k * 2.4, 4, 4 + k * 2.4, 1.2); g.fill(); });
    g.lineWidth = 2.4; g.lineCap = 'round';
    [10, 6.5, 3].forEach((r) => { g.beginPath(); g.arc(316, 36, r, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); });
    g.beginPath(); g.arc(316, 36, 1.5, 0, TAU); g.fill();
    g.lineWidth = 1.4; g.globalAlpha *= 0.5; rr(g, 334, 23, 26, 13, 4); g.stroke(); g.globalAlpha /= 0.5;
    rr(g, 336, 25, 19, 9, 2.5); g.fill(); rr(g, 361, 27, 2, 5, 1); g.fill();
  } else {
    text(g, '9:41', 26, 24, 15, { weight: 600, colour: ink });
    g.lineWidth = 2.2; g.lineCap = 'round';
    [9, 5.5].forEach((r) => { g.beginPath(); g.arc(282, 30, r, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); });
    g.beginPath(); g.moveTo(296, 30); g.lineTo(308, 18); g.lineTo(308, 30); g.closePath(); g.fill();
    rr(g, 318, 17, 8, 14, 2); g.fill(); rr(g, 320, 15, 4, 2, 1); g.fill();
    text(g, '85%', 331, 24, 13, { weight: 600, colour: ink });
  }
}

/* ------------------------------------------------------------------ screens --- */

const APPS = [['💬', '#34c759', 'Messages'], ['📷', '#8e8e93', 'Camera'], ['🗺️', '#0a84ff', 'Maps'], ['⚙️', '#8e8e93', 'Settings'], ['🎵', '#ff375f', 'Music'], ['📅', '#ffffff', 'Calendar'], ['✉️', '#0a84ff', 'Mail'], ['📝', '#ffd60a', 'Notes'], ['🌤️', '#5ac8fa', 'Weather'], ['🧮', '#1c1c1e', 'Calculator'], ['🎧', '#a855f7', 'Podcasts'], ['📚', '#ff9f0a', 'Books']];
const DOCK = [['📞', '#34c759'], ['🧭', '#0a84ff'], ['💬', '#34c759'], ['🎵', '#ff375f']];
const AND_APPS = [['💬', '#d3e3fd'], ['📷', '#e3e3e3'], ['🗺️', '#c4eed0'], ['⚙️', '#dfe3eb'], ['🎵', '#ffdad6'], ['📅', '#d3e3fd'], ['✉️', '#ffdad6'], ['📝', '#fff0c2'], ['🌤️', '#d3e3fd'], ['🧮', '#e3e3e3'], ['🎧', '#eaddff'], ['📚', '#ffe0b2']];

/** A home screen with the settings icon at `settingsAt` [col, row]. iOS: rounded squares, a dock, a Search pill. Android: round icons, a date and weather line, a search bar. */
export function home(g, { ios = false, settingsAt = [3, 1] } = {}) {
  const wp = g.createLinearGradient(0, 0, SW, SH);
  if (ios) { wp.addColorStop(0, '#ffb199'); wp.addColorStop(0.5, '#ff6f91'); wp.addColorStop(1, '#6a5acd'); }
  else { wp.addColorStop(0, '#9be7ff'); wp.addColorStop(0.45, '#4f7bd9'); wp.addColorStop(1, '#1e2a5e'); }
  g.fillStyle = wp; g.fillRect(0, 0, SW, SH);
  status(g, true, ios);
  if (!ios) {
    text(g, 'Thu, 13 Nov', 30, 112, 30, { weight: 500, colour: '#fff' });
    text(g, '☁️  12°C', 30, 152, 20, { weight: 500, colour: 'rgba(255,255,255,.9)' });
  }
  APPS.forEach(([e, col, name], k) => {
    const c = k % 4, r = Math.floor(k / 4), x = 30 + c * 88, y = 230 + r * 104;
    if (ios) { g.fillStyle = col; rr(g, x, y, 66, 66, 16); g.fill(); }
    else { g.fillStyle = AND_APPS[k][1]; g.beginPath(); g.arc(x + 33, y + 33, 31, 0, TAU); g.fill(); }
    text(g, e, x + 33, y + 35, ios ? 34 : 30, { align: 'center' });
    text(g, name, x + 33, y + 82, 12, { colour: '#fff', align: 'center', weight: 600 });
  });
  if (ios) {
    g.fillStyle = 'rgba(255,255,255,.28)'; rr(g, SW / 2 - 50, SH - 168, 100, 32, 16); g.fill();
    text(g, '🔍 Search', SW / 2, SH - 151, 14, { colour: '#fff', align: 'center', weight: 600 });
    g.fillStyle = 'rgba(255,255,255,.28)'; rr(g, 14, SH - 122, SW - 28, 98, 34); g.fill();
    DOCK.forEach(([e, col], k) => { const x = 30 + k * 88; g.fillStyle = col; rr(g, x, SH - 106, 66, 66, 16); g.fill(); text(g, e, x + 33, SH - 71, 34, { align: 'center' }); });
    g.fillStyle = '#fff'; rr(g, SW / 2 - 67, SH - 13, 134, 5, 3); g.fill();
  } else {
    DOCK.forEach(([e], k) => { const x = 30 + k * 88; g.fillStyle = AND_APPS[k][1]; g.beginPath(); g.arc(x + 33, SH - 170, 31, 0, TAU); g.fill(); text(g, e, x + 33, SH - 168, 30, { align: 'center' }); });
    g.fillStyle = 'rgba(255,255,255,.92)'; rr(g, 24, SH - 112, SW - 48, 58, 29); g.fill();
    text(g, '🔍', 54, SH - 82, 20, { align: 'center' }); text(g, 'Search', 76, SH - 82, 17, { colour: '#5f6368', weight: 500 });
    text(g, '🎤', SW - 54, SH - 82, 20, { align: 'center' });
    g.fillStyle = 'rgba(255,255,255,.85)'; rr(g, SW / 2 - 54, SH - 18, 108, 5, 3); g.fill();
  }
}
export const iconCentre = (settingsAt = [3, 1]) => [30 + settingsAt[0] * 88 + 33, 230 + settingsAt[1] * 104 + 33];

const ANDROID_ROWS = [['📶', 'Network & internet', '#4f8bf9'], ['🔗', 'Connected devices', '#4caf50'], ['▦', 'Apps', '#ff7043'], ['🔔', 'Notifications', '#ab47bc'], ['🔋', 'Battery', '#66bb6a'], ['☀️', 'Display', '#ffa726'], ['🛡️', 'Security & privacy', '#26a69a'], ['👤', 'Google', '#8a94a6']];
export const ANDROID_GOOGLE_ROW = 7;

/** Android-style settings pages: 'settings', 'google' (tab: 0 recommended, 1 all services), 'theft'. */
export function android(g, page, st = {}) {
  g.fillStyle = '#f4f6fb'; g.fillRect(0, 0, SW, SH);
  status(g, false, false);
  g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, SW / 2 - 54, SH - 18, 108, 5, 3); g.fill();
  if (page === 'settings') {
    g.fillStyle = '#c9d3f5'; g.beginPath(); g.arc(SW - 50, 104, 22, 0, TAU); g.fill(); text(g, '🙂', SW - 50, 106, 22, { align: 'center' });
    text(g, 'Settings', 28, 110, 40, { weight: 700, colour: '#1b1f2a' });
    g.fillStyle = '#e6e9f2'; rr(g, 24, 150, SW - 48, 52, 26); g.fill();
    text(g, '🔍  Search settings', 48, 176, 17, { weight: 500, colour: '#68708a' });
    ANDROID_ROWS.forEach(([e, name, col], k) => {
      const y = 232 + k * 72;
      if (st.hi === k) { g.fillStyle = '#dfe5ff'; rr(g, 12, y - 30, SW - 24, 64, 20); g.fill(); }
      g.fillStyle = col; g.beginPath(); g.arc(52, y, 22, 0, TAU); g.fill();
      text(g, e, 52, y + 1, 20, { align: 'center', weight: 800, colour: '#fff' });
      text(g, name, 92, y, 19, { weight: 600, colour: '#1b1f2a' });
    });
  } else if (page === 'google') {
    text(g, '←', 28, 82, 26, { colour: '#1b1f2a' });
    text(g, 'Google', 28, 140, 38, { weight: 700, colour: '#1b1f2a' });
    const tab = st.tab ?? 0;
    ['Recommended', 'All services'].forEach((n, k) => {
      const x = 28 + k * 170;
      text(g, n, x, 205, 18, { weight: 700, colour: tab === k ? '#3b5bdb' : '#6b7280' });
      if (tab === k) { g.fillStyle = '#3b5bdb'; rr(g, x, 222, 130, 5, 3); g.fill(); }
    });
    g.fillStyle = '#e2e6ef'; g.fillRect(0, 230, SW, 2);
    if (tab === 1) {
      text(g, 'Personal & device safety', 28, 272, 15, { weight: 700, colour: '#3b5bdb' });
      [['🛡️', 'Theft protection'], ['🆘', 'Emergency information'], ['📍', 'Find Hub']].forEach(([e, n], k) => {
        const y = 320 + k * 70;
        if (st.hi === k) { g.fillStyle = '#dfe5ff'; rr(g, 12, y - 30, SW - 24, 62, 18); g.fill(); }
        text(g, e, 48, y, 22, { align: 'center' }); text(g, n, 86, y, 19, { weight: 600, colour: '#1b1f2a' });
      });
      text(g, 'Account services', 28, 540, 15, { weight: 700, colour: '#3b5bdb' });
      [['🔐', 'Autofill'], ['💾', 'Backup']].forEach(([e, n], k) => { const y = 588 + k * 70; text(g, e, 48, y, 22, { align: 'center' }); text(g, n, 86, y, 19, { weight: 600, colour: '#1b1f2a' }); });
    } else {
      [['👤', 'Manage your account'], ['🔐', 'Autofill'], ['💾', 'Backup']].forEach(([e, n], k) => { const y = 290 + k * 70; text(g, e, 48, y, 22, { align: 'center' }); text(g, n, 86, y, 19, { weight: 600, colour: '#1b1f2a' }); });
    }
  } else if (page === 'theft') {
    text(g, '←', 28, 82, 26, { colour: '#1b1f2a' });
    text(g, 'Theft protection', 28, 140, 34, { weight: 700, colour: '#1b1f2a' });
    [['Theft Detection Lock', 'Locks your screen if it detects a snatch', 'tdl'], ['Offline Device Lock', 'Locks your screen if it goes offline', 'odl'], ['Remote Lock', 'Lock it from android.com/lock', 'rl']].forEach(([n, d, key], k) => {
      const y = 230 + k * 120;
      g.fillStyle = st.focus === key ? '#e3e8ff' : '#ffffff'; rr(g, 16, y - 46, SW - 32, 104, 22); g.fill();
      text(g, n, 36, y - 10, 19, { weight: 700, colour: '#1b1f2a' });
      text(g, d, 36, y + 22, 13.5, { weight: 500, colour: '#68708a' });
      toggle(g, SW - 96, y + 4, st[key] ?? 0, { burst: st[`${key}Burst`] ?? 0 });
    });
    g.fillStyle = '#e3ebff'; rr(g, 16, 600, SW - 32, 96, 20); g.fill();
    text(g, 'ℹ️', 42, 648, 20, { align: 'center' });
    text(g, 'These help protect your data', 66, 634, 14.5, { weight: 600, colour: '#2b3a6b' });
    text(g, 'if your phone is lost or stolen.', 66, 660, 14.5, { weight: 600, colour: '#2b3a6b' });
  }
}

const IOS_ROWS = [['⚙️', 'General', '#8e8e93'], ['♿', 'Accessibility', '#0a84ff'], ['📷', 'Camera', '#8e8e93'], ['☀️', 'Display & Brightness', '#0a84ff'], ['🙂', 'Face ID & Passcode', '#34c759'], ['✋', 'Privacy & Security', '#0a84ff'], ['🔋', 'Battery', '#34c759']];
export const IOS_FACE_ROW = 4;

/** iPhone-style settings pages: 'settings', 'faceid'. */
export function ios(g, page, st = {}) {
  g.fillStyle = '#f2f2f7'; g.fillRect(0, 0, SW, SH);
  status(g, false, true);
  g.fillStyle = '#000'; rr(g, SW / 2 - 67, SH - 13, 134, 5, 3); g.fill();
  if (page === 'settings') {
    text(g, 'Settings', 22, 110, 38, { weight: 800, colour: '#000' });
    g.fillStyle = '#ffffff'; rr(g, 16, 160, SW - 32, IOS_ROWS.length * 58, 14); g.fill();
    IOS_ROWS.forEach(([e, n, col], k) => {
      const y = 189 + k * 58;
      if (st.hi === k) { g.fillStyle = '#e5e5ea'; g.fillRect(16, y - 29, SW - 32, 58); }
      g.fillStyle = col; rr(g, 30, y - 16, 32, 32, 8); g.fill();
      text(g, e, 46, y + 1, 18, { align: 'center' });
      text(g, n, 76, y, 18, { weight: 500, colour: '#000' });
      text(g, '›', SW - 36, y, 22, { colour: '#c7c7cc' });
      if (k < IOS_ROWS.length - 1) { g.fillStyle = '#e5e5ea'; g.fillRect(76, y + 28, SW - 92, 1); }
    });
  } else if (page === 'faceid') {
    text(g, '‹ Settings', 16, 72, 18, { weight: 500, colour: '#0a84ff' });
    text(g, 'Face ID & Passcode', SW / 2, 72, 18, { weight: 700, colour: '#000', align: 'center' });
    g.fillStyle = '#ffffff'; rr(g, 16, 110, SW - 32, 116, 14); g.fill();
    text(g, 'Set Up Face ID', 32, 139, 17, { colour: '#0a84ff', weight: 500 });
    g.fillStyle = '#e5e5ea'; g.fillRect(32, 168, SW - 48, 1);
    text(g, 'Change Passcode', 32, 197, 17, { colour: '#0a84ff', weight: 500 });
    text(g, 'STOLEN DEVICE PROTECTION', 32, 262, 13, { colour: '#6e6e73', weight: 600 });
    g.fillStyle = st.focus ? '#e9fbee' : '#ffffff'; rr(g, 16, 280, SW - 32, 60, 14); g.fill();
    text(g, 'Stolen Device Protection', 32, 310, 17, { colour: '#000', weight: 500 });
    toggle(g, SW - 96, 310, st.sdp ?? 0, { ios: true, burst: st.sdpBurst ?? 0 });
    text(g, 'Extra security when your iPhone is away', 32, 362, 13, { colour: '#6e6e73', weight: 500 });
    text(g, 'from familiar places like home or work.', 32, 380, 13, { colour: '#6e6e73', weight: 500 });
    text(g, 'ALLOW ACCESS WHEN LOCKED:', 32, 440, 13, { colour: '#6e6e73', weight: 600 });
    g.fillStyle = '#ffffff'; rr(g, 16, 458, SW - 32, 174, 14); g.fill();
    ['Notification Centre', 'Control Centre', 'Wallet'].forEach((n, k) => {
      const y = 487 + k * 58;
      text(g, n, 32, y, 17, { colour: '#000', weight: 500 });
      toggle(g, SW - 96, y, 1, { ios: true });
      if (k < 2) { g.fillStyle = '#e5e5ea'; g.fillRect(32, y + 29, SW - 48, 1); }
    });
  }
}

/** A browser on the friend's phone: the address typed so far, the number typed, the lock button pressed (0..1). */
export function browser(g, { url = '', number = '', press = 0, done = 0 }) {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, SW, SH);
  status(g, false, false);
  g.fillStyle = '#eef0f5'; rr(g, 16, 54, SW - 32, 46, 23); g.fill();
  text(g, url ? '🔒' : '🔍', 36, 77, 14); text(g, url || 'Search or type web address', 58, 77, 17, { weight: url ? 600 : 500, colour: url ? '#1b1f2a' : '#8a92a6' });
  if (!url) { [0, 1, 2, 3].forEach((k) => { g.fillStyle = ['#e8ecff', '#e6f7ef', '#fff1e0', '#f3e8ff'][k]; rr(g, 34 + k * 84, 160, 66, 66, 18); g.fill(); }); }
  if (url.length > 0 && url.length < 16) { g.fillStyle = '#3b5bdb'; g.fillRect(60 + measure(g, url, 17), 64, 2.5, 26); }
  if (url.length >= 16) {
    text(g, 'Lock your lost', 30, 170, 28, { weight: 800, colour: '#1b1f2a' });
    text(g, 'or stolen phone', 30, 206, 28, { weight: 800, colour: '#1b1f2a' });
    text(g, 'Phone number', 30, 268, 14, { weight: 600, colour: '#68708a' });
    g.strokeStyle = number ? '#3b5bdb' : '#c9cfdb'; g.lineWidth = 2; rr(g, 26, 284, SW - 52, 56, 12); g.stroke();
    text(g, number || '', 44, 313, 20, { weight: 600, colour: '#1b1f2a' });
    const by = 380, k = 1 - 0.06 * press;
    g.save(); g.translate(SW / 2, by + 28); g.scale(k, k);
    g.fillStyle = done ? C.green : '#3b5bdb'; rr(g, -(SW - 52) / 2, -28, SW - 52, 56, 28); g.fill();
    text(g, done ? '✓ Lock request sent' : 'Lock device', 0, 1, 18, { weight: 800, colour: '#fff', align: 'center' });
    g.restore();
  }
}
function measure(g, s, size) { g.save(); g.font = `600 ${size}px ${FONT}`; const w = g.measureText(s).width; g.restore(); return w; }

/** A locked screen: dark, a padlock that drops in with a bounce (p 0..1). */
export function locked(g, p) {
  g.fillStyle = `rgba(6,8,16,${0.92 * clamp(p * 2)})`; g.fillRect(0, 0, SW, SH);
  if (p <= 0) return;
  const s = back(clamp(p)), y = SH / 2 - 40;
  g.save(); g.translate(SW / 2, y); g.scale(s, s);
  g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.beginPath(); g.arc(0, -34, 38, Math.PI, 0); g.stroke();
  g.fillStyle = '#ffffff'; rr(g, -62, -34, 124, 104, 20); g.fill();
  g.fillStyle = C.navy; g.beginPath(); g.arc(0, 8, 13, 0, TAU); g.fill(); rr(g, -5, 10, 10, 30, 4); g.fill();
  g.restore();
  text(g, 'Locked', SW / 2, y + 130, 26, { weight: 800, colour: '#fff', align: 'center', alpha: clamp(p * 2 - 0.5) });
}

/* ------------------------------------------------------------------ chips and pieces --- */

/** Menu-path chips, wrapping inside [x0, x1], each popping in at its time; returns nothing. */
export function crumbs(g, items, t, { top = 300, x0 = 130, x1 = 950, size = 36 } = {}) {
  g.save(); g.font = `800 ${size}px ${FONT}`;
  const rows = [[]]; let w = 0;
  const sized = items.map(([label, at]) => ({ label, at, w: g.measureText(label).width + 44 }));
  sized.forEach((it, k) => {
    const add = it.w + (k ? 44 : 0);
    if (w + add > x1 - x0 && rows[rows.length - 1].length) { rows.push([]); w = 0; }
    rows[rows.length - 1].push(it); w += it.w + 44;
  });
  rows.forEach((row, j) => {
    const total = row.reduce((s, it) => s + it.w, 0) + (row.length - 1) * 44;
    let x = (x0 + x1) / 2 - total / 2;
    const y = top + j * (size + 40);
    row.forEach((it, k) => {
      const p = back(prog(t, it.at - 0.08, it.at + 0.2));
      if (k > 0 || j > 0) { const pa = clamp(prog(t, it.at - 0.1, it.at + 0.05)); if (k > 0) text(g, '›', x - 22, y + 2, size, { weight: 900, colour: `rgba(255,255,255,${pa})`, align: 'center' }); }
      if (p > 0) {
        g.save(); g.translate(x + it.w / 2, y); g.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p); g.globalAlpha = clamp(p * 3);
        g.fillStyle = 'rgba(11,16,40,.9)'; rr(g, -it.w / 2, -size * 0.8, it.w, size * 1.6, size * 0.8); g.fill();
        g.strokeStyle = C.cyan; g.lineWidth = 4; g.stroke();
        text(g, it.label, 0, 2, size, { weight: 800, colour: '#fff', align: 'center' });
        g.restore();
      }
      x += it.w + 44;
    });
  });
  g.restore();
}

/** A simple London skyline: towers, a clock tower, a big wheel, windows lit; drawn in line and soft fill. */
export function skyline(g, W, baseY, t, alpha = 1) {
  g.save(); g.globalAlpha *= alpha;
  const fill = 'rgba(84,90,235,.35)', line = 'rgba(160,200,255,.85)';
  g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = 4; g.lineJoin = 'round';
  const shapes = [
    [[60, 0], [60, -180], [140, -180], [140, 0]],
    [[160, 0], [160, -260], [190, -300], [220, -260], [220, 0]],                // a clock tower
    [[250, 0], [250, -150], [330, -150], [330, 0]],
    [[700, 0], [790, -420], [880, 0]],                                          // a glass shard
    [[900, 0], [900, -210], [990, -210], [990, 0]],
    [[560, 0], [560, -230], [640, -230], [640, 0]],
  ];
  shapes.forEach((pts) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, baseY + y) : g.moveTo(x, baseY + y))); g.closePath(); g.fill(); g.stroke(); });
  // Clock face.
  g.fillStyle = '#ffd166'; g.beginPath(); g.arc(190, baseY - 240, 14, 0, TAU); g.fill();
  // A big wheel, slowly turning.
  const wx = 440, wy = baseY - 170, R = 140;
  g.beginPath(); g.arc(wx, wy, R, 0, TAU); g.stroke();
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU + t * 0.15; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + Math.cos(a) * R, wy + Math.sin(a) * R); g.globalAlpha *= 0.6; g.stroke(); g.globalAlpha /= 0.6; g.fillStyle = '#9fe7ff'; g.beginPath(); g.arc(wx + Math.cos(a) * R, wy + Math.sin(a) * R, 7, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(wx - 60, baseY); g.lineTo(wx, wy); g.lineTo(wx + 60, baseY); g.stroke();
  // Windows twinkling.
  for (let k = 0; k < 40; k++) {
    const x = [70, 90, 110, 170, 200, 260, 290, 310, 570, 600, 620, 910, 940, 970][k % 14], y = baseY - 20 - ((k * 37) % 150);
    const on = Math.sin(t * 1.3 + k * 1.7) > -0.2;
    if (on) { g.fillStyle = 'rgba(255,214,102,.8)'; g.fillRect(x, y, 10, 12); }
  }
  g.strokeStyle = line; g.beginPath(); g.moveTo(0, baseY); g.lineTo(W, baseY); g.stroke();
  g.restore();
}

/** Text shrunk to fit `maxW`. */
export function fit(g, s, x, y, size, maxW, opts = {}) {
  g.save(); g.font = `${opts.weight ?? 700} ${size}px ${FONT}`; const w = g.measureText(s).width; g.restore();
  text(g, s, x, y, w > maxW ? size * maxW / w : size, opts);
}

/** The hook's screen: a shield and the settings as big rows, toggles off (or on, `on` 0..1 each; `nudge` wiggles). */
export function card(g, rows, { ios = false, on = [], nudge = 0, warn = 0 } = {}) {
  g.fillStyle = ios ? '#f2f2f7' : '#f4f6fb'; g.fillRect(0, 0, SW, SH);
  status(g, false, ios);
  text(g, ios ? '🔐' : '🛡️', SW / 2, 200, 96, { align: 'center' });
  rows.forEach((name, k) => {
    const y = 380 + k * 170, o = on[k] ?? 0;
    g.fillStyle = '#ffffff'; rr(g, 20, y - 70, SW - 40, 140, 26); g.fill();
    if (warn > 0 && o < 0.5) { g.strokeStyle = `rgba(239,68,68,${warn})`; g.lineWidth = 5; rr(g, 20, y - 70, SW - 40, 140, 26); g.stroke(); }
    fit(g, name, 40, y - 26, 32, SW - 80, { weight: 800, colour: '#1b1f2a' });
    const s = 1.5;
    g.save(); g.translate(SW - 150, y + 28); g.scale(s, s);
    toggle(g, 0, 0, clamp(o + nudge), { ios });
    g.restore();
    const tag = o > 0.5 ? 'ON' : 'OFF';
    text(g, tag, 40, y + 28, 28, { weight: 900, colour: o > 0.5 ? C.green : C.red });
  });
}

/** A lock screen: wallpaper, the time, a small lock (or a face scan, `scan` 0..1, green when `ok`). */
export function lockscreen(g, { ios = true, scan = 0, ok = 0 } = {}) {
  const wp = g.createLinearGradient(0, 0, SW, SH);
  if (ios) { wp.addColorStop(0, '#ffb199'); wp.addColorStop(0.5, '#ff6f91'); wp.addColorStop(1, '#6a5acd'); }
  else { wp.addColorStop(0, '#9be7ff'); wp.addColorStop(0.45, '#4f7bd9'); wp.addColorStop(1, '#1e2a5e'); }
  g.fillStyle = wp; g.fillRect(0, 0, SW, SH);
  status(g, true, ios);
  if (ios) {
    // iOS: a small lock under the pill, the date, a big bold clock; torch and camera buttons; the home bar.
    text(g, 'Thursday 13 November', SW / 2, 118, 20, { weight: 600, colour: 'rgba(255,255,255,.9)', align: 'center' });
    text(g, '9:41', SW / 2, 192, 104, { weight: 800, colour: '#fff', align: 'center' });
    [[62, '🔦'], [SW - 62, '📷']].forEach(([x, e]) => { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x, SH - 92, 26, 0, TAU); g.fill(); text(g, e, x, SH - 90, 22, { align: 'center' }); });
    g.fillStyle = '#fff'; rr(g, SW / 2 - 67, SH - 13, 134, 5, 3); g.fill();
    if (scan <= 0) text(g, '🔒', SW / 2, 74, 20, { align: 'center' });
  } else {
    // Android: the date, a big two-line clock, the fingerprint circle, the gesture bar.
    text(g, 'Thu, 13 Nov', 34, 100, 20, { weight: 500, colour: '#fff' });
    text(g, '09', 30, 200, 132, { weight: 400, colour: '#e8f0ff' });
    text(g, '41', 30, 330, 132, { weight: 400, colour: '#cfe0ff' });
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.4; g.lineCap = 'round';
    [8, 14, 20, 26].forEach((r, k) => { g.beginPath(); g.arc(SW / 2, SH - 150, r, Math.PI * (1.15 - k * 0.04), Math.PI * (1.85 + k * 0.04)); g.stroke(); });
    g.beginPath(); g.moveTo(SW / 2, SH - 150); g.lineTo(SW / 2, SH - 128); g.stroke();
    text(g, '🔒', SW / 2, SH - 205, 18, { align: 'center' });
    g.fillStyle = 'rgba(255,255,255,.85)'; rr(g, SW / 2 - 54, SH - 18, 108, 5, 3); g.fill();
  }
  if (scan <= 0) return;
  // Corner brackets and a simple face, drawn (not an icon), green once it matches.
  const col = ok ? C.green : '#ffffff', cx = SW / 2, cy = 470, R = 90 + 6 * Math.sin(scan * 12);
  g.save(); g.globalAlpha = clamp(scan * 3); g.strokeStyle = col; g.lineWidth = 9; g.lineCap = 'round';
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { g.beginPath(); g.moveTo(cx + sx * R, cy + sy * (R - 34)); g.lineTo(cx + sx * R, cy + sy * R); g.lineTo(cx + sx * (R - 34), cy + sy * R); g.stroke(); });
  if (ok) { g.beginPath(); g.moveTo(cx - 36, cy + 2); g.lineTo(cx - 8, cy + 30); g.lineTo(cx + 40, cy - 26); g.stroke(); }
  else {
    g.beginPath(); g.arc(cx - 26, cy - 18, 3, 0, TAU); g.arc(cx + 26, cy - 18, 3, 0, TAU); g.stroke();
    g.beginPath(); g.arc(cx, cy + 6, 30, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    const ly = cy - R + ((scan * 3) % 1) * R * 2; g.globalAlpha *= 0.6; g.beginPath(); g.moveTo(cx - R + 10, ly); g.lineTo(cx + R - 10, ly); g.stroke();
  }
  g.restore();
}
