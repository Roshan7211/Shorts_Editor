import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config.js';
import { METADATA_FREE, ffmpeg, probeDuration } from '../ffmpeg/run.js';
import type { AdMood, AdScene } from '../types.js';
import { scoreAd, voiceScenes, type Timeline } from './audio.js';
import { FPS, openAd, readEvents, renderFrames, renderStills } from './render.js';

/**
 * App Store preview: a short video made of the app's own screen recordings,
 * captioned, voiced and scored, in the format App Store Connect takes.
 *
 * Apple's rules decide the shape of it (App Review Guideline 2.3.4, and App
 * Store Connect's app preview specifications):
 *  - Only captures of the app itself. Text overlays, voiceover and
 *    transitions are allowed; a 3D world, props, people or a device frame are
 *    not — which is why this is its own mode and not a theme of the ads.
 *  - 15 to 30 seconds, at most 30 fps, H.264 High Profile, AAC stereo.
 *  - Exact sizes per display: an iPhone 6.9"/6.7" preview is 886x1920
 *    portrait; an iPad 13" one is 1200x1600.
 *
 * The motion lives in how the recording is shown: the screen floats in 3D,
 * turns like a cube between scenes and leans in to the action, and the
 * captions flip up word by word (template/preview/).
 */

export interface PreviewScene {
  /** A screen recording of the app. */
  clip: string;
  /** Where in the recording this scene starts, and (optionally) ends. */
  from: number;
  to?: number;
  eyebrow?: string;
  /** Lines split by \n; *starred* words are the accent. */
  headline: string;
  /** What the voice says over this scene. */
  voice?: string;
  /** Lean in on part of the screen: centre as fractions of it, and how far. */
  focus?: { x: number; y: number; zoom: number };
}

export interface PreviewSpec {
  name: string;
  /** Folder for the finished preview and its working files. */
  out: string;
  /**
   * 'iphone' and 'ipad' are App Store preview sizes. 'social' is a 1080x1920
   * cut of the same preview for Reels, Shorts, TikTok and Google Play, where
   * a device and a hand are fine.
   */
  device?: 'iphone' | 'ipad' | 'social';
  /** Kokoro voice id, or 'none'. */
  voice?: string;
  /** A synthesised soundtrack's mood, used when there is no `bed`. */
  mood?: AdMood;
  /** Music to loop under the voice: the app's own, ideally. */
  bed?: string;
  /** The app's display face (a .ttf or .otf). */
  font?: string;
  /** The device's screen in points, as recorded. */
  screen?: { width: number; height: number };
  /** Whether to draw the phone's status bar over the recording. */
  statusBar?: boolean;
  /**
   * 'iphone' shows the recording on a real 3D iPhone (titanium, glass, camera)
   * that spins between scenes. Apple asks for previews to show "only content
   * within the app itself" (Guideline 2.3.4), so a frameless preview is the
   * safe one to submit; this one may be turned away.
   */
  frame?: 'none' | 'iphone' | 'fullscreen';
  /** False leaves the captions out: the bare recording, with its sound. */
  captions?: boolean;
  /** The 3D iPhone's titanium. */
  phoneColor?: string;
  /**
   * A cartoon 3D hand doing the tapping, from `<clip>.touches.json` beside
   * each recording. Not for the App Store: Apple asks previews not to show
   * "fingers tapping the screen". Needs the 3D iPhone.
   */
  hand?: boolean;
  palette?: Partial<PreviewPalette>;
  scenes: PreviewScene[];
}

interface PreviewPalette {
  top: string;
  bottom: string;
  eyebrow: string;
  headline: string;
  accent: string;
  glow: string;
  quilting: string;
  dust: string;
}

/** A warm, dark ground: the app's screen is the bright thing in the frame. */
const DEFAULT_PALETTE: PreviewPalette = {
  top: '#8C3B1F',
  bottom: '#45190B',
  eyebrow: '#F0BE55',
  headline: '#FFF4E6',
  accent: '#F0BE55',
  glow: 'rgba(240,190,85,0.26)',
  quilting: 'rgba(255,241,220,0.085)',
  dust: '#F0BE55',
};

const DEVICES = {
  iphone: { width: 886, height: 1920, phone: true, screen: { width: 430, height: 932 } },
  ipad: { width: 1200, height: 1600, phone: false, screen: { width: 1032, height: 1376 } },
  social: { width: 1080, height: 1920, phone: true, screen: { width: 430, height: 932 } },
};

/** Apple's limits, with a little room inside the top one. */
const MIN_SECONDS = 15;
const MAX_SECONDS = 29.6;
/** A scene change takes this long, centred on the cut. */
const TRANSITION = 0.7;
const VOICE_LEAD = 0.3;
const VOICE_TAIL = 0.45;
/** The shortest a scene can be and still be read. */
const SCENE_FLOOR = 2.4;

const TEMPLATE = path.join(ROOT, 'server', 'src', 'marketing', 'template', 'preview');
/** The 3D phone, shared with the ads, and the three.js it is built with. */
const PHONE_FILES = ['phone3d.js', 'common3d.js'].map((f) => path.join(ROOT, 'server', 'src', 'marketing', 'template', f));

