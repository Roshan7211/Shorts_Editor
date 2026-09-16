/**
 * The grades. Each look is data, not code — the filter graph is built from
 * these numbers in `pipeline.ts`, so a new look is a new entry here and
 * nothing else.
 *
 * Every field has an identity value (the value that changes nothing), which is
 * what the strength dial interpolates toward. That is the whole reason the
 * looks are expressed as numbers rather than as filter strings: a filter string
 * can be applied or not, but it cannot be applied at 40%.
 */

export interface Look {
  id: string;
  name: string;
  blurb: string;
  /**
   * Tone curve control points. Identity is 0 / 0.25 / 0.5 / 0.75 / 1.
   *
   * `lift` above zero is what separates a film grade from a phone screenshot:
   * true black in the shadows is a digital artefact, and lifting it two or
   * three percent is most of what people mean by "cinematic".
   */
  curve: { lift: number; shadow: number; mid: number; highlight: number; roll: number };
  /** Split toning. Shadow and highlight RGB shifts for `colorbalance`, -0.3..0.3. */
  split: { rs: number; gs: number; bs: number; rh: number; gh: number; bh: number };
  /** Kelvin. 6500 is neutral; lower is warmer. Applied with lightness preserved. */
  temperature: number;
  saturation: number;
  contrast: number;
  /** Bloom lifted off the highlights, 0-1. Small amounts read as a soft lens. */
  glow: number;
  /** Defaults for the dials, 0-100, used until you move them. */
  grain: number;
  vignette: number;
  sharpen: number;
  skinSmooth: number;
  subjectPop: number;
  monochrome: boolean;
}

/** Everything a look can do, set to the values that do nothing. */
export const NEUTRAL: Omit<Look, 'id' | 'name' | 'blurb' | 'monochrome'> = {
  curve: { lift: 0, shadow: 0.25, mid: 0.5, highlight: 0.75, roll: 1 },
  split: { rs: 0, gs: 0, bs: 0, rh: 0, gh: 0, bh: 0 },
  temperature: 6500,
  saturation: 1,
  contrast: 1,
  glow: 0,
  grain: 0,
  vignette: 0,
  sharpen: 0,
  skinSmooth: 0,
  subjectPop: 0,
};

