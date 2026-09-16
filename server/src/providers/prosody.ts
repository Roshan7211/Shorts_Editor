/**
 * Per-emotion delivery shaping for Piper.
 *
 * Piper has no prosody model — every line comes out at the same pitch and pace,
 * which is exactly why unshaped output sounds like reading rather than talking.
 * It does expose three knobs that change delivery, and pitch can be shifted
 * afterwards in ffmpeg, so the four together approximate an emotional read:
 *
 *   rate    length_scale — above 1 is slower
 *   noise   noise_scale — variability in the acoustic model; higher is livelier
 *   noiseW  noise_w_scale — variability in phoneme duration, i.e. rhythm
 *   pitch   semitones, applied after synthesis
 *
 * This is a workaround, not a prosody engine. It clearly beats a flat read; it
 * does not match a model trained for expressive speech.
 */

export interface Prosody {
  rate: number;
  noise: number;
  noiseW: number;
  pitch: number;
}

const BASE: Prosody = { rate: 1.0, noise: 0.667, noiseW: 0.8, pitch: 0 };

const BY_EMOTION: Record<string, Partial<Prosody>> = {
  // Fast, bright, and unsteady — excitement is rhythmically irregular.
  excited:   { rate: 0.88, noise: 0.85, noiseW: 1.05, pitch: 1.8 },
  happy:     { rate: 0.95, noise: 0.78, noiseW: 0.92, pitch: 1.0 },
  // Clipped and slightly lower — irritation shortens vowels.
  annoyed:   { rate: 0.94, noise: 0.72, noiseW: 0.85, pitch: -0.8 },
  // A sharp lift, and quick.
  surprised: { rate: 0.90, noise: 0.88, noiseW: 1.10, pitch: 2.4 },
  // Slower, wavering, with an upward drift at the end.
  confused:  { rate: 1.08, noise: 0.80, noiseW: 1.00, pitch: 0.6 },
  // Drawled and pitched down; smugness is unhurried.
  smug:      { rate: 1.10, noise: 0.70, noiseW: 0.88, pitch: -1.2 },
  // Slow and flat.
  sad:       { rate: 1.16, noise: 0.62, noiseW: 0.78, pitch: -2.0 },
  neutral:   {},
};

/**
 * Combines the character's own voice rate with the line's emotion.
 * `seed` adds a small per-character offset so two characters using the same
 * emotion don't land on an identical delivery.
 */
export function prosodyFor(emotion: string, characterRate: number, seed = 0): Prosody {
  const shape = BY_EMOTION[emotion] ?? {};
  // Deterministic jitter in [-1, 1], so a re-render sounds the same.
  const jitter = ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) % 1 * 2 - 1;

  return {
    rate: characterRate * (shape.rate ?? BASE.rate) * (1 + jitter * 0.02),
    noise: shape.noise ?? BASE.noise,
    noiseW: shape.noiseW ?? BASE.noiseW,
    pitch: (shape.pitch ?? BASE.pitch) + jitter * 0.3,
  };
}
