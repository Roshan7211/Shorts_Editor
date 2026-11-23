/*
 * The hook's headline, popped in a phrase at a time as the narrator says it, so the first seconds move with the
 * voice instead of opening on a block of text that is then read out (viewers swiped those away at 0:02).
 *
 *   const hook = hookHeadline(over, [{ html: 'This pig', at: C(0, 0) }, ...], { font, top });
 *   hook.update(t)    in render(); `fade` [from, to] takes it away again
 *
 * Each phrase is its own line, set big, with the same dark edge as the captions. It sits at `top`, inside the safe
 * box, and the scene keeps its picture moving underneath.
 */

const clamp = (x) => Math.min(1, Math.max(0, x));
const back = (x) => { const c = 2.2; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

export function hookHeadline(over, parts, { top = 262, font = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif", ink = '#16131f', fill = '#ffffff', stroke = 26, fade = [Infinity, Infinity] } = {}) {
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'absolute', left: '117px', right: '117px', top: `${top}px`, textAlign: 'center', fontFamily: font, fontWeight: '900', lineHeight: '1.04', textTransform: 'uppercase' });
  over.appendChild(box);
  const lines = parts.map(({ html, size = 104 }) => {
    const line = document.createElement('div');
    Object.assign(line.style, { position: 'relative', fontSize: `${size}px`, transformOrigin: '50% 60%', opacity: '0' });
    const edge = document.createElement('div'), face = document.createElement('div');
    Object.assign(edge.style, { color: ink, webkitTextStroke: `${stroke}px ${ink}`, textShadow: '0 14px 34px rgba(0,0,0,.45)' });
    Object.assign(face.style, { position: 'absolute', left: '0', right: '0', top: '0', color: fill });
    edge.innerHTML = face.innerHTML = html;
    line.append(edge, face);
    box.appendChild(line);
    return line;
  });
  return {
    update(t) {
      const out = 1 - clamp((t - fade[0]) / Math.max(0.01, fade[1] - fade[0]));
      lines.forEach((line, k) => {
        const p = clamp((t - parts[k].at + 0.04) / 0.16);
        line.style.opacity = String(p > 0 ? out : 0);
        line.style.transform = `scale(${p > 0 ? 0.6 + 0.4 * back(p) : 0.6}) rotate(${(k % 2 ? 1 : -1) * 1.5 * (1 - p)}deg)`;
      });
    },
  };
}
