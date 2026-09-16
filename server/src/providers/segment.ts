import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PATHS, ROOT } from '../config.js';

/**
 * Background removal, producing a real alpha matte.
 *
 * Two cheaper approaches were tried and rejected against this image source:
 *   - chroma key: Flux lights the subject with heavy green spill, so keying the
 *     backdrop also eats the character and leaves it translucent
 *   - rembg: its dependency graph sends pip into a very long resolver backtrack
 *     on Python 3.9
 *
 * So this runs the u2netp model straight through onnxruntime — one 4.5MB file,
 * about two seconds of CPU per image.
 */

const PYTHON = path.join(PATHS.vendor, 'seg-venv', 'bin', 'python');
const SCRIPT = path.join(ROOT, 'server', 'scripts', 'segment.py');
const MODEL = path.join(PATHS.vendor, 'seg-models', 'u2netp.onnx');

export function isSegmentationAvailable(): boolean {
  return fs.existsSync(PYTHON) && fs.existsSync(MODEL) && fs.existsSync(SCRIPT);
}

/** Cuts the character out of a still, writing an RGBA PNG. */
export function removeBackground(sourcePath: string, destPath: string): Promise<string> {
  if (!isSegmentationAvailable()) {
    return Promise.reject(
      new Error('Segmentation is not installed. Run: npm run doctor for setup steps.'),
    );
  }

  return new Promise((resolve, reject) => {
    const child = spawn(PYTHON, [SCRIPT, MODEL, sourcePath, destPath]);
    let stderr = '';
    child.stderr.on('data', (d) => (stderr += String(d)));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(`Segmentation failed (${code}): ${stderr.slice(-400)}`));
      }
      if (!fs.existsSync(destPath)) return reject(new Error('Segmentation produced no output.'));
      resolve(destPath);
    });
  });
}
