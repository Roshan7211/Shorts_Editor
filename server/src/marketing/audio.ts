import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PATHS } from '../config.js';
import type { AdMood, AdPlan, AdScene } from '../types.js';

/**
 * Voice and music for ads, both local and both installed by
 * `npm run setup:marketing`.
 *
 * Kokoro reads the voiceover: Apache-2.0, and natural enough for ad copy,
 * which is short and has to sound warm. The soundtrack is synthesised from
 * scratch (server/scripts/ad-music.py), so there is nothing to license.
 */

const VENV_PY = path.join(PATHS.vendor, 'marketing-venv', 'bin', 'python');
const KOKORO_DIR = path.join(PATHS.vendor, 'kokoro');
const SCRIPTS = path.join(PATHS.root, 'server', 'scripts');

export const AD_VOICES = [
  { id: 'af_heart', label: 'Heart — warm female (US)' },
  { id: 'af_bella', label: 'Bella — bright female (US)' },
  { id: 'bf_emma', label: 'Emma — female (UK)' },
  { id: 'am_michael', label: 'Michael — male (US)' },
  { id: 'bm_george', label: 'George — male (UK)' },
  { id: 'bf_isabella', label: 'Isabella — female (UK)' },
  { id: 'bf_lily', label: 'Lily — female (UK)' },
  { id: 'bm_lewis', label: 'Lewis — male (UK)' },
  { id: 'bm_daniel', label: 'Daniel — male (UK)' },
  { id: 'none', label: 'No voiceover' },
];

/**
 * A mood is a family of music, not a track: within it the key, chords,
 * melody, drums and instruments are written for each ad from its seed.
 */
export const AD_MOODS: { id: AdMood; label: string }[] = [
  { id: 'auto', label: 'Auto — chosen for this ad' },
  { id: 'luxe', label: 'Luxe — minor-key, plucked strings, a slow heavy beat' },
  { id: 'desi', label: 'Desi — luxe with tabla and tanpura' },
  { id: 'upbeat', label: 'Upbeat — bright major-key pop' },
  { id: 'pulse', label: 'Pulse — synthesisers and a driving beat' },
  { id: 'cafe', label: 'Café — nylon guitar, double bass, brushes and snaps' },
  { id: 'gallery', label: 'Gallery — solo piano, strings and cello, in a hall' },
  { id: 'lofi', label: 'Lo-fi — electric piano, dusty swung drums and vinyl, for a rainy night' },
  { id: 'whimsy', label: 'Whimsy — celesta, pizzicato strings and glockenspiel, building to a bouncy beat' },
  { id: 'calm', label: 'Calm — pads and plucks, no drums' },
  { id: 'none', label: 'No music' },
];

/** The family 'auto' stands for: from the world the ad is set in, and the type it is set in. */
export function moodFor(mood: AdMood, plan: AdPlan): Exclude<AdMood, 'auto'> {
  if (mood !== 'auto') return mood;
  if (plan.theme?.world === 'maths') return 'pulse';
  if (plan.theme?.world === 'table') return 'cafe';
  if (plan.theme?.world === 'office') return 'upbeat';
  if (plan.theme?.world === 'gallery') return 'gallery';
  if (plan.theme?.world === 'street') return 'lofi';
  if (plan.theme?.world === 'bedroom') return 'whimsy';
  if (plan.theme?.world === 'haveli') return 'desi';
  if (plan.theme?.world === 'sky') return plan.typography === 'elegant' ? 'calm' : 'upbeat';
  return plan.typography === 'elegant' ? 'luxe' : plan.typography === 'bold' ? 'upbeat' : 'pulse';
}

/**
 * Moments the page reports for the soundtrack to play. The first three come
 * from the scenes; a world may add its own: something landing (`hits`), a
 * camera's shutter (`snaps`), where the beat should come in (`drops`), steps
 * of a climb, each a note higher (`climbs`), and the sounds of real things:
 * paper (`rustles`), a note pressed down (`slaps`), coins or glass (`clinks`),
 * a pen (`scribbles`), a till (`kachings`), a split-flap board turning
 * (`flaps`), the chime before an announcement (`dings`), footsteps
 * (`steps`), a gallery light switched on (`clunks`), a car through the wet
 * (`swishes`), a shop door's bell (`bells`) and a neon sign starting (`buzzes`).
 */
