import fs from 'node:fs';
import path from 'node:path';
import { generateClipTitles, isLlmConfigured, romanise } from '../providers/llm/index.js';
import { countCuts, cutClip, hasBurnedSubtitles, rawCut } from './render.js';
import { measureRawness } from './rawness.js';
import { findAudioMoments } from './audio-moments.js';
import { assignStyles } from './styles.js';
import { pickWindows, rankWindows, snap, transcriptOf } from './select.js';
import {
  clipDir, clipPath, loadClip, newClipId, progress, saveClip, sourceFile, wordsFile,
} from './store.js';
import {
  downloadSource, fetchMeta, fetchWords, parseVideoId, pickCaptionLang, type Word,
} from './source.js';
import type { ClipCandidate, ClipJob, ClipStyle, Rawness } from '../types.js';

/**
 * The clipping pipeline: one URL in, N vertical Shorts out.
 *
 *   fetch metadata -> captions -> video -> pick moments -> titles -> cut
 *
 * The caption track is fetched before the video on purpose. It is a few hundred
 * kilobytes against several hundred megabytes, and a source with captions
 * disabled cannot be clipped by this pipeline at all — finding that out first
 * turns a five-minute wait followed by a failure into an immediate one.
 */

export const DEFAULT_COUNT = 3;
/** Sources longer than this take long enough to fetch that it's worth saying so. */
const LONG_SOURCE_SECONDS = 3600;

/** One render at a time. Two ffmpeg graphs on a dual-core machine finish no
 *  sooner together than in sequence, and the app becomes unusable meanwhile. */
let running: Promise<void> = Promise.resolve();

/**
 * Romanises the caption vocabulary for the windows that were picked.
 *
 * Sent as unique tokens rather than as running text: a 45-second clip repeats
 * most of its vocabulary, so the list is roughly a third the size, and a map is
 * reusable across every clip in the job. Chunked because the list still runs to
 * a few hundred entries on a long source.
 */
async function romanVocabulary(tokens: string[]): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  for (let i = 0; i < tokens.length; i += 180) {
    const batch = tokens.slice(i, i + 180);
    const { words } = await romanise(batch);
    for (const w of words ?? []) {
      if (w?.from && w?.to) map[w.from] = w.to;
    }
  }
  return map;
}

export function createClipJob(
  url: string,
  count = DEFAULT_COUNT,
  styleMode: ClipStyle | 'auto' = 'auto',
  raw = false,
  force = false,
  captions = true,
): ClipJob {
  const videoId = parseVideoId(url);
  if (!videoId) {
    throw new Error('That is not a YouTube link. Paste a watch, youtu.be, or /shorts URL.');
  }
  const clamped = Math.max(1, Math.min(10, Math.round(count)));

  const job: ClipJob = {
    id: newClipId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: 'queued',
    error: null,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    videoId,
    sourceTitle: '',
    channel: '',
    duration: 0,
    captionLang: '',
    count: clamped,
    styleMode,
    raw,
    captions,
    rawness: null,
    force,
    roman: {},
    candidates: [],
    log: [],
  };
  saveClip(job);

  // Queued behind whatever is already rendering, and deliberately not awaited:
  // the POST returns as soon as the folder exists, and the tab follows the SSE
  // stream from there. A 50-minute source takes minutes to fetch, which is far
  // past the point where a browser gives up on an open request.
  running = running.then(() => runClipJob(job.id)).catch(() => {});
  return job;
}

