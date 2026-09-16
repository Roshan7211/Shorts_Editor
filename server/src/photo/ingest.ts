import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/**
 * Getting a phone photo into a state ffmpeg will read correctly.
 *
 * Two things stand between an iPhone camera roll and a filter graph:
 *
 *   - HEIC. The vendored ffmpeg has no HEIF demuxer, so those files simply
 *     fail to open. macOS ships `sips`, which decodes them, so the container
 *     is swapped before anything else looks at the file.
 *   - EXIF orientation. ffmpeg does not rotate stills to match the tag, so a
 *     photo taken in portrait decodes as a landscape lying on its side. The
 *     tag is read here and turned into the matching filter.
 */

const HEIF = new Set(['.heic', '.heif', '.hif']);

/**
 * Rewrites HEIC to JPEG in place, returning the path to read.
 *
 * Quality 1.0 — this is the archival copy every render starts from, so the
 * only compression that should ever touch it is the export at the end.
 */
export function decodeToReadable(sourcePath: string): string {
  if (!HEIF.has(path.extname(sourcePath).toLowerCase())) return sourcePath;

  const target = sourcePath.replace(/\.[^.]+$/, '') + '.jpg';
  const out = spawnSync('sips', [
    '-s', 'format', 'jpeg',
    '-s', 'formatOptions', '100',
    sourcePath, '--out', target,
  ]);

  if (out.status !== 0 || !fs.existsSync(target)) {
    throw new Error(
      'Could not decode this HEIC. Export it as JPEG from Photos and try again.',
    );
  }
  fs.rmSync(sourcePath, { force: true });
  return target;
}

/**
 * EXIF orientation, 1-8, or 1 when there is no tag to read.
 *
 * Hand-parsed rather than pulled from a library: it is one tag in the first
 * IFD, the layout has not changed since 1998, and the alternative is a
 * dependency that exists to read the other two hundred tags we ignore.
 */
export function readOrientation(file: string): number {
  let head: Buffer;
  try {
    const fd = fs.openSync(file, 'r');
    head = Buffer.alloc(Math.min(128 * 1024, fs.fstatSync(fd).size));
    fs.readSync(fd, head, 0, head.length, 0);
    fs.closeSync(fd);
  } catch {
    return 1;
  }

  if (head.readUInt16BE(0) !== 0xffd8) return 1; // not a JPEG

  // Walk the marker segments looking for APP1/Exif.
  let at = 2;
  while (at + 4 < head.length) {
    if (head[at] !== 0xff) return 1; // desynchronised; give up rather than guess
    const marker = head.readUInt16BE(at);
    const length = head.readUInt16BE(at + 2);
    // SOS (0xFFDA) begins entropy-coded data: no more metadata past this point.
    if (marker === 0xffda) return 1;
    if (marker === 0xffe1 && head.toString('ascii', at + 4, at + 10) === 'Exif\0\0') {
      return readOrientationTag(head, at + 10) ?? 1;
    }
    at += 2 + length;
  }
  return 1;
}

/** `tiff` points at the TIFF header inside the APP1 payload. */
function readOrientationTag(buf: Buffer, tiff: number): number | null {
  if (tiff + 8 > buf.length) return null;
  const byteOrder = buf.toString('ascii', tiff, tiff + 2);
  if (byteOrder !== 'II' && byteOrder !== 'MM') return null;
  const little = byteOrder === 'II';
  const u16 = (o: number) => (little ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o: number) => (little ? buf.readUInt32LE(o) : buf.readUInt32BE(o));

  const ifd0 = tiff + u32(tiff + 4);
  if (ifd0 + 2 > buf.length) return null;

  const entries = u16(ifd0);
  for (let i = 0; i < entries; i++) {
    const entry = ifd0 + 2 + i * 12;
    if (entry + 12 > buf.length) return null;
    if (u16(entry) === 0x0112) {
      // SHORT, so the value sits in the first two bytes of the value field.
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

/**
 * The filter that undoes an orientation tag, or null when there is nothing
 * to undo. ffmpeg's transpose modes: 0=ccw+flip, 1=cw, 2=ccw, 3=cw+flip.
 */
export function orientationFilter(orientation: number): string | null {
  switch (orientation) {
    case 2: return 'hflip';
    case 3: return 'hflip,vflip';
    case 4: return 'vflip';
    case 5: return 'transpose=0';
    case 6: return 'transpose=1';
    case 7: return 'transpose=3';
    case 8: return 'transpose=2';
    default: return null;
  }
}
