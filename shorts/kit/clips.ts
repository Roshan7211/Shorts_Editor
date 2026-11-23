/**
 * Finishes an AI-footage Short (Watch It Change "amazing builders", from 15 Nov 2026): the clips made on Modal by
 * cloud/wan.py, the narration from `make.ts <name> --voice`, and a synthesised music bed and sounds from sound.py,
 * into one 1080x1920, 30 fps, BT.709 MP4. Everything here runs on this Mac and costs nothing.
 *
 *   npx tsx ../shorts/kit/clips.ts <name> --script     writes shorts/<name>/script.js from shots.json (then: make.ts <name> --voice)
 *   npx tsx ../shorts/kit/clips.ts <name>              the finished Short -> output/shorts/<name>/<name>.mp4 (+ cover)
 *   npx tsx ../shorts/kit/clips.ts <name> --check      only the measurements, of the existing render
 *
 * shorts/<name>/shots.json, beside what cloud/wan.py reads:
 *   "speaker": {...}                          SPEAKER for script.js (default: the channel narrator, turbo)
 *   "music": {"mood": "gallery", "seed": 7, "level": 0.24}
 *   per shot: "line" (what is said over it), "pick" (its still, for the colour match), "clip" (a file in clips/,
 *   default the newest take of that id), "in" (seconds into the clip to start), "until" (seconds into the clip to
 *   stop, before a glitch), "cuts": [{"at": 3.6, "clip": "s06.mp4", "until": 2.5, "pick": "s06-1"}] (other clips
 *   within the same line, `at` seconds after it starts), "after" (seconds held after the
 *   line), "twist": true (where the music lifts), "sfx": [{"kind": "whoosh", "at": 0, "dur": 1.2}] (at = from the shot's start).
 *
 * Timing: line 1 starts at 0.0 s (the hook: voice and moving picture from the first frame); each shot lasts from its
 * line to the next line; GAP between lines; TAIL after the last. A clip shorter than its shot is slowed (at most
 * SLOWEST x), then its last frame held; a longer one is trimmed. 16 fps is motion-interpolated to 30, the 480x832 or
 * 720x1280 clip scaled to cover 1080x1920, and its brightness matched to its still (the clips come out darker).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PATHS, ROOT } from '../../server/src/config.js';
import { FFMPEG, FFPROBE, METADATA_FREE, ffmpeg } from '../../server/src/ffmpeg/run.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VENV_PY = path.join(PATHS.vendor, 'marketing-venv', 'bin', 'python');
const FPS = 30, W = 1080, H = 1920;
const GAP = 0.25, TAIL = 1.4, SLOWEST = 1.6, BED_OVER = 1.2;

interface Shot {
  id: string; line: string; pick?: string; clip?: string; in?: number; until?: number; after?: number; twist?: boolean;
  /** Cut to another clip partway through the line: `at` seconds after the line starts. */
  cuts?: { at: number; clip: string; in?: number; until?: number; pick?: string }[];
  sfx?: { kind: string; at?: number; [k: string]: unknown }[];
}
interface Spec { name: string; speaker?: Record<string, unknown>; music?: { mood: string; seed?: number; level?: number }; shots: Shot[] }

const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith('--'));
const SOURCE = path.resolve(HERE, '..', name ?? '');
if (!name || !fs.existsSync(path.join(SOURCE, 'shots.json'))) {
  console.error('Usage: npx tsx ../shorts/kit/clips.ts <name> [--script | --check]   (shorts/<name>/shots.json must exist)');
  process.exit(1);
}
const spec = JSON.parse(fs.readFileSync(path.join(SOURCE, 'shots.json'), 'utf8')) as Spec;
const OUT = path.join(PATHS.output, 'shorts', spec.name);
const FINAL = path.join(OUT, `${spec.name}.mp4`);

