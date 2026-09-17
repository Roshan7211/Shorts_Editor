import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { METADATA_FREE, ffmpeg } from '../ffmpeg/run.js';
import { lookFilters } from './looks.js';
import type {
  EditCaption, EditCaptionStyle, EditEffect, EditOverlay, EditProject,
} from '../types.js';

/**
 * Compiles an edit project into one ffmpeg graph.
 *
 * The document is the truth and this is a pure function of it: same document,
 * same output, every time. Nothing here decides anything on the user's behalf —
 * if an effect is in the list it fires, and if it is not it does not.
 *
 * Order is load-bearing and matches what an editor would do by hand: cut, then
 * retime, then frame, then grade, then effects, then text. Grading before the
 * retime would grade frames that get thrown away; text before the frame would
 * be cropped along with the picture.
 */

const FONTS: Record<EditCaptionStyle['font'], string> = {
  poppins: 'Poppins-Bold.ttf',
  montserrat: 'Montserrat-ExtraBold.ttf',
  anton: 'Anton-Regular.ttf',
  bebas: 'BebasNeue-Regular.ttf',
  playfair: 'PlayfairDisplay-Bold.ttf',
  devanagari: 'NotoSansDevanagari-Static-Bold.ttf',
};

/**
 * Faces with a real italic cut.
 *
 * The others are left upright rather than slanted synthetically: ffmpeg has no
 * synthetic oblique, so asking for italic on Anton or Bebas silently produced
 * upright text with no explanation. Naming the cuts makes that answerable.
 */
export const ITALIC_CUTS: Partial<Record<EditCaptionStyle['font'], string>> = {
  poppins: 'Poppins-BoldItalic.ttf',
  montserrat: 'Montserrat-ExtraBoldItalic.ttf',
  playfair: 'PlayfairDisplay-BoldItalic.ttf',
};

/** ffmpeg reads these as filter structure unless they are escaped. */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'");

const hasDevanagari = (s: string) => /[\u0900-\u097F]/.test(s);

/** A caption's own field where it set one, the project default otherwise. */
type Resolved = Required<Omit<EditCaption, 'group'>> & { group?: string };

function resolve(c: EditCaption, d: EditProject['captionStyle']): Resolved {
  return {
    ...c,
    size: c.size ?? d.size,
    colour: c.colour ?? d.colour,
    outline: c.outline ?? d.outline,
    outlineColour: c.outlineColour ?? d.outlineColour,
    font: c.font ?? d.font,
    animate: c.animate ?? d.animate,
    italic: c.italic ?? d.italic,
    glow: c.glow ?? d.glow,
    align: c.align ?? d.align,
    y: c.y ?? d.y,
  } as Resolved;
}

function fontFile(caption: { text: string; font: EditCaptionStyle['font']; italic?: boolean }): string {
  // A caption in Devanagari set in a face without Indic glyphs renders as
  // boxes, so the script wins over the chosen font and over italic, which only
  // Poppins has a cut for here.
  if (hasDevanagari(caption.text)) return path.join(PATHS.fonts, FONTS.devanagari);
  const italic = caption.italic ? ITALIC_CUTS[caption.font] : undefined;
  return path.join(PATHS.fonts, italic ?? FONTS[caption.font]);
}

/**
 * Expands build-up captions into what each card actually shows.
 *
 * Cards sharing a `group` form one sentence, and each shows every word from the
 * group's first card up to its own — so the line assembles itself on screen
 * instead of flicking card to card. Ungrouped captions pass through unchanged.
 */
function expandGroups(captions: EditCaption[]): EditCaption[] {
  const out: EditCaption[] = [];
  const byGroup = new Map<string, EditCaption[]>();
  for (const c of captions) {
    if (!c.group) { out.push(c); continue; }
    const list = byGroup.get(c.group) ?? [];
    list.push(c);
    byGroup.set(c.group, list);
  }
  for (const list of byGroup.values()) {
    const ordered = [...list].sort((a, b) => a.start - b.start);
    ordered.forEach((c, i) => {
      out.push({
        ...c,
        text: ordered.slice(0, i + 1).map((x) => x.text).join(' '),
        // Each step runs until the next one replaces it, and the last one
        // holds for its own duration.
        end: i + 1 < ordered.length ? ordered[i + 1]!.start : c.end,
      });
    });
  }
  return out;
}