export const LOOKS: Look[] = [
  {
    id: 'editorial',
    name: 'Editorial',
    blurb: 'Clean magazine neutrality. Slight S-curve, honest colour, nothing to notice.',
    curve: { lift: 0.012, shadow: 0.235, mid: 0.5, highlight: 0.778, roll: 0.996 },
    split: { rs: -0.012, gs: 0, bs: 0.02, rh: 0.022, gh: 0.006, bh: -0.018 },
    temperature: 6450,
    saturation: 1.05,
    contrast: 1.07,
    glow: 0.04,
    grain: 14,
    vignette: 22,
    sharpen: 55,
    skinSmooth: 30,
    subjectPop: 12,
    monochrome: false,
  },
  {
    id: 'warm-film',
    name: 'Warm Film',
    blurb: 'Portra-ish. Lifted blacks, cool shadows, warm highlights, real grain.',
    curve: { lift: 0.036, shadow: 0.247, mid: 0.512, highlight: 0.79, roll: 0.984 },
    split: { rs: -0.02, gs: 0.008, bs: 0.045, rh: 0.055, gh: 0.014, bh: -0.05 },
    temperature: 6050,
    saturation: 1.02,
    contrast: 1.02,
    glow: 0.16,
    grain: 38,
    vignette: 30,
    sharpen: 40,
    skinSmooth: 45,
    subjectPop: 18,
    monochrome: false,
  },
  {
    id: 'moody',
    name: 'Moody',
    blurb: 'Teal shadows, warm skin, heavy falloff. The one that reads as "shot on cinema".',
    curve: { lift: 0.045, shadow: 0.212, mid: 0.472, highlight: 0.762, roll: 0.972 },
    split: { rs: -0.06, gs: 0.005, bs: 0.072, rh: 0.05, gh: 0, bh: -0.04 },
    temperature: 6350,
    saturation: 0.9,
    contrast: 1.13,
    glow: 0.1,
    grain: 42,
    vignette: 52,
    sharpen: 50,
    skinSmooth: 38,
    subjectPop: 34,
    monochrome: false,
  },
  {
    id: 'golden',
    name: 'Golden Hour',
    blurb: 'Amber highlights and a soft bloom. Flatters skin, wrecks white walls.',
    curve: { lift: 0.028, shadow: 0.262, mid: 0.532, highlight: 0.812, roll: 0.992 },
    split: { rs: 0.028, gs: 0.004, bs: -0.02, rh: 0.072, gh: 0.03, bh: -0.07 },
    temperature: 5750,
    saturation: 1.1,
    contrast: 1.0,
    glow: 0.3,
    grain: 22,
    vignette: 28,
    sharpen: 42,
    skinSmooth: 44,
    subjectPop: 20,
    monochrome: false,
  },
  {
    id: 'airy',
    name: 'Clean Bright',
    blurb: 'High key and slightly cool. Made for food, interiors and flatlays.',
    curve: { lift: 0.05, shadow: 0.292, mid: 0.552, highlight: 0.832, roll: 1 },
    split: { rs: -0.022, gs: 0, bs: 0.032, rh: 0.012, gh: 0.004, bh: 0.012 },
    temperature: 6750,
    saturation: 1.06,
    contrast: 0.98,
    glow: 0.14,
    grain: 8,
    vignette: 8,
    sharpen: 60,
    skinSmooth: 32,
    subjectPop: 10,
    monochrome: false,
  },
  {
    id: 'mono',
    name: 'Crisp Mono',
    blurb: 'Red-filter black and white: skin goes luminous, skies go dramatic.',
    curve: { lift: 0.022, shadow: 0.202, mid: 0.5, highlight: 0.802, roll: 1 },
    split: { rs: 0, gs: 0, bs: 0, rh: 0, gh: 0, bh: 0 },
    temperature: 6500,
    saturation: 1,
    contrast: 1.16,
    glow: 0.06,
    grain: 52,
    vignette: 36,
    sharpen: 62,
    skinSmooth: 26,
    subjectPop: 24,
    monochrome: true,
  },
];

export function getLook(id: string): Look {
  return LOOKS.find((l) => l.id === id) ?? LOOKS[0]!;
}

/**
 * Interpolate a look toward doing nothing.
 *
 * Applied to the colour grade only. The dials that have their own sliders
 * (grain, vignette, sharpen, skin, pop) are deliberately left alone here, so
 * that pulling strength down softens the *colour* without also removing the
 * grain you explicitly asked for.
 */
export function atStrength(look: Look, strength: number): Look {
  const t = Math.max(0, Math.min(1, strength / 100));
  const mix = (from: number, to: number) => from + (to - from) * t;
  return {
    ...look,
    curve: {
      lift: mix(NEUTRAL.curve.lift, look.curve.lift),
      shadow: mix(NEUTRAL.curve.shadow, look.curve.shadow),
      mid: mix(NEUTRAL.curve.mid, look.curve.mid),
      highlight: mix(NEUTRAL.curve.highlight, look.curve.highlight),
      roll: mix(NEUTRAL.curve.roll, look.curve.roll),
    },
    split: {
      rs: mix(0, look.split.rs), gs: mix(0, look.split.gs), bs: mix(0, look.split.bs),
      rh: mix(0, look.split.rh), gh: mix(0, look.split.gh), bh: mix(0, look.split.bh),
    },
    temperature: mix(6500, look.temperature),
    saturation: mix(1, look.saturation),
    contrast: mix(1, look.contrast),
    glow: mix(0, look.glow),
  };
}