function run(bin: string, argv: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += String(d)));
    child.stderr.on('data', (d) => (out += String(d)));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${path.basename(bin)} failed:\n${out.slice(-1500)}`))));
  });
}

function python(script: string, input: unknown): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(VENV_PY, [script], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => (stdout += String(d)));
    child.stderr.on('data', (d) => { stderr += String(d); process.stderr.write(d); });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(`${path.basename(script)} failed:\n${stderr.slice(-1500)}`))));
    child.stdin.end(JSON.stringify(input));
  });
}

// ---------- --script: script.js for make.ts --voice, from the shots' lines ----------

if (args.includes('--script')) {
  const speaker = spec.speaker ?? { engine: 'turbo', ref: 'narrator.wav' };
  const missing = spec.shots.filter((s) => !s.line?.trim()).map((s) => s.id);
  if (missing.length) throw new Error(`Shots without a line: ${missing.join(', ')}`);
  fs.writeFileSync(path.join(SOURCE, 'script.js'), [
    `// Written by \`clips.ts ${name} --script\` from shots.json (one line per shot). Edit the lines there, not here.`,
    `export const SPEAKER = ${JSON.stringify(speaker)};`, '',
    `export const LINES = ${JSON.stringify(spec.shots.map((s) => [s.line]), null, 1)};`, '',
    '/** A caption as it is spoken: no stars, no [tags]. */',
    "export const said = (caption) => caption.split('|')[0].replace(/\\*/g, '');",
    '/** A caption as it is shown. */',
    "export const shown = (caption) => caption.split('|').pop().replace(/\\s*\\[[a-z ]+\\]\\s*/gi, '').replace(/\\*/g, '');", '',
  ].join('\n'));
  console.log(`Wrote ${path.join(SOURCE, 'script.js')}: ${spec.shots.length} lines. Next: npx tsx ../shorts/kit/make.ts ${name} --voice`);
  process.exit(0);
}

// ---------- measurements (also run after every render) ----------

