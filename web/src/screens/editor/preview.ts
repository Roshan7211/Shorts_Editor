import type { EditProject } from '../../api';

/**
 * The live preview compositor.
 *
 * Draws what the renderer will produce, on a canvas, at playback speed. This
 * exists because a server render takes tens of seconds and you cannot judge
 * timing — a punch landing a beat late, a caption a word early — by looking at
 * a still. It is an approximation of the ffmpeg graph, not a second
 * implementation of it: close enough to judge by, and always confirmed by the
 * real render before anything ships.
 *
 * Known divergences, all deliberate:
 *   - CSS `brightness` is multiplicative where ffmpeg's `eq` brightness is an
 *     offset, so the grade is mapped rather than copied.
 *   - RGB split is two offset draws rather than a true channel shift.
 *   - Speed ranges drive `playbackRate`, which the browser applies to audio
 *     with its own resampler, not `atempo`.
 */

export interface Segment { from: number; to: number; rate: number }

/** The same split the renderer does, so preview time maps like output time. */
export function segments(p: EditProject): Segment[] {
  const span = p.trimEnd - p.trimStart;
  const ranges = [...p.speeds]
    .filter((s) => s.end > s.start && s.rate > 0)
    .sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let cursor = 0;
  for (const r of ranges) {
    const from = Math.max(0, Math.min(span, r.start));
    const to = Math.max(0, Math.min(span, r.end));
    if (to <= from) continue;
    if (from > cursor) out.push({ from: cursor, to: from, rate: 1 });
    out.push({ from, to, rate: r.rate });
    cursor = to;
  }
  if (cursor < span) out.push({ from: cursor, to: span, rate: 1 });
  return out.length ? out : [{ from: 0, to: span, rate: 1 }];
}

export const outputDuration = (segs: Segment[]) =>
  segs.reduce((a, s) => a + (s.to - s.from) / s.rate, 0);

/** Source time (from trim start) -> preview timeline. */
export function toTimeline(t: number, segs: Segment[]): number {
  let acc = 0;
  for (const s of segs) {
    if (t < s.from) return acc;
    if (t <= s.to) return acc + (t - s.from) / s.rate;
    acc += (s.to - s.from) / s.rate;
  }
  return acc;
}

/** Preview timeline -> source time, for driving the video element. */
export function toSource(t: number, segs: Segment[]): number {
  let acc = 0;
  for (const s of segs) {
    const len = (s.to - s.from) / s.rate;
    if (t <= acc + len) return s.from + (t - acc) * s.rate;
    acc += len;
  }
  return segs.length ? segs[segs.length - 1]!.to : 0;
}

export const rateAt = (t: number, segs: Segment[]) => {
  let acc = 0;
  for (const s of segs) {
    const len = (s.to - s.from) / s.rate;
    if (t <= acc + len) return s.rate;
    acc += len;
  }
  return 1;
};

/** Decaying impulse, matching the renderer's exp() falloff. */
const decay = (t: number, at: number, k: number) =>
  t < at ? 0 : Math.exp(-k * (t - at));

const CSS_FONT: Record<string, string> = {
  poppins: 'EditPoppins',
  montserrat: 'EditMontserrat',
  anton: 'EditAnton',
  bebas: 'EditBebas',
  playfair: 'EditPlayfair',
  devanagari: 'EditDevanagari',
};

/** Mirrors the renderer's ITALIC_CUTS: only these have a slanted cut. */
const CSS_ITALIC: Record<string, string> = {
  poppins: 'EditPoppinsItalic',
  montserrat: 'EditMontserratItalic',
  playfair: 'EditPlayfairItalic',
};

/** ffmpeg colour names/hex to something canvas understands. */
export function cssColour(v: string): string {
  const s = v.trim();
  if (s.startsWith('0x')) return `#${s.slice(2).padStart(6, '0').slice(0, 6)}`;
  return s;
}