/**
 * Speed changes, as a list of trim/concat segments.
 *
 * setpts retimes the picture; atempo retimes the sound. atempo only accepts
 * 0.5-2.0 per instance, so anything outside that is chained — a quarter-speed
 * ramp is two 0.5 stages, not one impossible 0.25.
 */
function atempoChain(rate: number): string {
  const stages: number[] = [];
  let remaining = rate;
  while (remaining < 0.5) {
    stages.push(0.5);
    remaining /= 0.5;
  }
  while (remaining > 2) {
    stages.push(2);
    remaining /= 2;
  }
  stages.push(Number(remaining.toFixed(4)));
  return stages.map((s) => `atempo=${s}`).join(',');
}

interface Segment {
  from: number;
  to: number;
  rate: number;
}

/** Splits the trimmed range at every speed boundary. */
function segments(project: EditProject): Segment[] {
  const span = project.trimEnd - project.trimStart;
  const ranges = [...project.speeds]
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

/** Where a source-time moment lands after retiming, so effects stay put. */
function mapTime(t: number, segs: Segment[]): number {
  let acc = 0;
  for (const s of segs) {
    const len = s.to - s.from;
    if (t < s.from) return acc;
    if (t <= s.to) return acc + (t - s.from) / s.rate;
    acc += len / s.rate;
  }
  return acc;
}

const outDuration = (segs: Segment[]) =>
  segs.reduce((a, s) => a + (s.to - s.from) / s.rate, 0);

/**
 * Effect expressions.
 *
 * Every decay is written with max(0, t-at) rather than a bare (t-at). Before
 * the moment, the bare form evaluates exp(+k), which overflows to infinity on
 * a long timeline; multiplied by the zero gate that becomes NaN and blanks the
 * frame. It is a bug worth never reintroducing.
 */
function effectExpressions(effects: EditEffect[], segs: Segment[]) {
  const at = (e: EditEffect) => mapTime(Math.max(0, e.at), segs).toFixed(3);
  const sum = (kinds: EditEffectKindList, fmt: (a: string, i: number) => string) =>
    effects
      .filter((e) => kinds.includes(e.kind))
      .map((e) => fmt(at(e), Math.max(0.05, Math.min(1, e.intensity))))
      .join('+') || '0';

  const punch = sum(['punch'], (a, i) => `${(0.30 * i).toFixed(3)}*exp(-9*max(0,t-${a}))*gt(t,${a})`);
  const shakeX = sum(['shake'], (a, i) => `${(34 * i).toFixed(1)}*sin(52*max(0,t-${a}))*exp(-8*max(0,t-${a}))*gt(t,${a})`);
  const shakeY = sum(['shake'], (a, i) => `${(23 * i).toFixed(1)}*cos(61*max(0,t-${a}))*exp(-8*max(0,t-${a}))*gt(t,${a})`);
  const flash = sum(['flash'], (a, i) => `${(0.75 * i).toFixed(3)}*exp(-20*max(0,t-${a}))*gt(t,${a})`);

  // Rumble holds for its duration rather than decaying, so it can sit under a
  // whole outro. Gated by between() instead of gt() for exactly that reason.
  const rumble = effects.filter((e) => e.kind === 'rumble');
  const rumbleX = rumble.map((e) => {
    const a = mapTime(e.at, segs).toFixed(3);
    const b = (mapTime(e.at, segs) + Math.max(0.2, e.duration || 2)).toFixed(3);
    const amp = (26 * Math.max(0.05, Math.min(1, e.intensity))).toFixed(1);
    return `${amp}*sin(46*(t-${a}))*between(t,${a},${b})`;
  }).join('+') || '0';
  const rumbleY = rumble.map((e) => {
    const a = mapTime(e.at, segs).toFixed(3);
    const b = (mapTime(e.at, segs) + Math.max(0.2, e.duration || 2)).toFixed(3);
    const amp = (18 * Math.max(0.05, Math.min(1, e.intensity))).toFixed(1);
    return `${amp}*cos(53*(t-${a}))*between(t,${a},${b})`;
  }).join('+') || '0';

  // Whip: a few frames of hard scale plus a blown-out exposure. The smear
  // itself is a directional blur further down the chain, switched on over the
  // same window — gblur takes no time expression, so it is timeline-gated.
  const whips = effects.filter((e) => e.kind === 'whip');
  const whipZoom = whips.map((e) => {
    const a = mapTime(e.at, segs).toFixed(3);
    const len = Math.max(0.08, e.duration || 0.16);
    const b = (Number(a) + len).toFixed(3);
    const amt = (0.9 * Math.max(0.05, Math.min(1, e.intensity))).toFixed(3);
    // Rises then falls across the window, so it reads as a swing not a jump.
    return `between(t,${a},${b})*${amt}*sin(3.1416*(t-${a})/${len.toFixed(3)})`;
  }).join('+') || '0';
  const whipFlash = whips.map((e) => {
    const a = mapTime(e.at, segs).toFixed(3);
    const len = Math.max(0.08, e.duration || 0.16);
    const b = (Number(a) + len).toFixed(3);
    const amt = (0.55 * Math.max(0.05, Math.min(1, e.intensity))).toFixed(3);
    return `between(t,${a},${b})*${amt}*sin(3.1416*(t-${a})/${len.toFixed(3)})`;
  }).join('+') || '0';

  /* ---- the finisher ----------------------------------------------------
   * One entry, three behaviours: a whip over its first 0.18s, a held shake for
   * the rest, and the colour drained across the whole window. Written here
   * rather than as three effects the user has to line up by hand, because
   * lining them up by hand is the part that goes wrong.
   */
  const fins = effects.filter((e) => e.kind === 'finisher');
  const finWindow = (e: EditEffect) => {
    const a = mapTime(e.at, segs);
    return { a, b: a + Math.max(0.4, e.duration || 3), i: Math.max(0.05, Math.min(1, e.intensity)) };
  };
  const WHIP_LEN = 0.18;
  const finZoom = fins.map((e) => {
    const { a, i } = finWindow(e);
    const b = a + WHIP_LEN;
    return `between(t,${a.toFixed(3)},${b.toFixed(3)})*${(0.85 * i).toFixed(3)}` +
           `*sin(3.1416*(t-${a.toFixed(3)})/${WHIP_LEN})`;
  }).join('+') || '0';
  const finFlash = fins.map((e) => {
    const { a, i } = finWindow(e);
    const b = a + WHIP_LEN;
    return `between(t,${a.toFixed(3)},${b.toFixed(3)})*${(0.5 * i).toFixed(3)}` +
           `*sin(3.1416*(t-${a.toFixed(3)})/${WHIP_LEN})`;
  }).join('+') || '0';
  const finX = fins.map((e) => {
    const { a, b, i } = finWindow(e);
    const s0 = (a + WHIP_LEN).toFixed(3);
    return `${(24 * i).toFixed(1)}*sin(47*(t-${s0}))*between(t,${s0},${b.toFixed(3)})`;
  }).join('+') || '0';
  const finY = fins.map((e) => {
    const { a, b, i } = finWindow(e);
    const s0 = (a + WHIP_LEN).toFixed(3);
    return `${(17 * i).toFixed(1)}*cos(54*(t-${s0}))*between(t,${s0},${b.toFixed(3)})`;
  }).join('+') || '0';
  // How much colour to remove, 0-1, across the whole window.
  const finGrey = fins.map((e) => {
    const { a, b, i } = finWindow(e);
    return `between(t,${a.toFixed(3)},${b.toFixed(3)})*${(0.88 * i).toFixed(3)}`;
  }).join('+') || '0';

  /**
   * Zoom headroom for the shakes.
   *
   * zoompan's x is the crop origin inside the source and is clamped to
   * [0, iw - iw/zoom]. At zoom 1 that range is a single point, so every shake
   * expression — however correct — resolves to zero and nothing moves. Each
   * shaking effect therefore contributes just enough zoom over its own window
   * to make room for its amplitude.
   */
  const roomFor = (amplitudePx: number) => 1 + (2.4 * amplitudePx) / 1080;
  const room = [
    ...effects.filter((e) => e.kind === 'shake').map((e) => {
      const a = mapTime(e.at, segs).toFixed(3);
      const i = Math.max(0.05, Math.min(1, e.intensity));
      return `${(roomFor(34 * i) - 1).toFixed(4)}*exp(-8*max(0,t-${a}))*gt(t,${a})`;
    }),
    ...effects.filter((e) => e.kind === 'rumble').map((e) => {
      const a = mapTime(e.at, segs);
      const b = a + Math.max(0.2, e.duration || 2);
      const i = Math.max(0.05, Math.min(1, e.intensity));
      return `${(roomFor(26 * i) - 1).toFixed(4)}*between(t,${a.toFixed(3)},${b.toFixed(3)})`;
    }),
    ...effects.filter((e) => e.kind === 'finisher').map((e) => {
      const a = mapTime(e.at, segs) + 0.18;
      const b = mapTime(e.at, segs) + Math.max(0.4, e.duration || 3);
      const i = Math.max(0.05, Math.min(1, e.intensity));
      return `${(roomFor(24 * i) - 1).toFixed(4)}*between(t,${a.toFixed(3)},${b.toFixed(3)})`;
    }),
  ].join('+') || '0';

  // Sustained push-ins, which ramp rather than decay.
  const zooms = effects
    .filter((e) => e.kind === 'zoom')
    .map((e) => {
      const a = Number(at(e));
      const b = a + Math.max(0.2, e.duration || 1.5);
      const amt = (0.35 * Math.max(0.05, Math.min(1, e.intensity))).toFixed(3);
      return `between(t,${a},${b})*${amt}*(t-${a})/${(b - a).toFixed(3)}+gt(t,${b})*${amt}`;
    })
    .join('+') || '0';

  return {
    punch, shakeX, shakeY, flash, zoom: zooms, rumbleX, rumbleY, whipZoom, whipFlash, whips,
    finZoom, finFlash, finX, finY, finGrey, fins, room,
  };
}

type EditEffectKindList = EditEffect['kind'][];

/** zoompan counts output frames in `on`; it has no `t`. */
const toFrames = (expr: string, fps: number) =>
  expr.replace(/\bt\b/g, `on/${fps}`);

export function buildGraph(
  project: EditProject,
  preview = false,
): { graph: string; duration: number; inputs: string[] } {
  const { output } = project;
  const W = output.width;
  const H = output.height;
  const fps = output.fps;
  const segs = segments(project);
  const duration = outDuration(segs);

  /* ---- cut and retime ------------------------------------------------- */
  const vParts: string[] = [];
  const aParts: string[] = [];
  segs.forEach((s, i) => {
    const from = (project.trimStart + s.from).toFixed(3);
    const to = (project.trimStart + s.to).toFixed(3);
    vParts.push(
      `[0:v]trim=${from}:${to},setpts=(PTS-STARTPTS)/${s.rate}[v${i}];`,
    );
    aParts.push(
      `[0:a]atrim=${from}:${to},asetpts=PTS-STARTPTS,${atempoChain(s.rate)}[a${i}];`,
    );
  });
  const joins = segs.map((_, i) => `[v${i}][a${i}]`).join('');
  let graph = vParts.join('') + aParts.join('') +
    `${joins}concat=n=${segs.length}:v=1:a=1[cv][ca];`;

  /* ---- frame ----------------------------------------------------------- */
  const fx = effectExpressions(project.effects, segs);
  const baseZoom = Math.max(1, project.zoom);
  const zExpr = `${baseZoom}+${fx.zoom}+${fx.punch}+${fx.whipZoom}+${fx.finZoom}+${fx.room}`;

  if (project.fit === 'blur') {
    // Whole frame kept, blurred copy behind. Nothing is cropped away.
    graph +=
      `[cv]split=2[bg][fg];` +
      `[bg]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},` +
      `gblur=sigma=28,eq=brightness=-0.06[bgb];` +
      `[fg]scale=${W}:-2:flags=lanczos[fgs];` +
      `[bgb][fgs]overlay=(W-w)/2:(H-h)/2[framed];`;
  } else if (project.fit === 'pad') {
    graph +=
      `[cv]scale=${W}:${H}:force_original_aspect_ratio=decrease,` +
      `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black[framed];`;
  } else {
    // Crop to fill, centred wherever the user put the crop point.
    graph +=
      `[cv]scale=${W}:${H}:force_original_aspect_ratio=increase,` +
      `crop=${W}:${H}:(iw-ow)*${project.cropX.toFixed(3)}:(ih-oh)*${project.cropY.toFixed(3)}[framed];`;
  }

  /* ---- retiming the picture, then grade and hits ----------------------- */
  // Conform to the output rate *before* zoompan.
  //
  // zoompan with d=1 emits one output frame per input frame and then labels the
  // result at the rate you asked for. Feed it 25fps and ask for 30 and you get
  // 300 frames tagged as 30fps: the picture ends a fifth early and drifts out
  // of sync with audio that is still the right length. Converting first means
  // the frame count already matches the rate.
  graph += `[framed]fps=${fps}[conformed];`;
  graph +=
    `[conformed]zoompan=z='min(2.2,${toFrames(zExpr, fps)})'` +
    `:x='iw/2-(iw/zoom/2)+${toFrames(fx.shakeX, fps)}+${toFrames(fx.rumbleX, fps)}` +
    `+${toFrames(fx.finX, fps)}'` +
    `:y='ih/2-(ih/zoom/2)+${toFrames(fx.shakeY, fps)}+${toFrames(fx.rumbleY, fps)}` +
    `+${toFrames(fx.finY, fps)}'` +
    `:d=1:s=${W}x${H}:fps=${fps}[zoomed];`;

  // The whip's smear. gblur's sigma cannot vary with time, so each whip gets
  // its own instance switched on over its window; a large horizontal sigma
  // against a small vertical one is what makes it read as motion rather than
  // as softness.
  const smears = project.effects
    .filter((e) => e.kind === 'whip' || e.kind === 'finisher')
    .map((e) => {
      const a = mapTime(e.at, segs);
      // A finisher smears only over its opening whip, not its whole hold.
      const b = a + (e.kind === 'finisher' ? 0.18 : Math.max(0.08, e.duration || 0.16));
      const sx = Math.round(30 + 70 * Math.max(0.05, Math.min(1, e.intensity)));
      return `gblur=sigma=${sx}:sigmaV=3:enable='between(t,${a.toFixed(3)},${b.toFixed(3)})'`;
    });

  const glitches = project.effects
    .filter((e) => e.kind === 'glitch')
    .map((e) => {
      const a = mapTime(e.at, segs);
      const amt = Math.round(14 * Math.max(0.05, Math.min(1, e.intensity)));
      return `rgbashift=rh=-${amt}:bh=${amt}:rv=3:bv=-3:enable='between(t,${a.toFixed(3)},${(a + 0.10).toFixed(3)})'`;
    });

  // Grade order: the user's own sliders, then the named look, then a LUT if
  // one is chosen — a LUT is a finished grade and belongs last, over the top
  // of whatever produced the image it expects.
  const look = lookFilters(project.look?.id ?? 'none', project.look?.strength ?? 1);
  const lutFile = project.lut ? path.join(PATHS.assets, 'luts', project.lut) : null;
  const lut = lutFile && fs.existsSync(lutFile) ? `lut3d='${esc(lutFile)}'` : '';

  graph +=
    // eq evaluates its parameters per frame, so the grey drain rides on
    // saturation the same way the flash rides on brightness.
    // eval=frame is load-bearing: eq evaluates its expressions once at init by
    // default, so a time-varying brightness or saturation silently freezes at
    // its t=0 value. Both the flash and the grey drain were dead without it.
    `[zoomed]eq=eval=frame:contrast=${project.grade.contrast}` +
    `:saturation='${project.grade.saturation}*(1-${fx.finGrey})'` +
    `:brightness='${project.grade.brightness}+${fx.flash}+${fx.whipFlash}+${fx.finFlash}'` +
    (look ? `,${look}` : '') +
    (lut ? `,${lut}` : '') +
    (smears.length ? `,${smears.join(',')}` : '') +
    (glitches.length ? `,${glitches.join(',')}` : '') +
    `[graded];`;

  // Focus blur: a blurred copy of the whole frame, with the sharp original
  // laid back over it through an oval alpha mask. Done with geq on the mask
  // rather than a real matte, so it costs the same on every frame.
  const fb = project.focusBlur;
  if (fb?.enabled && fb.amount > 0.02) {
    const sigma = (6 + 34 * Math.max(0, Math.min(1, fb.amount))).toFixed(1);
    const cx = (fb.x * W).toFixed(0);
    const cy = (fb.y * H).toFixed(0);
    const rx = Math.max(40, fb.radius * W).toFixed(0);
    const ry = Math.max(40, fb.radius * H * 0.62).toFixed(0);
    // Feathered edge: alpha ramps over the outer fifth of the radius, so the
    // transition reads as depth rather than as a cut-out.
    graph +=
      `[graded]split=2[sharp][soft];` +
      `[soft]gblur=sigma=${sigma}[blurred];` +
      `[sharp]format=yuva420p,geq=` +
      `r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':` +
      `a='255*clip(1.25-1.25*hypot((X-${cx})/${rx},(Y-${cy})/${ry}),0,1)'[masked];` +
      `[blurred][masked]overlay=0:0[graded2];`;
  }

  /* ---- captions -------------------------------------------------------- */
  const cardsDir = path.join(PATHS.output, project.id, 'cards');
  fs.mkdirSync(cardsDir, { recursive: true });
  const style = project.captionStyle;
  const drawn = expandGroups(project.captions)
    .map((c) => resolve(c, style))
    .filter((c) => c.text.trim() && c.end > c.start)
    .flatMap((c, i) => {
      const file = path.join(cardsDir, `c${i}.txt`);
      fs.writeFileSync(file, c.text, 'utf8');
      const y = c.animate
        ? `${(c.y * H).toFixed(0)}-th/2+34*exp(-16*max(0,t-${c.start.toFixed(3)}))`
        : `${(c.y * H).toFixed(0)}-th/2`;
      // 'left' pins the left edge where x says; 'centre' centres on it.
      const x = c.align === 'left'
        ? `${(c.x * W).toFixed(0)}`
        : `(w-tw)*${c.x.toFixed(3)}`;
      const common =
        // expansion=none: drawtext treats % as a strftime specifier and {} as
        // its own expansion syntax even when the text arrives from a file, so
        // a caption reading "50%" fails the whole render with "Stray %".
        `:textfile='${esc(file)}':fontsize=${c.size}:expansion=none` +
        `:x=${x}:y='${y}'` +
        `:enable='between(t,${c.start.toFixed(3)},${c.end.toFixed(3)})'`;

      const layers: string[] = [];
      // Glow is a wide, low-opacity border in the text's own colour, drawn
      // under the solid glyph. drawtext has no blur, so a soft halo has to be
      // faked by a border wide enough to read as one.
      if (c.glow && c.glow > 0) {
        layers.push(
          `drawtext=fontfile='${esc(fontFile(c))}':fontcolor=${c.colour}@0.22` +
          `:borderw=${Math.round(c.glow)}:bordercolor=${c.colour}@0.16${common}`,
        );
      }
      layers.push(
        `drawtext=fontfile='${esc(fontFile(c))}':fontcolor=${c.colour}` +
        (c.outline > 0 ? `:borderw=${c.outline}:bordercolor=${c.outlineColour}` : '') +
        `:shadowx=0:shadowy=4:shadowcolor=0x000000A0${common}`,
      );
      return layers;
    });
  // Captions sit above the picture but below the stickers, so a sticker can be
  // placed over a word deliberately rather than being hidden by one.
  const captionIn = (project.focusBlur?.enabled && project.focusBlur.amount > 0.02)
    ? 'graded2' : 'graded';
  const textIn = 'captioned';
  graph += `[${captionIn}]${drawn.length ? drawn.join(',') : 'null'}[${textIn}];`;

  /* ---- overlays --------------------------------------------------------- */
  // Stickers and memes were preview-only until now: they drew on the canvas and
  // never reached the output, which is the worst kind of bug in an editor —
  // the proof and the product disagreeing.
  const inputs: string[] = [];
  const overlayAudio: { index: number; at: number }[] = [];
  let stage = textIn;
  // Overlay assets are namespaced by prefix: meme:, sticker:, or bare for emoji.
  const assetPath = (asset: string) => {
    if (asset.startsWith('meme:')) return path.join(PATHS.assets, 'memes', asset.slice(5));
    if (asset.startsWith('sticker:')) return path.join(PATHS.assets, 'stickers', asset.slice(8));
    return path.join(PATHS.assets, 'emoji', asset);
  };
  const usable = project.overlays.filter((o) => fs.existsSync(assetPath(o.asset)));

  usable.forEach((o, n) => {
    const file = assetPath(o.asset);
    const idx = 1 + inputs.filter((a) => a === '-i').length;
    if (o.kind === 'image') {
      inputs.push('-loop', '1', '-framerate', String(fps), '-t', duration.toFixed(3), '-i', file);
    } else {
      inputs.push('-i', file);
      if (o.sound && !o.muted && !project.muteOverlays) {
        overlayAudio.push({ index: idx, at: o.at });
      }
    }
    const w = Math.round(W * Math.max(0.05, o.scale));
    const bounce = o.animate
      ? `-${Math.round(H * 0.09)}*exp(-7*max(0,t-${o.at.toFixed(3)}))*cos(15*max(0,t-${o.at.toFixed(3)}))`
      : '';
    const next = `ov${n}`;
    graph +=
      `[${idx}:v]scale=${w}:-1,format=rgba,` +
      // Videos start at zero and are shifted to their cue, so the overlay plays
      // from its own first frame rather than from wherever the timeline is.
      (o.kind === 'video' ? `setpts=PTS-STARTPTS+${o.at.toFixed(3)}/TB,` : '') +
      `null[o${n}];` +
      `[${stage}][o${n}]overlay=x=${(o.x * W).toFixed(0)}-w/2` +
      `:y='${(o.y * H).toFixed(0)}-h/2${bounce}'` +
      `:enable='between(t,${o.at.toFixed(3)},${(o.at + Math.max(0.2, o.duration)).toFixed(3)})'` +
      `:eof_action=pass[${next}];`;
    stage = next;
  });

  /* ---- audio ----------------------------------------------------------- */
  const aLabels: string[] = [];
  const aPre: string[] = [];
  aPre.push(`[ca]volume=${project.music.sourceVolume.toFixed(2)}[src]`);
  aLabels.push('[src]');

  if (project.music.file) {
    const track = path.join(PATHS.music, project.music.file);
    if (fs.existsSync(track)) {
      const mi = 1 + inputs.filter((a) => a === '-i').length;
      inputs.push('-stream_loop', '-1', '-ss', String(Math.max(0, project.music.offset)), '-i', track);
      aPre.push(
        `[${mi}:a]atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS,` +
          `volume=${project.music.volume.toFixed(2)},` +
          `afade=t=in:st=0:d=0.5,afade=t=out:st=${Math.max(0, duration - 1).toFixed(3)}:d=1[mus]`,
      );
      aLabels.push('[mus]');
    }
  }

  // Effect sounds. The preview has always played these; the render never did,
  // so a cut that sounded right in the editor came back silent.
  const SFX: Record<EditEffect['kind'], string> = {
    punch: 'impact.wav', flash: 'impact.wav', shake: 'boom.wav',
    glitch: 'scratch.wav', zoom: 'whoosh.wav',
    whip: 'whoosh.wav', rumble: 'boom.wav', finisher: 'boom.wav',
  };
  if (!project.muteEffects) {
    for (const e of project.effects) {
      const file = path.join(PATHS.assets, 'sfx', SFX[e.kind]);
      if (!fs.existsSync(file)) continue;
      const idx = 1 + inputs.filter((a) => a === '-i').length;
      inputs.push('-i', file);
      const ms = Math.max(0, Math.round(mapTime(e.at, segs) * 1000));
      const vol = (0.5 + 0.5 * Math.max(0.05, Math.min(1, e.intensity))).toFixed(2);
      aPre.push(`[${idx}:a]adelay=${ms}|${ms},volume=${vol}[sfx${idx}]`);
      aLabels.push(`[sfx${idx}]`);
    }
  }
  for (const { index, at } of overlayAudio) {
    const ms = Math.max(0, Math.round(at * 1000));
    aPre.push(`[${index}:a]adelay=${ms}|${ms},volume=0.85[oa${index}]`);
    aLabels.push(`[oa${index}]`);
  }

  graph +=
    aPre.join(';') + ';' + aLabels.join('') +
    `amix=inputs=${aLabels.length}:duration=first:normalize=0,` +
    `loudnorm=I=-14:TP=-1.5:LRA=11[a]`;

  const tail = preview ? `scale=540:-2` : 'null';
  graph += `;[${stage}]${tail}[v]`;

  return { graph, duration, inputs };
}

/** Renders the project. `preview` halves the size and speeds the encoder up. */
export async function renderProject(project: EditProject, preview = false): Promise<string> {
  const { graph, inputs } = buildGraph(project, preview);
  const name = preview ? 'preview.mp4' : 'final.mp4';
  const out = path.join(PATHS.output, project.id, name);
  const source = path.join(PATHS.output, project.id, project.source);

  await ffmpeg([
    '-i', source,
    ...inputs,
    '-filter_complex', graph,
    '-map', '[v]', '-map', '[a]',
    ...(preview
      ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28']
      : ['-c:v', 'libx264', '-preset', 'medium', '-crf', '19']),
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', preview ? '128k' : '192k', '-ar', '48000',
    '-movflags', '+faststart',
    ...METADATA_FREE,
    out,
  ]);
  return name;
}
