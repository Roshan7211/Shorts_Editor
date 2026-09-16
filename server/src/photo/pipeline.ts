import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { ffmpeg } from '../ffmpeg/run.js';
import { atStrength, getLook, type Look } from './looks.js';
import type {
  CropFormat, PhotoCorrection, PhotoRecipe, PhotoStats, PhotoSuggestion,
} from '../types.js';

/**
 * One ffmpeg invocation turns a phone photo into a post.
 *
 * The whole grade is a single filter graph rather than a chain of renders,
 * which is not only faster but the only correct option: every intermediate
 * write would be an 8-bit quantisation, and eight of those in a row is exactly
 * how a grade acquires banding.
 *
 * Stage order is load-bearing, and it is the order a retoucher would use:
 *
 *   1. crop and resize first, so everything downstream runs at output size and
 *      the two frequency-domain stages below are tuned to pixels you keep
 *   2. denoise, before anything amplifies the noise
 *   3. corrections — white balance, levels, exposure — which are objective
 *   4. the look, which is taste, applied to an image that is already correct
 *   5. masked local work: background blur, skin, bloom
 *   6. sharpen, at final resolution, because sharpening then resizing throws
 *      away the halo you paid for and keeps none of the acutance
 *   7. vignette and grain last, over everything, so they read as one layer of
 *      film rather than as an effect on the subject
 */

/** Instagram's frames. Width is fixed at 1080: their pipeline resamples anything else. */
const FRAMES: Record<Exclude<CropFormat, 'original'>, { w: number; h: number; label: string }> = {
  portrait: { w: 1080, h: 1350, label: '4:5 feed' },
  square: { w: 1080, h: 1080, label: '1:1 grid' },
  story: { w: 1080, h: 1920, label: '9:16 story' },
  landscape: { w: 1080, h: 566, label: '1.91:1 wide' },
};

/** Longest edge for `original`, which keeps whatever aspect came in. */
const ORIGINAL_EDGE = 1440;

export const cropLabel = (format: CropFormat) =>
  format === 'original' ? 'as shot' : FRAMES[format].label;

/**
 * Copy the red channel into green and blue.
 *
 * `maskedmerge` negotiates one pixel format across all three of its inputs, so
 * handing it a `gray` mask converts the picture to greyscale along with it —
 * a silent and total desaturation. Masks therefore stay in rgb24 with the
 * value replicated across the channels. Doing that with a channel copy rather
 * than by evaluating the mask expression three times is twice as fast, and
 * unlike `format=gray` it does not put the value through a luma matrix.
 */
const SPREAD_RED = 'colorchannelmixer=rr=1:rg=0:rb=0:gr=1:gg=0:gb=0:br=1:bg=0:bb=0';

/**
 * Everything about a crop rectangle has to be even for 4:2:0 chroma, and
 * everything about it also has to stay inside the source. Rounding to the
 * *nearest* even number satisfies the first and quietly breaks the second in
 * two different ways — an offset of 0 becomes 2, and an odd width rounds up
 * past the edge of the frame. ffmpeg clamps an out-of-bounds crop silently, so
 * both produce a subtly wrong picture and no error anywhere.
 *
 * Hence: rectangles round down, output sizes round to nearest. An output size
 * has nothing to fit inside, so it is the only one that can round either way.
 */
const evenFloor = (n: number) => Math.max(0, Math.floor(n / 2) * 2);
const evenSize = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** ffmpeg reads a bare 1 as an int and some filters then reject it; force a decimal. */
const f = (n: number, places = 4) => n.toFixed(places);

export interface Geometry {
  /** Crop in source pixels. */
  crop: { w: number; h: number; x: number; y: number };
  /** Output size after the crop is scaled. */
  out: { w: number; h: number };
}

/**
 * Where to crop, and to what.
 *
 * The subject centroid frames the crop, with one correction: a person's centre
 * of mass sits at the chest, so a crop centred on it cuts the top of the head
 * off. The frame is lifted by a twelfth of its height to put the face nearer
 * the upper third, which is where it belongs anyway.
 */