async function runClipJob(id: string): Promise<void> {
  const initial = loadClip(id);
  if (!initial) return;
  // Reassigned as stages reload it from disk; typed non-null up front so the
  // reloads inside closures don't widen it back to `ClipJob | null`.
  let job: ClipJob = initial;

  try {
    /* ------------------------------------------------------------- fetch --- */
    progress(job, 'fetching', 'Reading video details…');
    const meta = await fetchMeta(job.url);
    job.sourceTitle = meta.title;
    job.channel = meta.channel;
    job.duration = meta.duration;

    /* ----------------------------------------------------------- rawness --- */
    // Only for raw cuts, and only before anything large is downloaded.
    //
    // A raw cut exists to hand the editor clean footage, and a source that
    // already carries burned-in captions cannot do that: those pixels are part
    // of the image, so no cutting option removes them and the editor's own
    // captions land on top of someone else's. Refusing here costs six seconds
    // of sampling instead of a full download and a render.
    if (job.raw && !job.force) {
      progress(job, 'fetching', 'Checking how heavily this source was already edited…');
      let measured: Rawness | null = null;
      try {
        measured = await measureRawness(job.url);
      } catch (err) {
        // A failed measurement must not block the cut: the check is advisory,
        // and yt-dlp failing on the sample says nothing about whether the
        // footage is usable. Only a measurement that came back and said
        // "edited" refuses, which is why that decision sits outside this catch
        // rather than being thrown through it.
        progress(job, 'fetching', `Could not check the source (${message(err)}) — continuing.`);
      }

      if (measured) {
        job.rawness = measured;
        saveClip(job);
        if (measured.verdict === 'edited') {
          const pct = Math.round(measured.textFrames * 100);
          throw new Error(
            `This source is already edited — ${pct}% of sampled frames carry burned-in text, ` +
            `likely ${job.channel || 'the uploader'}'s own captions. They are part of the ` +
            'picture, so a raw cut cannot remove them. Pick a cleaner source, or clip it ' +
            'anyway if the text is a scoreboard or a screen-share rather than captions.',
          );
        }
        progress(job, 'fetching', `Source looks ${measured.verdict} — continuing.`);
      }
    }

    // Captions are the better signal — they say what the noise *was* — but
    // plenty of videos have none, and refusing to clip those was the wrong
    // answer to a solvable problem. Without them the moments come from the
    // audio instead, which finds the same laughs and applause by their shape.
    const lang = pickCaptionLang(meta.captionLangs);
    let words: Word[] = [];
    if (lang) {
      job.captionLang = lang;
      progress(job, 'fetching', `Fetching the "${lang}" caption track…`);
      try {
        words = await fetchWords(job.url, lang, clipDir(job.id));
        fs.writeFileSync(wordsFile(job.id), JSON.stringify(words));
      } catch (err) {
        progress(job, 'fetching', `Caption track unavailable (${message(err)}) — using audio.`);
        job.captionLang = '';
      }
    } else {
      progress(job, 'fetching', 'No captions on this video — moments will come from the audio.');
    }

    const source = sourceFile(job.id);
    if (fs.existsSync(source)) {
      progress(job, 'fetching', 'Source already downloaded — reusing it.');
    } else {
      const mins = Math.round(job.duration / 60);
      progress(
        job,
        'fetching',
        job.duration > LONG_SOURCE_SECONDS
          ? `Downloading ${mins} minutes of video — this is the slow part.`
          : `Downloading ${mins} minutes of video…`,
      );
      let lastReported = -5;
      await downloadSource(job.url, source, (pct) => {
        // Throttled: yt-dlp emits a progress line per chunk, and every one of
        // them would otherwise become an SSE message and a disk write.
        if (pct < lastReported + 5) return;
        lastReported = pct;
        progress(loadClip(id) ?? job, 'fetching', `Downloading… ${Math.round(pct)}%`, { pct });
      });
      job = loadClip(id) ?? job;
    }

    /* ------------------------------------------------------------ select --- */
    progress(job, 'selecting', 'Looking for the moments the room reacted to…');
    const speech = words.filter((w) => !w.w.startsWith('[')).map((w) => w.t);
    const ranked = words.length ? rankWindows(words, job.duration) : [];

    if (ranked.length) {
      const picked = pickWindows(ranked, job.count);
      job.candidates = picked.map((win, i): ClipCandidate => {
        const start = snap(win.start, speech, 'start');
        const end = snap(win.start + 45, speech, 'end');
        return {
          index: i + 1, start, end,
          score: Number(win.score.toFixed(1)),
          laughs: win.laughs,
          words: win.words,
          transcript: transcriptOf(words, start, end),
          title: null, file: null, style: 'cinematic', sourceCuts: 0,
        };
      });
    } else {
      // No captions, or none that yielded a window. The audio pass needs the
      // file, so this runs after the download rather than before it.
      progress(job, 'selecting', 'Reading the audio for reactions…');
      const moments = await findAudioMoments(source, { count: job.count });
      if (!moments.length) {
        throw new Error(
          'No usable moments were found. The picker keys on audience reaction, ' +
            'so it works on shows, podcasts and interviews rather than on ' +
            'narration or music.',
        );
      }
      job.candidates = moments.map((m, i): ClipCandidate => {
        // Centre the window a little before the reaction: the joke that caused
        // it has to be inside the clip or the laugh means nothing.
        const start = Math.max(0, m.at - 32);
        const end = Math.min(job.duration, start + 45);
        return {
          index: i + 1,
          start: Number(start.toFixed(2)),
          end: Number(end.toFixed(2)),
          score: m.score,
          laughs: 0,
          words: 0,
          transcript: '',
          title: null, file: null, style: 'cinematic', sourceCuts: 0,
        };
      });
    }
    saveClip(job);

    /* ------------------------------------------------------------ titles --- */
    if (isLlmConfigured()) {
      progress(job, 'titling', 'Writing titles…');
      try {
        const { titles } = await generateClipTitles({
          sourceTitle: job.sourceTitle,
          channel: job.channel,
          clips: job.candidates.map((c) => ({ index: c.index, transcript: c.transcript })),
        });
        for (const t of titles ?? []) {
          const target = job.candidates.find((c) => c.index === t.index);
          if (target && t.title?.trim()) target.title = t.title.trim();
        }
        saveClip(job);
      } catch (err) {
        // A missing title is a blank field the user can fill in; a failed cut
        // is a wasted download. Never let the cheap stage kill the expensive one.
        progress(job, 'titling', `Titles unavailable — ${message(err)}`);
      }
    } else {
      progress(job, 'titling', 'No model key set — clips will have no titles.');
    }

    if (job.raw) {
      progress(job, 'cutting', 'Cutting raw — no captions, no reframe.');
      for (const c of job.candidates) {
        const slug = `clip-${String(c.index).padStart(2, '0')}`;
        progress(job, 'cutting', `Cutting ${c.index} of ${job.candidates.length}…`, {
          pct: ((c.index - 1) / job.candidates.length) * 100,
        });
        await rawCut({
          source,
          start: c.start,
          end: c.end,
          outFile: clipPath(job.id, 'clips', `${slug}.mp4`),
        });
        c.file = path.join('clips', `${slug}.mp4`);
        saveClip(job);
      }
      progress(job, 'ready', `${job.candidates.length} raw clips ready.`, { done: true, pct: 100 });
      return;
    }

    /* ------------------------------------------------------------- roman --- */
    // Only worth a model call when the captions are not already Latin.
    const vocab = [
      ...new Set(
        job.candidates.flatMap((c) =>
          words
            .filter((w) => w.t >= c.start && w.t <= c.end && !w.w.startsWith('['))
            .map((w) => w.w),
        ),
      ),
    ];
    const needsRoman = vocab.some((w) => /[^\u0000-\u024F]/.test(w));
    if (needsRoman && isLlmConfigured()) {
      progress(job, 'titling', `Romanising ${vocab.length} words for the captions…`);
      try {
        job.roman = await romanVocabulary(vocab);
        saveClip(job);
      } catch (err) {
        // Captions fall back to the original script, which the Devanagari face
        // still renders — worse than romanised, far better than nothing.
        progress(job, 'titling', `Romanisation unavailable — ${message(err)}`);
      }
    }

    /* --------------------------------------------------------------- cut --- */
    const trimBottom = await hasBurnedSubtitles(source, job.duration);
    progress(
      job,
      'cutting',
      trimBottom
        ? 'This video has burned-in subtitles — cropping them out.'
        : 'Cutting…',
    );

    // Cut rates for the whole batch first: the treatments are assigned relative
    // to each other, so no clip can be styled until all of them are measured.
    progress(job, 'cutting', 'Measuring how the camera moves in each moment…');
    for (const c of job.candidates) {
      c.sourceCuts = await countCuts(source, c.start, c.end);
    }
    if (job.styleMode === 'auto') {
      const styles = assignStyles(
        job.candidates.map((c) => ({ cuts: c.sourceCuts, seconds: c.end - c.start })),
      );
      job.candidates.forEach((c, i) => (c.style = styles[i]!));
    } else {
      for (const c of job.candidates) c.style = job.styleMode;
    }
    saveClip(job);

    for (const c of job.candidates) {
      const slug = `clip-${String(c.index).padStart(2, '0')}`;

      progress(
        job,
        'cutting',
        `Cutting ${c.index} of ${job.candidates.length} — ${c.style} ` +
          `(${c.sourceCuts} camera cuts)…`,
        { pct: ((c.index - 1) / job.candidates.length) * 100 },
      );
      await cutClip({
        source,
        start: c.start,
        end: c.end,
        words,
        roman: job.roman,
        style: c.style,
        title: c.title ?? '',
        footer: job.channel,
        outFile: clipPath(job.id, 'clips', `${slug}.mp4`),
        cardsDir: clipPath(job.id, 'clips', '_cards'),
        slug,
        trimBottom,
        captions: job.captions,
      });
      c.file = path.join('clips', `${slug}.mp4`);
      saveClip(job);
    }

    progress(job, 'ready', `${job.candidates.length} Shorts ready.`, { done: true, pct: 100 });
  } catch (err) {
    const current = loadClip(id);
    if (current) progress(current, 'failed', message(err), { error: message(err), done: true });
  }
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Re-cut one candidate after its in/out points were edited in the tab. */
export async function recutOne(id: string, index: number): Promise<ClipJob> {
  const job = loadClip(id);
  if (!job) throw new Error('Clip job not found.');
  const c = job.candidates.find((x) => x.index === index);
  if (!c) throw new Error(`Clip ${index} not found.`);
  const source = sourceFile(id);
  if (!fs.existsSync(source)) throw new Error('The source video is no longer on disk.');

  const words = JSON.parse(fs.readFileSync(wordsFile(id), 'utf8')) as Word[];
  const slug = `clip-${String(index).padStart(2, '0')}`;

  await (running = running.then(async () => {
    progress(job, 'cutting', `Re-cutting clip ${index}…`);
    c.sourceCuts = await countCuts(source, c.start, c.end);
    await cutClip({
      source,
      start: c.start,
      end: c.end,
      words,
      roman: job.roman ?? {},
      style: c.style,
      title: c.title ?? '',
      footer: job.channel,
      outFile: clipPath(id, 'clips', `${slug}.mp4`),
      cardsDir: clipPath(id, 'clips', '_cards'),
      slug,
      trimBottom: await hasBurnedSubtitles(source, job.duration),
      captions: job.captions,
    });
  }));

  c.transcript = transcriptOf(words, c.start, c.end);
  c.file = path.join('clips', `${slug}.mp4`);
  progress(job, 'ready', `Clip ${index} re-cut.`, { done: true });
  return job;
}