/** A recording's finger positions per frame, written beside it by the recorder. */
function readTouches(clip: string): (number[] | null)[] | null {
  const file = clip.replace(/\.[^.]+$/, '') + '.touches.json';
  try {
    return (JSON.parse(fs.readFileSync(file, 'utf8')) as { touches: (number[] | null)[] }).touches;
  } catch {
    return null;
  }
}
const THREE_FILES = ['three.module.js', 'three.core.js'].map((f) => path.join(ROOT, 'node_modules', 'three', 'build', f));
/** Desert titanium: warm, and quiet next to most apps. */
const PHONE_COLOR = '#B9A58F';

/**
 * Scene lengths: each long enough for its line (never cut), its recording's
 * span if one is given, and the floor; then the whole squeezed or stretched
 * into Apple's 15–30 seconds.
 */
function previewTimeline(spec: PreviewSpec, lines: { scene: number; file: string; duration: number }[]): Timeline {
  const voiceNeed = (i: number) => {
    const l = lines.find((x) => x.scene === i);
    return l ? l.duration + VOICE_LEAD + VOICE_TAIL : 0;
  };
  let need = spec.scenes.map((s, i) =>
    Math.max(SCENE_FLOOR, voiceNeed(i), s.to !== undefined ? s.to - s.from : 0),
  );
  const sum = () => need.reduce((a, b) => a + b, 0);
  if (sum() > MAX_SECONDS) {
    // Give back what is beyond each scene's line, all in the same proportion.
    const floor = spec.scenes.map((_, i) => Math.max(SCENE_FLOOR, voiceNeed(i)));
    const floorSum = floor.reduce((a, b) => a + b, 0);
    if (floorSum > MAX_SECONDS) {
      throw new Error(
        `The voiceover alone needs ${floorSum.toFixed(1)}s; an App Store preview can be at most 30. Shorten the lines or drop a scene.`,
      );
    }
    const spare = sum() - floorSum;
    const keep = (MAX_SECONDS - floorSum) / spare;
    need = need.map((n, i) => floor[i]! + (n - floor[i]!) * keep);
  }
  if (sum() < MIN_SECONDS) {
    const add = (MIN_SECONDS - sum()) / need.length;
    need = need.map((n) => n + add);
  }
  let cursor = 0;
  const scenes = need.map((n) => {
    const start = cursor;
    cursor += n;
    return { start: Math.round(start * FPS) / FPS, end: Math.round(cursor * FPS) / FPS };
  });
  const duration = scenes[scenes.length - 1]!.end;
  return {
    scenes,
    duration,
    // After the turn has brought the scene round.
    voice: lines.map((l) => ({ at: scenes[l.scene]!.start + (l.scene === 0 ? 0.6 : VOICE_LEAD), file: l.file })),
  };
}

