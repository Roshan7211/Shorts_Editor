import { VIDEO } from '../config.js';
import { METADATA_FREE, ffmpeg, pickEncoder, encoderArgs } from './run.js';

/**
 * Motion for fast-cut shorts.
 *
 * At roughly two seconds a shot, a slow gentle drift reads as a static image —
 * there simply isn't time for it to register. These moves are deliberately
 * punchier: they start with visible velocity and ease out, so the eye catches
 * movement in the first few frames of every cut.
 *
 * The source image is upscaled to a work buffer before the crop window moves,
 * which both smooths zoompan's whole-pixel stepping and hides the softness of
 * the 576px source.
 */

export type KenBurnsMove =
  | 'punchIn' | 'pullBack' | 'whipRight' | 'whipLeft' | 'riseUp' | 'dropDown';

/**
 * Deterministic rotation, so a re-render of scene N always looks the same.
 * Ordered so no two consecutive shots move the same way — repeated direction
 * across a cut is what makes a sequence feel monotonous.
 */
const MOVE_CYCLE: KenBurnsMove[] = [
  'punchIn', 'whipRight', 'pullBack', 'riseUp', 'whipLeft', 'dropDown',
];

export function moveForScene(index: number): KenBurnsMove {
  return MOVE_CYCLE[index % MOVE_CYCLE.length]!;
}

/**
 * Ease-out cubic: 1-(1-p)^3. Most of the travel happens early, which is what
 * gives each cut its snap. A linear ramp over two seconds looks mechanical.
 */
function easedProgress(totalFrames: number): string {
  const p = `(on/${Math.max(totalFrames - 1, 1)})`;
  return `(1-pow(1-${p},3))`;
}

function zoompanExpr(move: KenBurnsMove, totalFrames: number) {
  const t = easedProgress(totalFrames);

  // Bigger than the old values — at this shot length the movement has to be
  // obvious to register at all.
  const ZOOM = 0.22;
  const PAN_ZOOM = 1.18;

  const centerX = `iw/2-(iw/zoom/2)`;
  const centerY = `ih/2-(ih/zoom/2)`;

  switch (move) {
    case 'punchIn':
      return { z: `1+${ZOOM}*${t}`, x: centerX, y: centerY };
    case 'pullBack':
      return { z: `${1 + ZOOM}-${ZOOM}*${t}`, x: centerX, y: centerY };
    case 'whipRight':
      // Pan across most of the available width, not a token nudge.
      return { z: `${PAN_ZOOM}`, x: `(iw-iw/zoom)*(0.12+0.76*${t})`, y: centerY };
    case 'whipLeft':
      return { z: `${PAN_ZOOM}`, x: `(iw-iw/zoom)*(0.88-0.76*${t})`, y: centerY };
    case 'riseUp':
      return { z: `${PAN_ZOOM}`, x: centerX, y: `(ih-ih/zoom)*(0.85-0.7*${t})` };
    case 'dropDown':
      return { z: `${PAN_ZOOM}`, x: centerX, y: `(ih-ih/zoom)*(0.15+0.7*${t})` };
  }
}

/** Renders one still to a silent clip of exactly `duration` seconds. */
export async function renderKenBurnsClip(args: {
  imagePath: string;
  destPath: string;
  duration: number;
  move: KenBurnsMove;
}): Promise<string> {
  const { imagePath, destPath, duration, move } = args;
  const { width, height, fps } = VIDEO;
  const totalFrames = Math.max(Math.round(duration * fps), 2);
  const { z, x, y } = zoompanExpr(move, totalFrames);

  const encoder = await pickEncoder();

  const filter = [
    `scale=${VIDEO.workWidth}:${VIDEO.workHeight}:force_original_aspect_ratio=increase:flags=lanczos`,
    `crop=${VIDEO.workWidth}:${VIDEO.workHeight}`,
    `zoompan=z='${z}':x='${x}':y='${y}':d=1:s=${width}x${height}:fps=${fps}`,
    // Recovers edge definition lost to upscaling from the 576px source.
    'unsharp=5:5:0.6:5:5:0.0',
    'format=yuv420p',
  ].join(',');

  await ffmpeg([
    '-loop', '1',
    '-framerate', String(fps),
    '-t', String(duration),
    '-i', imagePath,
    '-vf', filter,
    '-frames:v', String(totalFrames),
    ...encoderArgs(encoder),
    '-pix_fmt', 'yuv420p',
    '-r', String(fps),
    ...METADATA_FREE,
    destPath,
  ]);

  return destPath;
}