export interface DrawContext {
  ctx: CanvasRenderingContext2D;
  video: HTMLVideoElement;
  project: EditProject;
  /** Preview-timeline seconds. */
  t: number;
  images: Map<string, HTMLImageElement>;
  overlayVideos: Map<string, HTMLVideoElement>;
}

export function drawFrame({ ctx, video, project, t, images, overlayVideos }: DrawContext) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const vw = video.videoWidth || project.sourceWidth;
  const vh = video.videoHeight || project.sourceHeight;
  if (!vw || !vh) { ctx.restore(); return; }

  /* ---- effect scalars ------------------------------------------------- */
  let zoom = Math.max(1, project.zoom);
  let dx = 0;
  let dy = 0;
  let flash = 0;
  let split = 0;
  /** Directional smear during a whip, in pixels. */
  let smear = 0;
  /** How much colour to remove, 0-1. */
  let grey = 0;
  for (const e of project.effects) {
    const i = Math.max(0.05, Math.min(1, e.intensity));
    if (e.kind === 'punch') zoom += 0.30 * i * decay(t, e.at, 9);
    if (e.kind === 'shake') {
      const d = decay(t, e.at, 8);
      dx += 34 * i * Math.sin(52 * Math.max(0, t - e.at)) * d;
      dy += 23 * i * Math.cos(61 * Math.max(0, t - e.at)) * d;
    }
    if (e.kind === 'flash') flash += 0.75 * i * decay(t, e.at, 20);
    if (e.kind === 'glitch' && t >= e.at && t <= e.at + 0.1) split = 14 * i;
    if (e.kind === 'zoom') {
      const len = Math.max(0.2, e.duration || 1.5);
      const amt = 0.35 * i;
      if (t >= e.at) zoom += t >= e.at + len ? amt : (amt * (t - e.at)) / len;
    }
    // Whip: a scale swing with the exposure blown out, over a few frames.
    if (e.kind === 'whip') {
      const len = Math.max(0.08, e.duration || 0.16);
      if (t >= e.at && t <= e.at + len) {
        const k = Math.sin((Math.PI * (t - e.at)) / len);
        zoom += 0.9 * i * k;
        flash += 0.55 * i * k;
        smear = Math.max(smear, 14 * i * k);
      }
    }
    // Rumble holds rather than decaying.
    if (e.kind === 'rumble') {
      const len = Math.max(0.2, e.duration || 2);
      if (t >= e.at && t <= e.at + len) {
        dx += 26 * i * Math.sin(46 * (t - e.at));
        dy += 18 * i * Math.cos(53 * (t - e.at));
      }
    }
    // Finisher: whip, then held shake, with the colour drained throughout.
    if (e.kind === 'finisher') {
      const len = Math.max(0.4, e.duration || 3);
      const WHIP = 0.18;
      if (t >= e.at && t <= e.at + len) {
        grey = Math.max(grey, 0.88 * i);
        if (t <= e.at + WHIP) {
          const k = Math.sin((Math.PI * (t - e.at)) / WHIP);
          zoom += 0.85 * i * k;
          flash += 0.5 * i * k;
          smear = Math.max(smear, 16 * i * k);
        } else {
          dx += 24 * i * Math.sin(47 * (t - e.at - WHIP));
          dy += 17 * i * Math.cos(54 * (t - e.at - WHIP));
        }
      }
    }
  }

  // The look, approximated in CSS. The renderer uses colortemperature, curves
  // and colorbalance, which have no CSS equivalent — sepia plus a hue rotation
  // is close enough in direction and magnitude to judge by, and the render is
  // what settles it.
  const LOOK_CSS: Record<string, string> = {
    none: '',
    editorial: 'contrast(1.08) saturate(1.05)',
    'warm-film': 'contrast(1.02) saturate(1.02) sepia(0.14)',
    moody: 'contrast(1.14) saturate(0.96) hue-rotate(-6deg)',
    golden: 'contrast(1.04) saturate(1.12) sepia(0.2)',
    punch: 'contrast(1.18) saturate(1.35)',
    mono: 'grayscale(1) contrast(1.16)',
  };
  const lookK = Math.max(0, Math.min(1, project.look?.strength ?? 1));
  const lookCss = lookK > 0.05 ? (LOOK_CSS[project.look?.id ?? 'none'] ?? '') : '';

  const g = project.grade;
  // eq brightness is an offset; CSS brightness is a multiplier. 1 + 3b tracks
  // the renderer closely enough over the range the slider allows.
  ctx.filter =
    `contrast(${g.contrast}) saturate(${(g.saturation * (1 - grey)).toFixed(3)}) ` +
    `brightness(${1 + g.brightness * 3})` +
    // A horizontal-only blur is not expressible in CSS, so the smear shows as
    // an even blur here and as a true directional one in the render.
    (smear > 0.5 ? ` blur(${(smear * 0.5).toFixed(1)}px)` : '') +
    (lookCss ? ` ${lookCss}` : '');

  /* ---- the picture ----------------------------------------------------- */
  const drawPicture = (offX = 0, alpha = 1, tint?: string) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    if (tint) ctx.globalCompositeOperation = 'lighter';
    ctx.translate(W / 2 + dx * (W / project.output.width) + offX, H / 2 + dy * (H / project.output.height));
    ctx.scale(zoom, zoom);

    if (project.fit === 'pad') {
      const s = Math.min(W / vw, H / vh);
      ctx.drawImage(video, -(vw * s) / 2, -(vh * s) / 2, vw * s, vh * s);
    } else if (project.fit === 'blur') {
      // The blurred bed, then the whole frame fitted over it.
      const cover = Math.max(W / vw, H / vh);
      ctx.save();
      ctx.filter = 'blur(24px) brightness(0.85)';
      ctx.drawImage(video, -(vw * cover) / 2, -(vh * cover) / 2, vw * cover, vh * cover);
      ctx.restore();
      const s = Math.min(W / vw, H / vh);
      ctx.drawImage(video, -(vw * s) / 2, -(vh * s) / 2, vw * s, vh * s);
    } else {
      const cover = Math.max(W / vw, H / vh);
      const dw = vw * cover;
      const dh = vh * cover;
      // cropX/cropY choose which part survives, as the renderer's crop does.
      const ox = (dw - W) * (project.cropX - 0.5);
      const oy = (dh - H) * (project.cropY - 0.5);
      ctx.drawImage(video, -dw / 2 - ox, -dh / 2 - oy, dw, dh);
    }
    ctx.restore();
  };

  const fb = project.focusBlur;
  const focusOn = fb?.enabled && fb.amount > 0.02;

  if (focusOn) {
    // Blurred bed, then the sharp frame masked back in through a feathered
    // oval — the same two-layer idea the renderer uses.
    ctx.save();
    ctx.filter = ctx.filter + ` blur(${(2 + 10 * fb.amount).toFixed(1)}px)`;
    drawPicture();
    ctx.restore();

    const mask = document.createElement('canvas');
    mask.width = W;
    mask.height = H;
    const mctx = mask.getContext('2d');
    if (mctx) {
      const saveCtx = ctx.canvas;
      // Draw the sharp frame into the scratch canvas, then punch it to an oval.
      const tmp = mctx;
      tmp.save();
      tmp.filter = `contrast(${g.contrast}) saturate(${g.saturation}) brightness(${1 + g.brightness * 3})` + (lookCss ? ` ${lookCss}` : '');
      tmp.translate(W / 2 + dx * (W / project.output.width), H / 2 + dy * (H / project.output.height));
      tmp.scale(zoom, zoom);
      const cover = Math.max(W / vw, H / vh);
      const dw = vw * cover;
      const dh = vh * cover;
      const ox = (dw - W) * (project.cropX - 0.5);
      const oy = (dh - H) * (project.cropY - 0.5);
      tmp.drawImage(video, -dw / 2 - ox, -dh / 2 - oy, dw, dh);
      tmp.restore();

      tmp.globalCompositeOperation = 'destination-in';
      const rx = Math.max(30, fb.radius * W);
      const ry = Math.max(30, fb.radius * H * 0.62);
      const grad = tmp.createRadialGradient(fb.x * W, fb.y * H, 0, fb.x * W, fb.y * H, Math.max(rx, ry));
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.78, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      tmp.fillStyle = grad;
      tmp.save();
      tmp.translate(fb.x * W, fb.y * H);
      tmp.scale(1, ry / rx);
      tmp.beginPath();
      tmp.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
      tmp.fill();
      tmp.restore();

      ctx.filter = 'none';
      ctx.drawImage(mask, 0, 0);
      void saveCtx;
    }
  } else if (split > 0) {
    // Approximated chromatic split: the same frame drawn either side, added.
    drawPicture(0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.45;
    drawPicture(-split, 1, 'r');
    drawPicture(split, 1, 'b');
    ctx.restore();
  } else {
    drawPicture();
  }
  ctx.filter = 'none';

  /* ---- overlays -------------------------------------------------------- */
  for (const o of project.overlays) {
    if (t < o.at || t > o.at + Math.max(0.2, o.duration)) continue;
    const src = o.kind === 'video' ? overlayVideos.get(o.id) : images.get(o.asset);
    if (!src) continue;
    const w = W * Math.max(0.05, o.scale);
    const natW = (src as HTMLVideoElement).videoWidth || (src as HTMLImageElement).naturalWidth || 1;
    const natH = (src as HTMLVideoElement).videoHeight || (src as HTMLImageElement).naturalHeight || 1;
    const h = (w * natH) / natW;
    const bounce = o.animate ? -H * 0.09 * Math.exp(-7 * (t - o.at)) * Math.cos(15 * (t - o.at)) : 0;
    try {
      ctx.drawImage(src as CanvasImageSource, o.x * W - w / 2, o.y * H - h / 2 + bounce, w, h);
    } catch {
      /* a video overlay that has not buffered a frame yet */
    }
  }

  /* ---- captions -------------------------------------------------------- */
  const scale = W / project.output.width;
  const st = project.captionStyle;
  for (const raw of project.captions) {
    if (t < raw.start || t > raw.end) continue;
    // Unset fields fall through to the project style, exactly as the renderer
    // resolves them — otherwise the proof and the output would disagree.
    const c = {
      ...raw,
      size: raw.size ?? st.size,
      colour: raw.colour ?? st.colour,
      outline: raw.outline ?? st.outline,
      outlineColour: raw.outlineColour ?? st.outlineColour,
      font: raw.font ?? st.font,
      animate: raw.animate ?? st.animate,
      italic: raw.italic ?? st.italic,
      glow: raw.glow ?? st.glow,
      align: raw.align ?? st.align,
      y: raw.y ?? st.y,
    };
    const size = c.size * scale;
    // The real italic face, matching the renderer. Asking canvas for
    // `italic` on an upright face gets a synthesised slant that looks
    // different from the cut ffmpeg burns in.
    const family = (c.italic && CSS_ITALIC[c.font]) || CSS_FONT[c.font] || 'EditPoppins';
    ctx.font = `${size}px "${family}", sans-serif`;
    ctx.textAlign = c.align === 'left' ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    const rise = c.animate ? 34 * scale * Math.exp(-16 * Math.max(0, t - c.start)) : 0;
    const x = c.x * W;
    const y = c.y * H + rise;
    if (c.glow > 0) {
      ctx.save();
      ctx.shadowColor = cssColour(c.colour);
      ctx.shadowBlur = c.glow * 2 * scale;
      ctx.fillStyle = cssColour(c.colour);
      ctx.fillText(c.text, x, y);
      ctx.restore();
    }
    if (c.outline > 0) {
      ctx.lineWidth = c.outline * 2 * scale;
      ctx.strokeStyle = cssColour(c.outlineColour);
      ctx.lineJoin = 'round';
      ctx.strokeText(c.text, x, y);
    }
    ctx.fillStyle = cssColour(c.colour);
    ctx.fillText(c.text, x, y);
  }

  /* ---- flash on top ---------------------------------------------------- */
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, flash)})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}