export function planGeometry(
  stats: PhotoStats, format: CropFormat, framing: 'auto' | 'center',
): Geometry {
  const { width, height } = stats;

  if (format === 'original') {
    const scale = Math.min(1, ORIGINAL_EDGE / Math.max(width, height));
    return {
      // An odd-dimensioned source loses its last row or column here rather
      // than travelling as the one crop in the system with odd numbers in it.
      crop: { w: evenFloor(width), h: evenFloor(height), x: 0, y: 0 },
      out: { w: evenSize(width * scale), h: evenSize(height * scale) },
    };
  }

  const frame = FRAMES[format];
  const aspect = frame.w / frame.h;

  let cw = width;
  let ch = Math.round(width / aspect);
  if (ch > height) {
    ch = height;
    cw = Math.round(height * aspect);
  }
  cw = evenFloor(Math.min(cw, width));
  ch = evenFloor(Math.min(ch, height));

  const focal = framing === 'auto' ? stats.focal : null;
  const fx = (focal?.x ?? 0.5) * width;
  const fy = (focal?.y ?? 0.5) * height - (focal ? ch / 12 : 0);

  // The last legal start position is itself rounded down to even, so clamping
  // to it cannot reintroduce an odd offset on a source with odd dimensions.
  const maxX = evenFloor(width - cw);
  const maxY = evenFloor(height - ch);

  return {
    crop: {
      w: cw,
      h: ch,
      x: Math.min(evenFloor(clamp(fx - cw / 2, 0, maxX)), maxX),
      y: Math.min(evenFloor(clamp(fy - ch / 2, 0, maxY)), maxY),
    },
    out: { w: frame.w, h: frame.h },
  };
}