export interface AdEvents {
  ticks: number[];
  chimes: number[];
  swooshes: number[];
  hits?: number[];
  snaps?: number[];
  drops?: number[];
  climbs?: number[];
  rustles?: number[];
  slaps?: number[];
  clinks?: number[];
  scribbles?: number[];
  kachings?: number[];
  flaps?: number[];
  dings?: number[];
  steps?: number[];
  clunks?: number[];
  swishes?: number[];
  bells?: number[];
  buzzes?: number[];
  /** A lamp switched on; magic (a shadow coming alive); something heavy landing. */
  clicks?: number[];
  magic?: number[];
  thuds?: number[];
  /** Recorded sounds from the ad's own `captures/sounds/`: [seconds, name, gain]. */
  samples?: [number, string, number][];
}

export function isKokoroAvailable(): boolean {
  return fs.existsSync(VENV_PY) && fs.existsSync(path.join(KOKORO_DIR, 'kokoro-v1.0.int8.onnx'));
}

/** numpy/scipy live in the same venv as Kokoro. */
export function isMusicAvailable(): boolean {
  return fs.existsSync(VENV_PY);
}

function runPython(script: string, input: unknown): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(VENV_PY, [path.join(SCRIPTS, script)], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += String(d)));
    child.stderr.on('data', (d) => (err += String(d)));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve(out) : reject(new Error(`${script} exited ${code}: ${err.slice(-800)}`)),
    );
    child.stdin.end(JSON.stringify(input));
  });
}

export interface VoiceLine {
  scene: number;
  file: string;
  duration: number;
}

/** Reads every scene's line. Returns durations so the timeline can be built around them. */
export async function voiceScenes(scenes: AdScene[], voice: string, dir: string): Promise<VoiceLine[]> {
  if (voice === 'none') return [];
  fs.mkdirSync(dir, { recursive: true });
  const wanted = scenes
    .map((s, scene) => ({ scene, text: s.voice.trim(), file: path.join(dir, `line-${scene + 1}.wav`) }))
    .filter((l) => l.text);
  if (!wanted.length) return [];

  if (!isKokoroAvailable()) {
    throw new Error('The voice engine is not installed: run `npm run setup:marketing`, or choose "No voiceover".');
  }
  const out = await runPython('ad-voice.py', {
    model: path.join(KOKORO_DIR, 'kokoro-v1.0.int8.onnx'),
    voices: path.join(KOKORO_DIR, 'voices-v1.0.bin'),
    espeak: path.join(KOKORO_DIR, 'espeak-ng-data'),
    voice,
    speed: 1.0,
    lines: wanted.map((l) => ({ text: l.text, out: l.file, maxSeconds: 5.5 })),
  });
  const { durations } = JSON.parse(out) as { durations: number[] };
  return wanted.map((l, i) => ({ scene: l.scene, file: l.file, duration: durations[i] ?? 0 }));
}

export interface Timeline {
  scenes: { start: number; end: number }[];
  duration: number;
  /** When each line starts, absolute seconds. */
  voice: { at: number; file: string }[];
}

/** Shortest time each template needs to play its own animation. */
const MIN_SECONDS: Record<string, number> = {
  hero: 3.0, statement: 3.0, carousel: 4.5, wall: 4.0, device: 4.0, features: 4.5, icons: 4.0, end: 4.5,
};
const VOICE_LEAD = 0.35;
const VOICE_TAIL = 0.55;
/** Scene boundaries land on beats of the 120 BPM soundtrack. */
const BEAT = 0.5;
const toBeat = (s: number) => Math.ceil(s / BEAT - 1e-6) * BEAT;

/**
 * Scene lengths from the voiceover, not the other way round: a line is never
 * cut short, and a scene with no line gets the time its animation needs, with
 * the rest of the requested length spread across the silent scenes.
 */
