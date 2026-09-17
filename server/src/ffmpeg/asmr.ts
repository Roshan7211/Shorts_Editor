import { VIDEO } from '../config.js';
import { METADATA_FREE, ffmpeg, ffprobe, pickEncoder, encoderArgs, probeDuration } from './run.js';

/**
 * Ingest and assembly for Google Flow ASMR clips.
 *
 * Deliberately separate from `assemble.ts`, which builds a narrated cartoon:
 * that path concatenates video against an independent narration track, burns
 * captions, ducks music under a voice, and applies the channel's colour grade.
 * Every one of those is wrong here. ASMR keeps the sound the clip came with,
 * has no captions and no voice to duck, and wants the footage left looking like
 * real photography rather than pushed through a stylised grade.
 *
 * What this module cares about instead is the seam. Two independently generated
 * clips joined with a hard cut produce an audible click and a visible jump, and
 * ASMR is watched in headphones by people who will hear it.
 */

/** How long the video and audio crossfades run at every join, in seconds. */
export const SEAM_SECONDS = 0.4;

/**
 * Integrated loudness target.
 *
 * -18 LUFS, not the -14 that music-led Shorts are mastered to. ASMR lives on
 * its dynamics: pushing a whisper-quiet trigger up to a music target flattens
 * the very contrast between silence and sound that the format is about, and
 * the compression needed to get there pumps audibly on quiet material.
 */
const LUFS_TARGET = -18;

export async function hasAudioStream(file: string): Promise<boolean> {
  const out = await ffprobe([
    '-v', 'error',
    '-select_streams', 'a:0',
    '-show_entries', 'stream=codec_type',
    '-of', 'default=nw=1:nk=1',
    file,
  ]).catch(() => '');
  return out.trim() === 'audio';
}

/**
 * Normalise a clip downloaded from Flow into the canonical container.
 *
 * Two departures from `normalizeClip` in the clip provider, both deliberate:
 *
 * - Audio is kept, not stripped. Veo's native sound *is* the ASMR — the taps,
 *   crinkles and pours are the entire point of the video, and re-creating them
 *   from a library would never match the picture.
 * - The clip is not retimed to a target length. That path slows short clips to
 *   fill their slot, which is harmless on a silent Ken Burns pan and ruinous
 *   here: stretching audio by even 20% drops the pitch and turns a crisp tap
 *   into an underwater thud. The clip's own length is taken as the truth and
 *   the finished video is however long the clips add up to.
 *
 * A silent drop gets a silent track added rather than being left bare, so the
 * assembly filter graph can assume every input has audio.
 */
