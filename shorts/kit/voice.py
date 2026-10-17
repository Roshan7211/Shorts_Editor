"""The narration of a Short, read by Kokoro (Apache-2.0), and when each caption is spoken.

Reads one JSON object on stdin:
  {"model": ..., "voices": ..., "espeak": ..., "voice": "af_heart", "speed": 1.05, "dir": "/abs/voice",
   "lines": [["Why can't", "just any key", "open your door?"], ...]}

Each line is read in one breath, as line-N.wav (24kHz) in `dir`, and is given
as the captions it will be shown in. Prints {"lines": [{"duration": 2.4,
"captions": [[0.0, 0.52], [0.52, 1.3], ...]}]}: the seconds, from the start
of its line, between which each caption is spoken.

This export of the model does not say when it speaks each sound, so the times
are found by ear: every caption is also read on its own, the readings are
laid end to end, and that is lined up with the real line by how they sound
(dynamic time warping over their spectra). Where one caption ends in the
laid-out reading is where it ends in the line.
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import EspeakConfig, Kokoro
from scipy.signal import stft

HOP = 0.01


def spectra(audio, rate):
    """How the sound is spread over 40 bands, every hundredth of a second, with how that is changing."""
    _, _, z = stft(audio, fs=rate, nperseg=int(0.025 * rate), noverlap=int(0.025 * rate) - int(HOP * rate), boundary=None, padded=False)
    power = np.abs(z) ** 2
    freqs = np.linspace(0, rate / 2, power.shape[0])
    mel = lambda f: 2595 * np.log10(1 + f / 700)
    edges = 700 * (10 ** (np.linspace(mel(80), mel(7600), 42) / 2595) - 1)
    bank = np.stack([np.clip(np.minimum((freqs - lo) / (mid - lo), (hi - freqs) / (hi - mid)), 0, None) for lo, mid, hi in zip(edges, edges[1:], edges[2:])])
    feat = np.log(bank @ power + 1e-8).T
    feat = (feat - feat.mean(axis=0)) / (feat.std(axis=0) + 1e-6)
    return np.hstack([feat, np.gradient(feat, axis=0) * 2])


def warp(a, b):
    """For each frame of `a`, the frame of `b` it lines up with."""
    cost = np.sqrt(((a[:, None, :] - b[None, :, :]) ** 2).sum(axis=2))
    n, m = cost.shape
    total = np.full((n + 1, m + 1), np.inf)
    total[0, 0] = 0
    for i in range(1, n + 1):
        row, above = total[i], total[i - 1]
        for j in range(1, m + 1):
            row[j] = cost[i - 1, j - 1] + min(above[j - 1], above[j], row[j - 1])
    i, j, pairs = n, m, []
    while i > 0 and j > 0:
        pairs.append((i - 1, j - 1))
        step = int(np.argmin([total[i - 1, j - 1], total[i - 1, j], total[i, j - 1]]))
        i, j = (i - 1, j - 1) if step == 0 else (i - 1, j) if step == 1 else (i, j - 1)
    match = np.zeros(n)
    count = np.zeros(n)
    for x, y in pairs:
        match[x] += y
        count[x] += 1
    return match / np.maximum(1, count)


def main():
    req = json.load(sys.stdin)
    kokoro = Kokoro(req['model'], req['voices'], espeak_config=EspeakConfig(data_path=req['espeak']))
    say = lambda text: kokoro.create(text, voice=req['voice'], speed=float(req.get('speed', 1.0)), lang=req.get('lang', 'en-us'))
    os.makedirs(req['dir'], exist_ok=True)
    out = []
    for n, captions in enumerate(req['lines']):
        line, rate = say(' '.join(captions))
        sf.write(os.path.join(req['dir'], f'line-{n + 1}.wav'), line, rate)
        seconds = len(line) / rate
        parts = [say(c)[0] for c in captions]
        ends = np.cumsum([len(p) for p in parts]) / rate
        match = warp(spectra(np.concatenate(parts), rate), spectra(line, rate))
        at = [0.0] + [float(match[min(len(match) - 1, int(e / HOP))]) * HOP + 0.0125 for e in ends[:-1]] + [seconds]
        at = np.maximum.accumulate(at)
        out.append({'duration': round(seconds, 3), 'captions': [[round(float(a), 3), round(float(b), 3)] for a, b in zip(at, at[1:])]})
        print(f'  line {n + 1}: {seconds:.2f}s', file=sys.stderr)
    json.dump({'lines': out}, sys.stdout)


if __name__ == '__main__':
    main()