export async function makeAppPreview(
  spec: PreviewSpec,
  onProgress: (stage: string, done?: number, total?: number) => void = () => {},
  /** Stop after a still of each scene, to check the look before the full render. */
  { stillsOnly = false }: { stillsOnly?: boolean } = {},
): Promise<{ file: string | null; duration: number; stills: string[] }> {
  const device = DEVICES[spec.device ?? 'iphone'];
  const work = path.join(spec.out, 'work');
  const render = path.join(work, 'render');
  const assets = path.join(work, 'assets');
  fs.rmSync(render, { recursive: true, force: true });
  fs.mkdirSync(render, { recursive: true });
  fs.mkdirSync(assets, { recursive: true });

  for (const s of spec.scenes) {
    if (!fs.existsSync(s.clip)) throw new Error(`Recording not found: ${s.clip}`);
  }

  onProgress('voice');
  const lines = await voiceScenes(
    spec.scenes.map((s) => ({ voice: s.voice ?? '' })) as unknown as AdScene[],
    spec.voice ?? 'af_heart',
    path.join(work, 'voice'),
  );
  const timeline = previewTimeline(spec, lines);

  // Each scene's stretch of its recording as numbered frames, with half a
  // transition either side so it keeps playing while it turns.
  onProgress('frames');
  const scenes = [];
  for (const [i, s] of spec.scenes.entries()) {
    const { start, end } = timeline.scenes[i]!;
    const lead = i ? TRANSITION / 2 : 0;
    const from = Math.max(0, s.from - lead);
    const length = end - start + lead + TRANSITION / 2 + 0.2;
    const clipLength = await probeDuration(s.clip);
    const dir = path.join(assets, `scene-${i + 1}`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    await ffmpeg([
      '-ss', from.toFixed(3), '-i', s.clip, '-t', Math.min(length, Math.max(0.1, clipLength - from)).toFixed(3),
      '-vf', `fps=${FPS},scale=${device.screen.width * 2}:-2:flags=lanczos`, '-q:v', '2',
      path.join(dir, 'f%04d.jpg'),
    ]);
    const count = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length;
    if (!count) throw new Error(`No frames came out of ${s.clip} at ${s.from}s.`);
    // The finger's positions over this scene's stretch, for the hand.
    let touches: { first: number; list: (number[] | null)[] } | null = null;
    if (spec.hand) {
      const all = readTouches(s.clip);
      if (all) {
        const first = Math.round(from * FPS);
        touches = { first, list: all.slice(first, first + Math.ceil(length * FPS) + 2) };
      }
    }
    scenes.push({
      start, end, from: s.from, eyebrow: s.eyebrow ?? '', headline: s.headline, focus: s.focus ?? null,
      frames: { base: `../assets/scene-${i + 1}/`, count, from },
      touches,
    });
  }

  let font: string | null = null;
  if (spec.font && fs.existsSync(spec.font)) {
    const name = `display${path.extname(spec.font)}`;
    fs.copyFileSync(spec.font, path.join(assets, name));
    font = `../assets/${name}`;
  }
  for (const f of ['index.html', 'preview.js']) fs.copyFileSync(path.join(TEMPLATE, f), path.join(render, f));
  const framed = (spec.frame === 'iphone' || spec.hand === true) && device.phone;
  if (spec.frame === 'iphone' && !device.phone) throw new Error('The 3D iPhone frame is for iPhone previews only.');
  if (framed) {
    for (const f of PHONE_FILES) fs.copyFileSync(f, path.join(render, path.basename(f)));
    fs.copyFileSync(path.join(TEMPLATE, 'hand3d.js'), path.join(render, 'hand3d.js'));
    fs.mkdirSync(path.join(render, 'three'), { recursive: true });
    for (const f of THREE_FILES) fs.copyFileSync(f, path.join(render, 'three', path.basename(f)));
  }
  const data = {
    fps: FPS,
    width: device.width,
    height: device.height,
    phone: device.phone,
    screen: spec.screen ?? device.screen,
    statusBar: spec.statusBar ?? true,
    frame: framed ? 'iphone' : spec.frame === 'fullscreen' ? 'fullscreen' : 'none',
    captions: spec.captions ?? true,
    phoneColor: spec.phoneColor ?? PHONE_COLOR,
    hand: Boolean(spec.hand && framed),
    duration: timeline.duration,
    transition: TRANSITION,
    palette: { ...DEFAULT_PALETTE, ...spec.palette },
    font,
    scenes,
  };
  fs.writeFileSync(path.join(render, 'preview-data.js'), `window.PREVIEW = ${JSON.stringify(data, null, 1)};\n`);

  const { browser, page } = await openAd(render, { width: device.width, height: device.height });
  const video = path.join(work, 'video.mp4');
  let stills: string[] = [];
  try {
    const events = await readEvents(page);
    onProgress('stills');
    stills = await renderStills(page, timeline, spec.scenes.map(() => 'device'), path.join(spec.out, 'stills'));
    if (stillsOnly) return { file: null, duration: timeline.duration, stills };

    onProgress('sound');
    const sound = await scoreAd({
      timeline,
      scenes: spec.scenes.map(() => ({ kind: 'device' })) as unknown as AdScene[],
      mood: spec.mood ?? 'calm',
      events,
      dir: work,
      bed: spec.bed && fs.existsSync(spec.bed) ? spec.bed : undefined,
    });

    await renderFrames(page, timeline.duration, video, (done, total) => onProgress('frames', done, total));

    onProgress('encode');
    const social = spec.device === 'social';
    const label = spec.device === 'ipad' ? 'iPad' : 'iPhone';
    const file = path.join(
      spec.out,
      social
        ? `${spec.name} Social ${device.width}x${device.height}${spec.hand ? ' with hand' : ''}.mp4`
        : `${spec.name} App Preview ${label} ${device.width}x${device.height}${
            framed ? ' in 3D iPhone' : spec.frame === 'fullscreen' ? ' full screen' : ''
          }${spec.captions === false ? ' no captions' : ''}.mp4`,
    );
    const audio = sound
      ? ['-i', sound.mix]
      : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'];
    // App Store Connect's preview spec: H.264 High Profile, level 4.0, 30 fps
    // constant, a steady bitrate, and stereo AAC at 256 kbps.
    await ffmpeg([
      '-i', video, ...audio, '-map', '0:v', '-map', '1:a',
      // Frames arrive as full-range JPEG; phones expect standard-range BT.709.
      '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.0', '-pix_fmt', 'yuv420p',
      // Constant 11 Mbps, inside Apple's 10–12 Mbps target even when the
      // picture is simple enough that a variable rate would undershoot.
      '-r', String(FPS), '-b:v', '11M', '-minrate', '11M', '-maxrate', '11M', '-bufsize', '11M',
      '-x264-params', 'nal-hrd=cbr:colorprim=bt709:transfer=bt709:colormatrix=bt709', '-preset', 'slow',
      // Social feeds play louder than the App Store.
      ...(sound ? ['-af', `loudnorm=I=${social ? -14 : -16}:TP=-1.5:LRA=11,aresample=48000`] : []),
      '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2',
      '-t', timeline.duration.toFixed(3), ...METADATA_FREE, '-movflags', '+faststart', file,
    ]);
    return { file, duration: timeline.duration, stills };
  } finally {
    await browser.close();
  }
}