export async function ingestFlowClip(args: {
  sourcePath: string;
  destPath: string;
}): Promise<{ path: string; duration: number; hasAudio: boolean }> {
  const { sourcePath, destPath } = args;
  const { width, height, fps } = VIDEO;

  const withAudio = await hasAudioStream(sourcePath);
  const encoder = await pickEncoder();

  const videoFilters = [
    // Flow can hand back 16:9. Cover the vertical frame and crop the overflow —
    // letterboxing a Short wastes the only screen real estate it has.
    `scale=${width}:${height}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
    `fps=${fps}`,
    'format=yuv420p',
  ];

  const args_: string[] = ['-i', sourcePath];
  if (!withAudio) args_.push('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo');

  await ffmpeg([
    ...args_,
    '-map', '0:v:0',
    '-map', withAudio ? '0:a:0' : '1:a:0',
    '-vf', videoFilters.join(','),
    '-af', 'aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo',
    ...encoderArgs(encoder),
    '-c:a', 'aac',
    '-b:a', '192k',
    // Bound the audio to the picture — the silent filler source is infinite.
    '-shortest',
    '-movflags', '+faststart',
    ...METADATA_FREE,
    destPath,
  ]);

  return { path: destPath, duration: await probeDuration(destPath), hasAudio: withAudio };
}

/**
 * Grab the final frame of a clip, to hand to Flow as the next shot's start frame.
 *
 * This is the strongest of the three continuity mechanisms and the only one
 * that carries pixels rather than words: shot 2 begins from the literal image
 * shot 1 ended on, so the subject, its position, and the light are inherited
 * instead of re-described and re-guessed.
 *
 * Seeking from the end (`-sseof`) rather than computing a timestamp avoids an
 * off-by-one-frame black or half-decoded final frame on variable-rate input.
 */
export async function extractLastFrame(args: {
  clipPath: string;
  destPath: string;
}): Promise<string> {
  await ffmpeg([
    '-sseof', '-0.2',
    '-i', args.clipPath,
    '-update', '1',
    '-frames:v', '1',
    '-q:v', '2',
    args.destPath,
  ]);
  return args.destPath;
}

/**
 * Builds the join chain for N clips.
 *
 * `xfade`/`acrossfade` take two inputs at a time, so an N-clip join is a
 * left-fold. A seam of 0 means a hard cut: the pictures are concatenated with
 * no blend, but the audio still gets a very short fade, because splicing two
 * separately generated room tones at a sample boundary produces an audible
 * click that headphone listeners hear immediately.
 */
function joinChain(durations: number[], seams: number[]): { filters: string[]; duration: number } {
  const filters: string[] = [];
  let vLabel = '[0:v]';
  let aLabel = '[0:a]';
  let running = durations[0]!;

  for (let i = 1; i < durations.length; i++) {
    const v = `[v${i}]`;
    const a = `[a${i}]`;
    const seam = Math.max(0, seams[i - 1] ?? 0);
    // Even a hard cut needs the audio de-clicked; 24ms is below perception as a
    // fade but long enough to kill the discontinuity.
    const audioSeam = seam > 0 ? seam : 0.024;
    const offset = Math.max(0, running - seam);

    if (seam > 0) {
      filters.push(
        `${vLabel}[${i}:v]xfade=transition=fade:duration=${seam}:offset=${offset.toFixed(3)}${v}`,
      );
    } else {
      filters.push(`${vLabel}[${i}:v]concat=n=2:v=1:a=0${v}`);
    }

    filters.push(
      // qsin is the equal-power curve: a linear fade dips the room tone audibly
      // at every join, which on quiet material reads as a dropout.
      `${aLabel}[${i}:a]acrossfade=d=${audioSeam}:c1=qsin:c2=qsin${a}`,
    );

    vLabel = v;
    aLabel = a;
    running = running + durations[i]! - seam;
  }

  return { filters, duration: running };
}

export async function assembleAsmr(args: {
  clipPaths: string[];
  durations: number[];
  /**
   * Blend length at each join, one per gap (so `clipPaths.length - 1` entries).
   * 0 is a hard cut, which is the normal case — a film is made of cuts, and
   * dissolving every one of them is what makes a montage look like a slideshow.
   * Defaults to a hard cut everywhere when omitted.
   */
  seams?: number[];
  destPath: string;
  /**
   * Level of the synthesised room-tone bed, 0-1. Not music — a heavily
   * low-passed noise floor sitting under everything, which masks the level
   * mismatch between separately generated clips and stops the joins sounding
   * like the recording stopped. Set 0 to omit it entirely.
   */
  bedLevel?: number;
}): Promise<{ path: string; duration: number }> {
  const { clipPaths, durations, destPath, seams, bedLevel = 0.02 } = args;

  if (!clipPaths.length) throw new Error('Nothing to assemble — no clips have been added yet.');

  const inputs = clipPaths.flatMap((p) => ['-i', p]);
  const filters: string[] = [];

  let videoOut: string;
  let audioOut: string;
  let duration: number;

  if (clipPaths.length === 1) {
    // Nothing to join. Still relabelled so the map arguments below are uniform.
    filters.push('[0:v]null[vout]', '[0:a]anull[amix]');
    videoOut = '[vout]';
    audioOut = '[amix]';
    duration = durations[0]!;
  } else {
    const chain = joinChain(durations, seams ?? durations.slice(1).map(() => 0));
    filters.push(...chain.filters);
    videoOut = `[v${clipPaths.length - 1}]`;
    audioOut = `[a${clipPaths.length - 1}]`;
    duration = chain.duration;
  }

  let finalAudio = audioOut;

  if (bedLevel > 0) {
    const bedIndex = clipPaths.length;
    inputs.push(
      '-f', 'lavfi',
      '-i', `anoisesrc=color=pink:r=48000:amplitude=${bedLevel.toFixed(4)}`,
    );
    filters.push(
      // Lowpassed hard so it reads as room rumble rather than tape hiss, which
      // is the difference between "a quiet room" and "a bad microphone".
      `[${bedIndex}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,` +
        `lowpass=f=900,volume=1.0[bed]`,
      `${audioOut}[bed]amix=inputs=2:duration=first:normalize=0[bedded]`,
    );
    finalAudio = '[bedded]';
  }

  // Loudness last, so it measures the finished mix rather than the clips alone.
  filters.push(
    `${finalAudio}loudnorm=I=${LUFS_TARGET}:TP=-1.5:LRA=11[aout]`,
  );

  const encoder = await pickEncoder();

  await ffmpeg([
    ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', videoOut,
    '-map', '[aout]',
    ...encoderArgs(encoder, 'final'),
    '-r', String(VIDEO.fps),
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    // The bed source is infinite; the picture defines the length.
    '-t', duration.toFixed(3),
    '-movflags', '+faststart',
    ...METADATA_FREE,
    destPath,
  ]);

  return { path: destPath, duration };
}
