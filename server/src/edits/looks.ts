/**
 * Filter looks for the video editor.
 *
 * The Photo Studio's looks are richer than these — per-channel tone curves,
 * split toning, measured white balance — but they are built for one still at a
 * time, where a second of work per image is nothing. A 40-second clip is 1,200
 * frames, so these are the same intentions expressed in filters that cost
 * almost nothing per frame: a curve, a colour balance, a temperature shift.
 *
 * Every look is data rather than a filter string so `strength` can interpolate
 * it back toward the untouched picture. A string can be applied or not; it
 * cannot be applied at 40%.
 */

export interface VideoLook {
  id: string;
  name: string;
  blurb: string;
  /** eq. */
  contrast: number;
  saturation: number;
  gamma: number;
  /** colortemperature, in kelvin. 6500 is neutral. */
  temperature: number;
  /** colorbalance, -1..1 per range. */
  shadows: [number, number, number];
  highlights: [number, number, number];
  /** curves preset name, or null. */
  curve: string | null;
  vignette: number;
  monochrome: boolean;
}

export const NEUTRAL: VideoLook = {
  id: 'none',
  name: 'None',
  blurb: 'No look. Only the grade sliders apply.',
  contrast: 1,
  saturation: 1,
  gamma: 1,
  temperature: 6500,
  shadows: [0, 0, 0],
  highlights: [0, 0, 0],
  curve: null,
  vignette: 0,
  monochrome: false,
};

export const LOOKS: VideoLook[] = [
  NEUTRAL,
  {
    id: 'editorial',
    name: 'Editorial',
    blurb: 'Clean and neutral. A slight S-curve and nothing to notice.',
    contrast: 1.08, saturation: 1.05, gamma: 1.0, temperature: 6450,
    shadows: [-0.012, 0, 0.02], highlights: [0.022, 0.006, -0.018],
    curve: 'medium_contrast', vignette: 0.18, monochrome: false,
  },
  {
    id: 'warm-film',
    name: 'Warm Film',
    blurb: 'Portra-ish. Lifted blacks, cool shadows, warm highlights.',
    contrast: 1.02, saturation: 1.02, gamma: 1.03, temperature: 6050,
    shadows: [-0.02, 0.008, 0.045], highlights: [0.055, 0.014, -0.05],
    curve: 'lighter', vignette: 0.26, monochrome: false,
  },
  {
    id: 'moody',
    name: 'Moody',
    blurb: 'Teal shadows, warm skin, heavy falloff. Reads as cinema.',
    contrast: 1.14, saturation: 0.96, gamma: 0.97, temperature: 5700,
    shadows: [-0.06, 0.01, 0.075], highlights: [0.06, 0.01, -0.055],
    curve: 'strong_contrast', vignette: 0.42, monochrome: false,
  },
  {
    id: 'golden',
    name: 'Golden Hour',
    blurb: 'Warm, glowing, slightly hazy. Flattering on skin.',
    contrast: 1.04, saturation: 1.12, gamma: 1.05, temperature: 5300,
    shadows: [0.02, 0.005, -0.01], highlights: [0.08, 0.03, -0.06],
    curve: 'lighter', vignette: 0.3, monochrome: false,
  },
  {
    id: 'punch',
    name: 'Punch',
    blurb: 'Loud and saturated, the way short-form usually grades.',
    contrast: 1.18, saturation: 1.35, gamma: 0.98, temperature: 6600,
    shadows: [0, 0, 0.01], highlights: [0.015, 0, -0.01],
    curve: 'strong_contrast', vignette: 0.2, monochrome: false,
  },
  {
    id: 'mono',
    name: 'Crisp Mono',
    blurb: 'Black and white with a hard shoulder.',
    contrast: 1.16, saturation: 0, gamma: 0.99, temperature: 6500,
    shadows: [0, 0, 0], highlights: [0, 0, 0],
    curve: 'strong_contrast', vignette: 0.34, monochrome: true,
  },
];

export const findLook = (id: string): VideoLook =>
  LOOKS.find((l) => l.id === id) ?? NEUTRAL;

/** Interpolates a look back toward neutral. 0 is off, 1 is the look as written. */
function mix(look: VideoLook, k: number): VideoLook {
  const l = (a: number, b: number) => a + (b - a) * k;
  return {
    ...look,
    contrast: l(1, look.contrast),
    saturation: l(1, look.saturation),
    gamma: l(1, look.gamma),
    temperature: l(6500, look.temperature),
    shadows: look.shadows.map((v) => v * k) as [number, number, number],
    highlights: look.highlights.map((v) => v * k) as [number, number, number],
    vignette: look.vignette * k,
    // A curve cannot be half-applied, so it comes in once the look is mostly on.
    curve: k > 0.5 ? look.curve : null,
  };
}

/**
 * The filter chain for a look, or an empty string for none.
 *
 * Ordered as a colourist would: temperature first because it is a correction,
 * then the curve, then balance and saturation as taste, then the vignette last
 * so it darkens the finished picture rather than being graded itself.
 */
export function lookFilters(id: string, strength: number): string {
  const base = findLook(id);
  if (base.id === 'none' || strength <= 0.01) return '';
  const k = Math.max(0, Math.min(1, strength));
  const l = mix(base, k);
  const parts: string[] = [];

  if (Math.abs(l.temperature - 6500) > 20) {
    parts.push(`colortemperature=temperature=${Math.round(l.temperature)}:mix=1`);
  }
  if (l.curve) parts.push(`curves=preset=${l.curve}`);
  const [rs, gs, bs] = l.shadows;
  const [rh, gh, bh] = l.highlights;
  if ([rs, gs, bs, rh, gh, bh].some((v) => Math.abs(v) > 0.002)) {
    parts.push(
      `colorbalance=rs=${rs.toFixed(3)}:gs=${gs.toFixed(3)}:bs=${bs.toFixed(3)}` +
        `:rh=${rh.toFixed(3)}:gh=${gh.toFixed(3)}:bh=${bh.toFixed(3)}`,
    );
  }
  if (l.monochrome && k > 0.5) parts.push('hue=s=0');
  parts.push(
    `eq=contrast=${l.contrast.toFixed(3)}:saturation=${
      (l.monochrome ? 0 : l.saturation).toFixed(3)
    }:gamma=${l.gamma.toFixed(3)}`,
  );
  if (l.vignette > 0.02) {
    // A wider angle is a weaker vignette, so strength maps inversely.
    parts.push(`vignette=angle=${(Math.PI / (2.6 + (1 - l.vignette) * 3)).toFixed(4)}`);
  }
  return parts.join(',');
}
