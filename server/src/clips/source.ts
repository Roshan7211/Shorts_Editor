import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';

/**
 * Everything that talks to YouTube.
 *
 * yt-dlp lives in its own venv under vendor/, the same arrangement as Piper and
 * the segmentation models: vendored rather than assumed on PATH, because this
 * machine has no Homebrew bottle for half of what it would otherwise pull in.
 */

export const YTDLP = path.join(PATHS.vendor, 'clip-venv', 'bin', 'yt-dlp');
const VENV_PYTHON = path.join(PATHS.vendor, 'clip-venv', 'bin', 'python');

export function isYtDlpAvailable(): boolean {
  return fs.existsSync(YTDLP);
}

/**
 * Python on macOS ships without a usable CA bundle, so yt-dlp's TLS handshake
 * fails with CERTIFICATE_VERIFY_FAILED on every request. certifi is installed
 * in the same venv; pointing SSL_CERT_FILE at it fixes every call at once.
 *
 * Resolved once and cached — it is a constant for the life of the venv.
 */
let certPath: string | null = null;
function certFile(): string | null {
  if (certPath !== null) return certPath || null;
  try {
    certPath = String(
      execFileSync(VENV_PYTHON, ['-c', 'import certifi;print(certifi.where())'], {
        encoding: 'utf8',
      }),
    ).trim();
  } catch {
    certPath = '';
  }
  return certPath || null;
}

export function ytEnv(): NodeJS.ProcessEnv {
  const cert = certFile();
  return cert ? { ...process.env, SSL_CERT_FILE: cert, REQUESTS_CA_BUNDLE: cert } : process.env;
}

/** Runs yt-dlp, streaming stdout lines to `onLine` so downloads can report progress. */
function ytdlp(args: string[], onLine?: (line: string) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isYtDlpAvailable()) {
      return reject(
        new Error(
          'yt-dlp is not installed. Create it with:\n' +
            '  python3 -m venv vendor/clip-venv && ' +
            'vendor/clip-venv/bin/pip install yt-dlp certifi',
        ),
      );
    }
    const child = spawn(YTDLP, args, { env: ytEnv() });
    let stdout = '';
    let stderr = '';
    let carry = '';
    child.stdout.on('data', (d) => {
      stdout += String(d);
      if (!onLine) return;
      carry += String(d);
      const lines = carry.split('\n');
      carry = lines.pop() ?? '';
      for (const l of lines) if (l.trim()) onLine(l.trim());
    });
    child.stderr.on('data', (d) => (stderr += String(d)));
    child.on('error', (err) => reject(new Error(`Could not run yt-dlp — ${err.message}`)));
    child.on('close', (code) =>
      code === 0
        ? resolve(stdout)
        : reject(new Error(`yt-dlp exited ${code}:\n${stderr.slice(-1200)}`)),
    );
  });
}

/** Accepts a full watch URL, a youtu.be link, or a bare 11-character id. */
export function parseVideoId(input: string): string | null {
  const raw = input.trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1, 12) || null;
    if (!/(^|\.)youtube\.com$/.test(u.hostname)) return null;
    const v = u.searchParams.get('v');
    if (v && /^[\w-]{11}$/.test(v)) return v;
    // /shorts/<id> and /embed/<id>
    const m = u.pathname.match(/\/(shorts|embed|live)\/([\w-]{11})/);
    return m?.[2] ?? null;
  } catch {
    return null;
  }
}

export interface SourceMeta {
  videoId: string;
  title: string;
  channel: string;
  duration: number;
  /** Caption tracks available, automatic and human, as language codes. */
  captionLangs: string[];
}

/**
 * One metadata pass, before anything large is fetched.
 *
 * `--dump-single-json` carries the caption inventory alongside the title and
 * duration, so choosing a track costs no extra request — and the tab can show
 * the user what they pasted before committing to a download.
 */
export async function fetchMeta(url: string): Promise<SourceMeta> {
  const raw = await ytdlp(['--skip-download', '--dump-single-json', '--no-warnings', url]);
  const j = JSON.parse(raw) as {
    id: string;
    title: string;
    channel?: string;
    uploader?: string;
    duration?: number;
    automatic_captions?: Record<string, unknown>;
    subtitles?: Record<string, unknown>;
  };
  return {
    videoId: j.id,
    title: j.title,
    channel: j.channel ?? j.uploader ?? 'unknown',
    duration: Math.round(j.duration ?? 0),
    captionLangs: [
      ...Object.keys(j.subtitles ?? {}),
      ...Object.keys(j.automatic_captions ?? {}),
    ],
  };
}

/**
 * Picks the caption track to transcribe from.
 *
 * A `-orig` track is YouTube's ASR on the audio as spoken; every other code is
 * that track machine-translated. For clip selection the original always wins:
 * the translation loses the laughter and applause markers, which are the whole
 * basis of the scoring, and its timings are inherited rather than measured.
 */
export function pickCaptionLang(langs: string[]): string | null {
  const orig = langs.find((l) => l.endsWith('-orig'));
  if (orig) return orig;
  if (langs.includes('en')) return 'en';
  return langs[0] ?? null;
}

export interface Word {
  t: number;
  w: string;
}

/**
 * Downloads one caption track and flattens it to timed words.
 *
 * json3 rather than vtt because it carries `tOffsetMs` per segment — real
 * word-level timing, which is exactly the shape captions need and the reason
 * this pipeline needs no separate speech recogniser at all.
 */
export async function fetchWords(
  url: string,
  lang: string,
  dir: string,
): Promise<Word[]> {
  fs.mkdirSync(dir, { recursive: true });
  await ytdlp([
    '--skip-download',
    '--write-auto-subs',
    '--sub-langs',
    lang,
    '--sub-format',
    'json3',
    '--no-warnings',
    '-o',
    path.join(dir, 'src.%(ext)s'),
    url,
  ]);

  const file = path.join(dir, `src.${lang}.json3`);
  if (!fs.existsSync(file)) throw new Error(`YouTube returned no "${lang}" caption track.`);

  const doc = JSON.parse(fs.readFileSync(file, 'utf8')) as {
    events?: { tStartMs: number; segs?: { utf8: string; tOffsetMs?: number }[] }[];
  };
  const words: Word[] = [];
  for (const ev of doc.events ?? []) {
    for (const seg of ev.segs ?? []) {
      const w = seg.utf8?.trim();
      if (!w) continue;
      words.push({ t: (ev.tStartMs + (seg.tOffsetMs ?? 0)) / 1000, w });
    }
  }
  words.sort((a, b) => a.t - b.t);
  if (!words.length) throw new Error('The caption track was empty.');
  return words;
}

/**
 * Fetches the video itself, capped at 1080p and remuxed to mp4.
 *
 * h264 is preferred over the VP9/AV1 YouTube serves by default: the cut stage
 * decodes the same source five times, and this machine has no hardware decoder
 * for either of the newer codecs.
 */
export async function downloadSource(
  url: string,
  dest: string,
  onPct?: (pct: number) => void,
): Promise<void> {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await ytdlp(
    [
      '-f',
      'bv*[height<=1080][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=1080]+ba/b[height<=1080]',
      '--merge-output-format',
      'mp4',
      '--newline',
      '--no-warnings',
      '-o',
      dest,
      url,
    ],
    (line) => {
      const m = line.match(/\[download\]\s+([\d.]+)%/);
      if (m && onPct) onPct(Number(m[1]));
    },
  );
  if (!fs.existsSync(dest)) throw new Error('yt-dlp finished but produced no file.');
}