export function buildTimeline(
  scenes: AdScene[],
  lines: VoiceLine[],
  targetSeconds: number,
  /** Length of the recording behind a picture number, if it is one. */
  clipSeconds: (n: number) => number | undefined = () => undefined,
): Timeline {
  const needs = (tight: boolean) =>
    scenes.map((s, i) => {
      let min = MIN_SECONDS[s.kind] ?? 4;
      if (s.kind === 'carousel') min = Math.max(min, Math.min(s.images.length - 1, 7) * 0.62 + 1.4);
      // The phone lands, then each screen gets its moment and a recording plays
      // through. Over the requested length, stills hold shorter and recordings are cut.
      if (s.kind === 'device') {
        const screens = s.images.slice(0, 5);
        const holds = screens.reduce((sum, n) => {
          const clip = clipSeconds(n);
          return sum + (clip ? Math.min(clip, tight ? 4 : 8) : tight ? 0.9 : 1.4);
        }, 0);
        min = Math.max(min, Math.min(16, 1.3 + holds + Math.max(0, screens.length - 1) * 0.5));
      }
      const line = lines.find((l) => l.scene === i);
      return Math.max(min, line ? line.duration + VOICE_LEAD + VOICE_TAIL : 0);
    });
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  let need = needs(false);
  if (sum(need) > targetSeconds) need = needs(true);
  // Still over: what the templates would like beyond their floor gives way,
  // all in the same proportion. A line is still never cut, and a phone keeps
  // about a second for each of its screens.
  if (sum(need) > targetSeconds) {
    const floor = scenes.map((s, i) => {
      const line = lines.find((l) => l.scene === i);
      const screens = s.kind === 'device' ? Math.min(s.images.length, 5) : 0;
      const base = Math.max(MIN_SECONDS[s.kind] ?? 4, 1.8 + screens * 1.1);
      return Math.min(need[i]!, Math.max(base, line ? line.duration + VOICE_LEAD + VOICE_TAIL : 0));
    });
    const spare = sum(need) - sum(floor);
    const keep = spare > 0 ? Math.max(0, (targetSeconds - sum(floor)) / spare) : 1;
    need = need.map((n, i) => floor[i]! + (n - floor[i]!) * keep);
  }
  const total = sum(need);
  if (total < targetSeconds) {
    const silent = need.map((_, i) => !lines.some((l) => l.scene === i));
    const spread = silent.some(Boolean) ? silent : need.map(() => true);
    const share = (targetSeconds - total) / spread.filter(Boolean).length;
    spread.forEach((yes, i) => { if (yes) need[i] = need[i]! + Math.min(share, 2.5); });
  }

  let cursor = 0;
  const timed = need.map((n) => {
    const start = cursor;
    cursor = toBeat(cursor + n);
    return { start, end: cursor };
  });
  return {
    scenes: timed,
    duration: cursor,
    voice: lines.map((l) => ({ at: timed[l.scene]!.start + (l.scene === 0 ? 0.3 : VOICE_LEAD), file: l.file })),
  };
}

/** Soundtrack, sound design and voice in one WAV (plus the voice alone, when there is one). */
export async function scoreAd(args: {
  timeline: Timeline;
  scenes: AdScene[];
  mood: AdMood;
  /** The ad's own: the same ad always gets the same piece, and no two ads the same one. */
  seed?: number;
  events: AdEvents;
  dir: string;
  /** Music to loop instead of a synthesised soundtrack: an app's own, say. */
  bed?: string;
}): Promise<{ mix: string; voiceOnly: string | null } | null> {
  const { timeline, scenes, mood, seed, events, dir, bed } = args;
  if (!isMusicAvailable()) return null;
  const mix = path.join(dir, 'mix.wav');
  const voiceOnly = path.join(dir, 'voice.wav');
  const out = await runPython('ad-music.py', {
    out: mix,
    voiceOut: voiceOnly,
    duration: timeline.duration,
    mood,
    seed,
    // Each scene's kind sets how much of the band plays; its world mood, how bright the tone.
    scenes: timeline.scenes.map((t, i) => ({ ...t, kind: scenes[i]!.kind, mood: scenes[i]!.mood })),
    voice: timeline.voice,
    events,
    bed,
  });
  const result = JSON.parse(out) as { voice: boolean; music: boolean };
  return { mix, voiceOnly: result.voice && result.music ? voiceOnly : null };
}
