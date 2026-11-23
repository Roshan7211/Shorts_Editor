"""Shortens the long silences inside a Short's recorded lines, so nothing drags: any pause over `longest` seconds
becomes `longest`, and every caption time after it moves up to match.
python tighten.py <voice dir> <voice.js> [longest=0.32]   (run with vendor/voice-venv's python)"""
import json, re, sys
import numpy as np
import soundfile as sf

voice_dir, voice_js = sys.argv[1], sys.argv[2]
longest = float(sys.argv[3]) if len(sys.argv) > 3 else 0.32
text = open(voice_js).read()
head, body = text.split('export const VOICE = ', 1)
lines = json.loads(body.rstrip().rstrip(';'))
saved = 0.0
for n, line in enumerate(lines):
    path = f'{voice_dir}/line-{n + 1}.wav'
    audio, sr = sf.read(path, dtype='float32')
    env = np.sqrt(np.convolve(audio ** 2, np.ones(int(sr * 0.02)) / int(sr * 0.02), 'same'))
    quiet = env < 0.02 * env.max()
    # Runs of quiet, not counting the start and the end of the line.
    edges = np.flatnonzero(np.diff(np.r_[0, quiet.astype(int), 0]))
    runs = [(a, b) for a, b in zip(edges[::2], edges[1::2]) if a > 0 and b < len(audio) and (b - a) / sr > longest]
    if not runs:
        continue
    keep, cuts, at = [], [], 0
    for a, b in runs:
        mid = (a + b) // 2
        half = int(longest * sr / 2)
        keep.append(audio[at:a + half]); cuts.append(((a + half) / sr, (b - half) / sr)); at = b - half
    keep.append(audio[at:])
    out = np.concatenate(keep)
    move = lambda t: t - sum(max(0.0, min(t, e) - s) for s, e in cuts)
    line['captions'] = [[round(move(a), 3), round(move(b), 3)] for a, b in line['captions']]
    cut = len(audio) / sr - len(out) / sr
    line['duration'] = round(len(out) / sr, 3)
    sf.write(path, out, sr)
    saved += cut
    print(f'  line {n + 1}: {len(runs)} pause(s) shortened, {cut:.2f}s saved')
open(voice_js, 'w').write(head + 'export const VOICE = ' + json.dumps(lines, indent=1) + ';\n')
print(f'{saved:.2f}s of dead air taken out')