async function check(file: string, plannedStart: number[], words: number, voiceEnd: number) {
  const probe = JSON.parse(await run(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate,pix_fmt,color_range,color_space,color_primaries,color_transfer:format=duration', '-of', 'json', file])) as {
    streams: Record<string, string | number>[]; format: { duration: string };
  };
  const v = probe.streams.find((s) => s.codec_type === 'video')!;
  console.log(`\nChecks on ${path.basename(file)}:`);
  console.log(`  ${v.width}x${v.height} @ ${v.r_frame_rate}, ${v.pix_fmt} ${v.color_range}/${v.color_space}/${v.color_primaries}/${v.color_transfer}, ${(+probe.format.duration).toFixed(2)}s`);
  // The hook: voice from the first frame, and the picture moving from the first frame.
  const sil = await run(FFMPEG, ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-45dB:d=0.15', '-f', 'null', '-']);
  const firstEnd = /silence_start: 0(?:\.0+)?\s[\s\S]*?silence_end: ([\d.]+)/.exec(sil);
  console.log(`  sound starts at ${firstEnd ? `${(+firstEnd[1]!).toFixed(2)}s` : '0.00s'} (want 0.00)`);
  const diff = await run(FFMPEG, ['-hide_banner', '-i', file, '-t', '1', '-vf', 'tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-']);
  const moves = [...diff.matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1]!);
  const still = moves.findIndex((x) => x > 0.15);
  console.log(`  picture first changes at frame ${still} (${still >= 0 ? (still / FPS).toFixed(2) : '-'}s; want 0.00-0.10)`);
  // Silences longer than 0.5 s anywhere (storyteller rule: no dead air over half a second).
  const long = [...(await run(FFMPEG, ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-38dB:d=0.5', '-f', 'null', '-'])).matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_duration: ([\d.]+)/g)];
  console.log(`  silences over 0.5s (below -38dB): ${long.length ? long.map((m) => `${(+m[1]!).toFixed(1)}s for ${(+m[2]!).toFixed(2)}s`).join(', ') : 'none'}`);
  console.log(`  pace: ${words} words over ${voiceEnd.toFixed(1)}s of narration = ${(words / voiceEnd).toFixed(2)} words/s`);
  console.log(`  shots start at: ${plannedStart.map((t) => t.toFixed(2)).join(', ')}`);
}

// ---------- the render ----------

const { VOICE } = (await import(pathToFileURL(path.join(SOURCE, 'voice.js')).href)) as { VOICE: { duration: number }[] };
if (VOICE.length !== spec.shots.length) throw new Error(`voice.js has ${VOICE.length} lines but shots.json has ${spec.shots.length} shots: run --script then make.ts --voice again`);

// When each line is spoken, and how long each shot is on screen (snapped to whole frames so nothing drifts).
const lineAt: number[] = [];
let t = 0;
spec.shots.forEach((s, i) => { lineAt.push(+t.toFixed(3)); t += VOICE[i]!.duration + (s.after ?? 0) + GAP; });
const voiceEnd = lineAt.at(-1)! + VOICE.at(-1)!.duration;
const DURATION = +(voiceEnd + (spec.shots.at(-1)!.after ?? 0) + TAIL).toFixed(3);
const frameAt = (x: number) => Math.round(x * FPS);
const starts = lineAt.map(frameAt);
const ends = [...starts.slice(1), frameAt(DURATION)];
const words = spec.shots.reduce((n, s) => n + s.line.split(/\s+/).filter(Boolean).length, 0);

if (args.includes('--check')) {
  if (!fs.existsSync(FINAL)) throw new Error(`No render yet: ${FINAL}`);
  await check(FINAL, lineAt, words, voiceEnd);
  process.exit(0);
}

const CLIPS = path.join(OUT, 'clips'), STILLS = path.join(OUT, 'stills'), WORK = path.join(OUT, 'finish');
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });

/** The newest take of a shot: s03-v3.mp4 over s03-v2.mp4 over s03.mp4, unless the shot names its clip. */
function clipFor(s: Shot): string {
  if (s.clip) return path.join(CLIPS, s.clip);
  const takes = fs.readdirSync(CLIPS).map((f) => ({ f, m: new RegExp(`^${s.id}(?:-v(\\d+))?\\.mp4$`).exec(f) })).filter((x) => x.m);
  if (!takes.length) throw new Error(`No clip for shot ${s.id} in ${CLIPS}`);
  return path.join(CLIPS, takes.sort((a, b) => Number(b.m![1] ?? 1) - Number(a.m![1] ?? 1))[0]!.f);
}

/** Average brightness, 0-1, of a picture or a clip, both read as full-range grey so they compare. */
async function brightness(file: string, isVideo: boolean): Promise<number> {
  const range = isVideo ? 'in_range=tv:out_range=full' : 'out_range=full';
  const out = await run(FFMPEG, ['-hide_banner', '-i', file, '-vf', `scale=480:832:force_original_aspect_ratio=increase:${range},crop=480:832,format=gray,signalstats,metadata=print:key=lavfi.signalstats.YAVG`, '-f', 'null', '-']);
  const v = [...out.matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1]!);
  return v.reduce((a, b) => a + b, 0) / v.length / 255;
}

// What is on screen when: each shot's own clip from its line's start, then any `cuts` it has, each from `at` seconds
// into the line (a long line over one AI clip shows its glitches; mystery-circles' hook melted after 3.4 s, 15 Nov).
interface Segment { label: string; clip: string; from: number; until?: number; pick?: string; start: number; end: number }
const segments: Segment[] = spec.shots.flatMap((s, i) => {
  const marks = (s.cuts ?? []).map((c) => ({ c, f: starts[i]! + Math.round(c.at * FPS) }));
  marks.forEach((m, k) => {
    if (m.f <= (k ? marks[k - 1]!.f : starts[i]!) || m.f >= ends[i]!) throw new Error(`Shot ${s.id}: cut at ${m.c.at}s is not inside its ${((ends[i]! - starts[i]!) / FPS).toFixed(2)}s, in order`);
    if (!fs.existsSync(path.join(CLIPS, m.c.clip))) throw new Error(`Shot ${s.id}: cut clip ${m.c.clip} is not in ${CLIPS}`);
  });
  const bounds = [starts[i]!, ...marks.map((m) => m.f), ends[i]!];
  const parts = [
    { label: s.id, clip: clipFor(s), from: s.in ?? 0, until: s.until, pick: s.pick },
    ...marks.map((m, k) => ({ label: `${s.id}.${k + 1}`, clip: path.join(CLIPS, m.c.clip), from: m.c.in ?? 0, until: m.c.until, pick: m.c.pick })),
  ];
  return parts.map((p, k) => ({ ...p, start: bounds[k]!, end: bounds[k + 1]! }));
});

const started = Date.now();
const list: string[] = [];
for (const [n, s] of segments.entries()) {
  const clip = s.clip;
  const frames = s.end - s.start, span = frames / FPS;
  const length = +(await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip])).trim();
  // `until` cuts a clip off before an AI glitch (s01 of mystery-circles melted from 3.9 s, 15 Nov).
  const from = s.from, have = Math.min(length, s.until ?? Infinity) - from;
  if (have <= 0.3) throw new Error(`${s.label}: in ${from}s / until ${s.until}s leaves no clip`);
  const slow = Math.min(SLOWEST, Math.max(1, span / have));
  // Brightness matched to the still the clip was made from (gamma, so blacks and whites stay put), within limits.
  let gamma = 1;
  const still = s.pick && path.join(STILLS, `${s.pick}.png`);
  if (still && fs.existsSync(still)) {
    const [ms, mc] = [await brightness(still, false), await brightness(clip, true)];
    gamma = Math.min(1.5, Math.max(0.75, Math.log(mc) / Math.log(ms)));
    if (Math.abs(gamma - 1) < 0.03) gamma = 1;
  }
  const seg = path.join(WORK, `${String(n + 1).padStart(2, '0')}-${s.label}.mp4`);
  const vf = [
    `trim=start=${from}:end=${(from + have).toFixed(3)}`, `setpts=(PTS-STARTPTS)*${slow.toFixed(4)}`,
    // Motion-compensated in-between frames: 16 fps (slowed) up to 30, done at clip size, before the upscale.
    `minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`,
    `scale=-2:${H}:flags=lanczos:in_range=tv:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709`, `crop=${W}:${H}`,
    `eq=gamma=${gamma.toFixed(3)}:saturation=0.96`, 'unsharp=5:5:0.35:5:5:0',
    `tpad=stop_mode=clone:stop_duration=${span.toFixed(3)}`, // holds the last frame if the slowed clip still runs short
    'format=yuv420p', 'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  ].join(',');
  await ffmpeg(['-y', '-i', clip, '-an', '-vf', vf, '-frames:v', String(frames), '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-maxrate', '10.5M', '-bufsize', '21M', '-profile:v', 'high', '-level:v', '4.1',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', seg]);
  list.push(`file '${seg}'`);
  console.log(`  ${s.label}: ${span.toFixed(2)}s from ${path.basename(clip)} (${have.toFixed(2)}s of clip${slow > 1 ? `, slowed ${slow.toFixed(2)}x` : ''}${span > have * slow + 0.05 ? `, last ${(span - have * slow).toFixed(2)}s held` : ''}${gamma !== 1 ? `, gamma ${gamma.toFixed(2)}` : ''})`);
}
fs.writeFileSync(path.join(WORK, 'list.txt'), list.join('\n') + '\n');
const video = path.join(WORK, 'video.mp4');
await ffmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', path.join(WORK, 'list.txt'), '-c', 'copy', video]);

// Sound: the music bed scored to the story's turns, then sound.py's mix of voice, sounds and bed at -14 LUFS.
const twist = spec.shots.findIndex((s) => s.twist);
const lastAt = lineAt.at(-1)!;
const scenes = [
  { start: 0, end: lineAt[1] ?? DURATION, kind: 'hero' },
  { start: lineAt[1] ?? DURATION, end: twist > 1 ? lineAt[twist]! : lastAt, kind: 'device' },
  ...(twist > 1 ? [{ start: lineAt[twist]!, end: lastAt, kind: 'reveal' }] : []),
  // The music stays quiet under the last line, then comes back up once the voice stops, so the tail is never near-silent
  // (mystery-circles' first render had 0.63 s below -38 dB after the last word, 15 Nov).
  { start: lastAt, end: voiceEnd, kind: 'statement' },
  { start: voiceEnd, end: DURATION + BED_OVER, kind: 'hero' },
].filter((x) => x.end > x.start);
const music = spec.music ?? { mood: 'gallery' };
const bed = path.join(WORK, 'bed.wav');
// ad-music.py fades its last 0.8 s to silence; these Shorts loop, so the bed runs BED_OVER past the end and sound.py
// cuts it there, still playing (the 15 Nov test had 0.6 s of near-silence at the end otherwise).
await python(path.join(ROOT, 'server', 'scripts', 'ad-music.py'), { out: bed, duration: DURATION + BED_OVER, mood: music.mood, seed: music.seed ?? 1, warm: true, scenes, voice: [], events: { drops: twist > 0 ? [lineAt[twist]] : [] } });
const events = spec.shots.flatMap((s, i) => (s.sfx ?? []).map(({ at = 0, ...e }) => ({ ...e, t: +(lineAt[i]! + at).toFixed(3) })));
const sound = path.join(WORK, 'sound.wav');
const report = await python(path.join(HERE, 'sound.py'), {
  out: sound, duration: DURATION, loop: true, events, bed, musicLevel: music.level ?? 1,
  voice: spec.shots.map((_, i) => ({ t: lineAt[i], file: path.join(SOURCE, 'voice', `line-${i + 1}.wav`) })),
});
if (report.trim()) console.log(report.trim());

await ffmpeg(['-y', '-i', video, '-i', sound, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
  '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', DURATION.toFixed(3), ...METADATA_FREE, '-movflags', '+faststart', FINAL]);
await ffmpeg(['-y', '-ss', '0.5', '-i', FINAL, '-frames:v', '1', '-q:v', '2', path.join(OUT, `${spec.name}-cover.jpg`)]);
fs.rmSync(WORK, { recursive: true, force: true });
console.log(`\nShort: ${FINAL}\n  ${DURATION}s, finished in ${Math.round((Date.now() - started) / 1000)}s`);
await check(FINAL, lineAt, words, voiceEnd);
process.exit(0);
