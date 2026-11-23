/*
 * The follow button every video ends on, in the post-credit beat: the channel's own cartoon button (the Earth's blue,
 * a thick ink outline and a hard shadow underneath, like a toy), not a copy of any app's, and it names no app, so the
 * same video suits TikTok, Reels and Shorts. It pops up, a cartoon finger comes in and taps it, it squashes down, its
 * plus turns to a tick and it sparkles; then the finger leaves and it breathes until the end.
 *
 *   const follow = followButton(over);          added to the overlay layer, hidden
 *   follow.update(t, start);                    in render(): pops up at `start`
 *   follow.sounds(start)                        the soundtrack's events for it: a pop, the tap, the sparkle
 *
 * It needs about LENGTH seconds after `start`. It sits low in the frame, inside the phones' safe box (x 117-963,
 * y 240-1540), clear of the apps' right-hand buttons: give the scene's own text and subject the space above `top`.
 */

export const TAP = 0.95;
export const LENGTH = 2.3;

const clamp = (x) => Math.min(1, Math.max(0, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const back = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

export function followButton(over, { top = 1290, label = 'Follow for more', font = "'Montserrat', 'Arial Rounded MT Bold', sans-serif" } = {}) {
  // Its finger and sparkles are emoji: they come from the open-licence font, whatever text face is asked for.
  if (!font.includes('Noto Color Emoji')) font = `${font}, 'Noto Color Emoji'`;
  const div = (style, parent, html = '') => {
    const d = document.createElement('div');
    Object.assign(d.style, style);
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  };
  const wrap = div({ position: 'absolute', left: '540px', top: `${top}px`, width: '0', height: '0', opacity: '0' }, over);
  // Centred on (540, top + 56): the button, then the sparkles and the finger around it.
  const button = div({
    position: 'absolute', left: '0', top: '0', transform: 'translate(-50%, 0)', display: 'flex', alignItems: 'center', gap: '22px',
    padding: '16px 46px 20px 20px', borderRadius: '999px', background: 'linear-gradient(#4aa0ff, #2f7dee)', border: '7px solid #16131f',
    color: '#fff', font: `800 58px ${font}`, whiteSpace: 'nowrap', letterSpacing: '-.01em',
  }, wrap);
  const icon = div({
    width: '76px', height: '76px', borderRadius: '50%', background: '#fff', border: '6px solid #16131f', color: '#16131f',
    display: 'flex', alignItems: 'center', justifyContent: 'center', font: `900 60px ${font}`, lineHeight: '1', boxSizing: 'border-box',
  }, button, '+');
  div({ textShadow: '0 4px 0 #16131f' }, button, label);
  const sparkles = Array.from({ length: 10 }, (_, k) => div({
    position: 'absolute', left: '0', top: '0', font: `900 ${k % 2 ? 40 : 56}px ${font}`, color: k % 3 ? '#ffd21f' : '#fff',
    textShadow: '0 0 0 #16131f, 0 3px 0 #16131f', opacity: '0',
  }, wrap, '✦'));
  const finger = div({ position: 'absolute', left: '0', top: '0', fontSize: '128px', lineHeight: '1', opacity: '0', filter: 'drop-shadow(0 10px 10px rgba(0,0,0,.35))' }, wrap, '👆');

  function update(t, start) {
    const local = t - start;
    if (local < 0) { wrap.style.opacity = '0'; return; }
    wrap.style.opacity = String(clamp(local / 0.12));
    // The press: down over a tenth of a second at the tap, back up over the next quarter.
    const press = local < TAP ? 0 : local < TAP + 0.1 ? (local - TAP) / 0.1 : 1 - prog(local, TAP + 0.1, TAP + 0.35);
    const breathe = local > TAP + 0.6 ? 1 + 0.025 * Math.sin((local - TAP - 0.6) * 5) : 1;
    const scale = back(prog(local, 0, 0.35)) * (1 - 0.05 * press) * breathe;
    button.style.transform = `translate(-50%, ${press * 10}px) scale(${scale})`;
    button.style.boxShadow = `0 ${16 - press * 12}px 0 #16131f, 0 ${26 - press * 14}px 30px rgba(0,0,0,.35)`;
    const done = local >= TAP + 0.05;
    icon.textContent = done ? '✓' : '+';
    icon.style.background = done ? '#47c46a' : '#fff';
    icon.style.color = done ? '#fff' : '#16131f';

    // The finger: in from low left onto the plus, so the words stay clear, a tap, and away again the way it came.
    const tipX = -button.offsetWidth / 2 + 58, tipY = 58;
    const come = smooth(prog(local, 0.4, TAP - 0.05)), go = smooth(prog(local, TAP + 0.55, TAP + 0.95));
    const away = Math.max(1 - come, go);
    const fx = tipX - away * 150 - 50, fy = tipY + away * 280 + press * 12 - 8;
    finger.style.opacity = String(clamp(come * 4) * (1 - go));
    finger.style.transform = `translate(${fx}px, ${fy}px) rotate(${8 - away * 12}deg)`;

    // The sparkles: a ring flung outwards from the button's own outline at the tap, never over its words.
    const burst = prog(local, TAP, TAP + 0.55);
    const half = button.offsetWidth / 2;
    sparkles.forEach((s, k) => {
      const a = (k / sparkles.length) * Math.PI * 2 + 0.3;
      // Upwards they travel half as far, so none crosses the line of text above the button.
      const out = smooth(burst) * (k % 2 ? 90 : 130) * (Math.sin(a) < 0 ? 0.5 : 1);
      s.style.opacity = String(burst > 0 && burst < 1 ? 1 - burst * burst : 0);
      s.style.transform = `translate(${Math.cos(a) * (half + 10 + out) - 20}px, ${56 + Math.sin(a) * (80 + out) - 30}px) rotate(${burst * 180}deg) scale(${1 - burst * 0.5})`;
    });
  }

  const sounds = (start) => [
    { t: start + 0.05, kind: 'pop', gain: 0.3 },
    { t: start + TAP, kind: 'click', gain: 0.32, pitch: 1.0 },
    { t: start + TAP + 0.04, kind: 'chime', gain: 0.18, pitch: 1567.98 },
    { t: start + TAP + 0.12, kind: 'chime', gain: 0.14, pitch: 2093.0 },
  ];

  return { update, sounds };
}