/** .cube files dropped into assets/luts, offered as an extra grade on top of the look. */
export function listLuts(): string[] {
  const dir = path.join(PATHS.assets, 'luts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith('.cube')).sort();
}

function lutFilter(name: string): string | null {
  // Names come back out of `listLuts`, but this is reached from a request body,
  // so anything with a path separator in it is refused rather than resolved.
  if (name.includes('/') || name.includes('\\') || !listLuts().includes(name)) return null;
  const file = path.join(PATHS.assets, 'luts', name);
  // ffmpeg splits filter options on ':' and unescapes '\', so both must go.
  const escaped = file.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
  return `lut3d=file='${escaped}'`;
}

/** The measured white balance, levels and exposure. */
function correctionFilters(correction: PhotoCorrection): string[] {
  const { gain, blackPoint, whitePoint, gamma } = correction;
  const out: string[] = [];

  if (Math.abs(gain.r - 1) + Math.abs(gain.g - 1) + Math.abs(gain.b - 1) > 0.01) {
    out.push(`colorchannelmixer=rr=${f(gain.r)}:gg=${f(gain.g)}:bb=${f(gain.b)}`);
  }
  if (blackPoint > 0.004 || whitePoint < 0.996) {
    const lo = f(blackPoint), hi = f(whitePoint);
    out.push(
      `colorlevels=rimin=${lo}:gimin=${lo}:bimin=${lo}:rimax=${hi}:gimax=${hi}:bimax=${hi}`,
    );
  }
  if (Math.abs(gamma - 1) > 0.01) out.push(`eq=gamma=${f(gamma)}`);
  return out;
}

/** The look: temperature, tone curve, split tone, contrast and saturation. */
function lookFilters(recipe: PhotoRecipe): string[] {
  const look = atStrength(getLook(recipe.lookId), recipe.strength);
  const out: string[] = [];

  if (Math.abs(look.temperature - 6500) > 30) {
    // pl=1 keeps the shift chromatic. Without it, warming an image also
    // darkens it, and the exposure you just measured is undone by the grade.
    out.push(`colortemperature=temperature=${Math.round(look.temperature)}:mix=1:pl=1`);
  }

  const { lift, shadow, mid, highlight, roll } = look.curve;
  const identity = lift === 0 && shadow === 0.25 && mid === 0.5 && highlight === 0.75 && roll === 1;
  if (!identity) {
    out.push(
      `curves=all='0/${f(lift)} 0.25/${f(shadow)} 0.5/${f(mid)} ` +
        `0.75/${f(highlight)} 1/${f(roll)}'`,
    );
  }

  const s = look.split;
  if (Math.abs(s.rs) + Math.abs(s.gs) + Math.abs(s.bs) + Math.abs(s.rh) + Math.abs(s.gh) + Math.abs(s.bh) > 0.005) {
    out.push(
      `colorbalance=rs=${f(s.rs)}:gs=${f(s.gs)}:bs=${f(s.bs)}:` +
        `rh=${f(s.rh)}:gh=${f(s.gh)}:bh=${f(s.bh)}`,
    );
  }

  if (Math.abs(look.contrast - 1) > 0.005 || Math.abs(look.saturation - 1) > 0.005) {
    out.push(`eq=contrast=${f(look.contrast)}:saturation=${f(look.saturation)}`);
  }

  if (look.monochrome) {
    // A red-filter conversion rather than Rec.709 luma: it is what black and
    // white portrait film does, and the reason skin renders luminous and skies
    // render dark instead of both landing in the same flat middle grey.
    const [r, g, b] = [0.5, 0.36, 0.14];
    out.push(
      `colorchannelmixer=rr=${r}:rg=${g}:rb=${b}:gr=${r}:gg=${g}:gb=${b}:br=${r}:bg=${g}:bb=${b}`,
    );
  }

  const lut = recipe.lut ? lutFilter(recipe.lut) : null;
  if (lut) out.push(lut);

  return out;
}

/**
 * What every dial actually resolves to, 0-100.
 *
 * One function, called by the renderer and returned to the client, so the
 * number shown next to a dial on `auto` is the number the render used. The
 * client used to derive these from the look itself, which was the same
 * knowledge written twice and only correct while the two agreed.
 *
 * Sharpen is the one that combines both sources: how much to sharpen is a
 * property of the look, but a soft photo cannot take the look's full amount —
 * unsharp on a blurred edge produces a halo, not detail — so the measured
 * scale multiplies it.
 */
export function resolveDials(look: Look, recipe: PhotoRecipe, suggested: PhotoSuggestion) {
  const pick = (value: number, fallback: number) =>
    Math.round(clamp(value < 0 ? fallback : value, 0, 100));
  return {
    sharpen: pick(recipe.sharpen, look.sharpen * suggested.sharpenScale),
    denoise: pick(recipe.denoise, suggested.denoise),
    skinSmooth: pick(recipe.skinSmooth, look.skinSmooth),
    subjectPop: pick(recipe.subjectPop, look.subjectPop),
    grain: pick(recipe.grain, look.grain),
    vignette: pick(recipe.vignette, look.vignette),
  };
}

export interface RenderRequest {
  sourcePath: string;
  maskPath: string | null;
  destPath: string;
  orientation: string | null;
  stats: PhotoStats;
  correction: PhotoCorrection;
  recipe: PhotoRecipe;
  /** The analyser's measured fallbacks for the dials left on auto. */
  suggested: PhotoSuggestion;
  /** Render at reduced size for the interactive preview. */
  previewWidth?: number;
}

/**
 * Build the graph and run it. Returns the size actually written.
 *
 * `filter_complex` throughout, even for the passes that are a plain chain:
 * three of the stages need a second copy of the frame or a mask as a separate
 * input, and one graph that sometimes has branches is easier to read than two
 * code paths that agree on the first six filters.
 */
export async function renderPhoto(req: RenderRequest): Promise<{ width: number; height: number }> {
  const { stats, correction, recipe } = req;
  const look = getLook(recipe.lookId);
  const dials = resolveDials(look, recipe, req.suggested);
  const geometry = planGeometry(stats, recipe.crop, recipe.framing);

  let { w: outW, h: outH } = geometry.out;
  if (req.previewWidth && outW > req.previewWidth) {
    const scale = req.previewWidth / outW;
    outW = evenSize(outW * scale);
    outH = evenSize(outH * scale);
  }

  const inputs = ['-i', req.sourcePath];
  const usesMask =
    req.maskPath !== null &&
    fs.existsSync(req.maskPath) &&
    stats.subject !== null &&
    // Below this the model found nothing; above it, "background" is a sliver
    // and blurring it just softens the edge of the frame.
    stats.subject > 0.035 &&
    stats.subject < 0.82;
  if (usesMask) inputs.push('-i', req.maskPath!);

  const parts: string[] = [];
  const chain: string[] = [];

  /* 1-2. geometry, then denoise at output size */
  if (req.orientation) chain.push(req.orientation);
  chain.push(
    `crop=${geometry.crop.w}:${geometry.crop.h}:${geometry.crop.x}:${geometry.crop.y}`,
    `scale=${outW}:${outH}:flags=lanczos`,
    'format=rgb24',
  );

  const denoise = dials.denoise / 100;
  if (denoise > 0.02) {
    chain.push(`hqdn3d=${f(denoise * 6, 2)}:${f(denoise * 8, 2)}:0:0`);
    // Chroma blotching is the part of phone noise people actually see, and it
    // survives a luma denoiser untouched.
    if (denoise > 0.4) chain.push(`chromanr=thres=${Math.round(20 + denoise * 40)}`);
  }

  /* 3-4. corrections, then the look */
  if (recipe.autoCorrect) chain.push(...correctionFilters(correction));
  chain.push(...lookFilters(recipe));

  parts.push(`[0:v]${chain.join(',')}[graded]`);
  let head = 'graded';

  /* 5a. subject pop — fake depth of field behind the subject */
  const pop = dials.subjectPop / 100;
  if (usesMask && pop > 0.03) {
    const sigma = f((outH / 60) * pop, 2);
    const g = geometry.crop;
    // The matte is a reduction of the whole oriented frame, so it takes the
    // same crop expressed as fractions before it can line up with the grade.
    parts.push(
      `[1:v]format=rgb24,crop=iw*${f(g.w / stats.width)}:ih*${f(g.h / stats.height)}:` +
        `iw*${f(g.x / stats.width)}:ih*${f(g.y / stats.height)},scale=${outW}:${outH}[submask]`,
      `[${head}]split=2[popsharp][popsrc]`,
      `[popsrc]gblur=sigma=${sigma}[popblur]`,
      // base, overlay, mask: the matte selects the sharp copy over the blurred one.
      `[popblur][popsharp][submask]maskedmerge[popped]`,
    );
    head = 'popped';
  }

  /* 5b. skin — edge-preserving smoothing, masked to skin tones only */
  const skin = dials.skinSmooth / 100;
  if (skin > 0.03 && stats.skin > 0.02) {
    // Amplitude is baked into the mask rather than the blur, so the dial
    // blends the softened copy in proportionally. Full-strength smoothing at
    // partial opacity keeps pores; weak smoothing at full opacity smears them.
    const amount = Math.round(255 * Math.min(skin, 0.85));
    const rule =
      `gt(r(X,Y),60)*gt(r(X,Y),g(X,Y)+8)*gt(g(X,Y),b(X,Y)-8)*` +
      `gt(r(X,Y)-min(g(X,Y),b(X,Y)),12)*lt(r(X,Y),252)`;
    parts.push(
      `[${head}]split=3[skinbase][skinsoft][skinsrc]`,
      `[skinsoft]smartblur=luma_radius=${f(1.2 + skin * 2.4, 2)}:luma_strength=0.9:` +
        `luma_threshold=${Math.round(12 + skin * 18)}[softened]`,
      // Feathered so the boundary between treated and untreated skin is not a
      // visible edge across a cheek.
      `[skinsrc]geq=r='${amount}*${rule}':g=0:b=0,${SPREAD_RED},` +
        `gblur=sigma=${f(Math.max(2, outW / 220), 2)}[skinmask]`,
      `[skinbase][softened][skinmask]maskedmerge[smoothed]`,
    );
    head = 'smoothed';
  }

  /* 5c. bloom lifted off the highlights only */
  const glowLook = atStrength(look, recipe.strength);
  if (glowLook.glow > 0.02) {
    parts.push(
      `[${head}]split=2[glowbase][glowsrc]`,
      `[glowsrc]curves=all='0/0 0.55/0 0.8/0.42 1/1',gblur=sigma=${f(outW / 45, 2)}[bloom]`,
      `[glowbase][bloom]blend=all_mode=screen:all_opacity=${f(glowLook.glow * 0.5)}[glowed]`,
    );
    head = 'glowed';
  }

  /* 6-7. sharpen, vignette, grain */
  const tail: string[] = [];
  const sharpen = dials.sharpen / 100;
  if (sharpen > 0.02) {
    // Luma only. Sharpening chroma produces coloured fringes on every edge and
    // buys no apparent detail, because acutance is a luminance phenomenon.
    tail.push(`unsharp=5:5:${f(sharpen * 1.05, 3)}:5:5:0`);
  }

  const vignette = dials.vignette / 100;
  if (vignette > 0.03) tail.push(`vignette=angle=${f((vignette * Math.PI) / 4.2, 4)}`);

  const grain = dials.grain / 100;
  if (grain > 0.02) tail.push(`noise=alls=${Math.round(grain * 18)}:allf=t+u`);

  // Instagram re-encodes to 4:2:0, so the chroma is going to be halved whatever
  // happens; converting here means it happens once, from the full-resolution
  // grade, rather than twice.
  tail.push('format=yuvj420p');
  parts.push(`[${head}]${tail.join(',')}[out]`);

  // The graph is long and every stage is conditional, so being able to see the
  // one that actually ran is the difference between a minute and an hour.
  if (process.env.PHOTO_DEBUG) console.log(parts.join(';\n'));

  await ffmpeg([
    ...inputs,
    '-filter_complex', parts.join(';'),
    '-map', '[out]',
    '-frames:v', '1',
    // Personal photos carry GPS. Nothing downstream needs any of it.
    '-map_metadata', '-1',
    '-q:v', req.previewWidth ? '4' : '2',
    req.destPath,
  ]);

  return { width: outW, height: outH };
}
