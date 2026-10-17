"""The sound of the donut tower: no music, no voice, only what is seen.

Reads one JSON object on stdin:
  {"out": "/abs/sound.wav", "loops": 1,
   "events": {"duration": 18,
              "touches": [{"t": 0.8, "level": 0, "size": 1}],     a bubble settles
              "pops":    [{"t": 1.3, "level": 0, "size": 1}],     it bursts
              "lands":   [{"t": 1.5, "level": 0, "weight": 1}],   what was in it lands
              "ticks":   [{"t": 2.1, "pan": -0.3, "level": 0}],   one sprinkle lands
              "inflate": {"start": 14.7, "end": 15.7},            the big bubble grows
              "lift":    {"start": 16.0, "end": 17.5}}}           and carries the tower off

Everything is synthesised, so there is nothing to license and nothing for
Content ID to match. Each sound is built from what makes the real one: a pop
is a click and a short falling ring; anything wet is a handful of rising
"drop" blips, which is what air closing in water sounds like; a soft landing
is a thud under filtered noise. The pitch climbs a step with every donut, so
the stack is heard growing as well as seen.

The piece loops: whatever rings past the end is folded back onto the start.
"""
import json
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
rng = np.random.default_rng(20261012)


def axis(sec):
    return np.arange(int(sec * SR)) / SR


def band(sig, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), sig)


def low(sig, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), sig)


def high(sig, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), sig)


def tone(freq):
    """A sine whose pitch follows `freq`, sample by sample."""
    return np.sin(2 * np.pi * np.cumsum(freq) / SR)


def fade_in(sig, sec):
    n = min(len(sig), int(sec * SR))
    sig[:n] *= np.linspace(0, 1, n)
    return sig


def drop(f, dur=0.05, rise=0.35):
    """One water drop: a short sine that rises as it dies."""
    t = axis(dur)
    return fade_in(tone(f * (1 + rise * t / dur)) * np.exp(-t / (dur * 0.22)), 0.001)


def put(dst, sig, at, gain=1.0, pan=0.0):
    """Adds a mono sound to the stereo mix at `at` seconds, placed left to right by `pan`."""
    i = int(max(0.0, at) * SR)
    if i >= len(dst):
        return
    j = min(len(dst), i + len(sig))
    a = (np.clip(pan, -1, 1) * 0.4 + 1) * np.pi / 4
    dst[i:j, 0] += sig[: j - i] * gain * np.cos(a) * 1.414
    dst[i:j, 1] += sig[: j - i] * gain * np.sin(a) * 1.414


def step(level):
    """A whole tone up for each donut on the stack."""
    return 2 ** (level * 2 / 12)


def pop(size, level):
    """A bubble bursting: the click of the skin, a short ring falling in pitch, and spray."""
    t = axis(0.32)
    f0 = 560 / size * step(level)
    ring = tone(f0 * (1 + 1.7 * np.exp(-t / 0.004))) * np.exp(-t / 0.02)
    click = high(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.0014) * 0.9
    air = band(rng.standard_normal(len(t)), 1400, 6500) * np.exp(-t / 0.013) * 0.4
    out = ring + click + air
    for _ in range(7):
        d = drop(rng.uniform(1500, 3600) / size, rng.uniform(0.02, 0.04))
        i = int(rng.uniform(0.03, 0.24) * SR)
        out[i : i + len(d)] += d[: len(out) - i] * rng.uniform(0.07, 0.16)
    return out


def touch(size, level):
    """A bubble settling on the stack: a soft rubbery boop."""
    t = axis(0.22)
    f0 = 250 / size * step(level)
    body = tone(f0 * (1 - 0.3 * t / 0.22)) * np.exp(-t / 0.06)
    skin = band(rng.standard_normal(len(t)), 500, 1600) * np.exp(-t / 0.03) * 0.12
    return fade_in(body + skin, 0.006)


def land(weight, level):
    """Something soft landing: a thud, the wet squish of glaze, and the wobble dying away."""
    t = axis(0.7)
    thud = tone(96 - 44 * np.minimum(1, t / 0.12)) * np.exp(-t / 0.08)
    squish = low(rng.standard_normal(len(t)), 1100) * np.exp(-t / 0.045) * (1 - np.exp(-t / 0.004)) * 0.55
    wobble = tone(np.full(len(t), 132 * step(level) ** 0.5)) * (0.5 + 0.5 * np.sin(2 * np.pi * 6.4 * t)) * np.exp(-t / 0.2) * 0.22
    out = thud + squish + wobble
    for k in range(5):
        d = drop(rng.uniform(280, 720) * step(level), rng.uniform(0.035, 0.07), rise=0.5)
        i = int((0.012 + k * rng.uniform(0.018, 0.03)) * SR)
        out[i : i + len(d)] += d[: len(out) - i] * rng.uniform(0.2, 0.36)
    if weight < 1:
        # The cherry: small and firm, so more knock than squish.
        knock = tone(430 * (1 - 0.3 * np.minimum(1, t / 0.05))) * np.exp(-t / 0.03)
        out = out * 0.45 + knock * 0.7
    return out


def tick(level):
    """One sprinkle landing on glaze: a grain of sugar, barely there."""
    t = axis(0.02)
    f = rng.uniform(3200, 7800)
    grain = band(rng.standard_normal(len(t)), f * 0.7, min(f * 1.5, 20000)) * np.exp(-t / 0.0028)
    ping = tone(np.full(len(t), f * step(level) ** 0.25)) * np.exp(-t / 0.0022) * 0.5
    return fade_in(grain + ping, 0.0004)


def inflate(sec):
    """The big bubble growing: a low rubbery tone rising, with breath in it."""
    t = axis(sec + 0.5)
    p = np.minimum(1, t / sec)
    swell = np.sin(np.pi * np.minimum(1, t / (sec + 0.5))) ** 1.3
    body = tone(88 + 150 * p ** 1.6 + 5 * np.sin(2 * np.pi * 7 * t)) * swell
    breath = band(rng.standard_normal(len(t)), 350, 1500) * swell * 0.22
    return body * 0.8 + breath


def lift(sec):
    """The tower carried off: a soft rush of air, and a string of drops climbing after it."""
    t = axis(sec + 0.4)
    swell = np.sin(np.pi * np.minimum(1, t / (sec + 0.4))) ** 1.5
    rush = band(rng.standard_normal(len(t)), 300, 2600) * swell * 0.3
    out = rush
    for k in range(12):
        p = k / 11
        d = drop(480 * 2 ** (p * 1.7), 0.06, rise=0.45)
        i = int((0.08 + p ** 0.8 * sec * 0.86) * SR)
        out[i : i + len(d)] += d[: len(out) - i] * (0.42 - 0.2 * p)
    return out


def room(length=0.42):
    """A small soft room, a little different in each ear, so nothing sounds pasted on."""
    t = axis(length)
    ir = np.stack([low(high(rng.standard_normal(len(t)), 250), 5200) * np.exp(-t / 0.085) for _ in range(2)], axis=1)
    ir[: int(0.006 * SR)] = 0
    return ir / np.sqrt((ir**2).sum(axis=0))


def main():
    job = json.load(sys.stdin)
    ev = job["events"]
    loop = float(ev["duration"])
    n = int(loop * SR)
    tail = 2 * SR
    mix = np.zeros((n + tail, 2))

    for e in ev["touches"]:
        put(mix, touch(e["size"], e["level"]), e["t"], 0.45)
    for e in ev["pops"]:
        put(mix, pop(e["size"], e["level"]), e["t"], 0.85 * e["size"] ** 0.5)
    for e in ev["lands"]:
        put(mix, land(e["weight"], e["level"]), e["t"], 0.8)
    for e in ev["ticks"]:
        put(mix, tick(e["level"]), e["t"], rng.uniform(0.2, 0.42), e["pan"])
    put(mix, inflate(ev["inflate"]["end"] - ev["inflate"]["start"]), ev["inflate"]["start"], 0.2)
    put(mix, lift(ev["lift"]["end"] - ev["lift"]["start"]), ev["lift"]["start"], 0.4)

    ir = room()
    wet = np.stack([fftconvolve(mix[:, c], ir[:, c])[: len(mix)] for c in range(2)], axis=1)
    mix = mix + wet * 0.16

    # What rings past the end belongs at the start: the Short loops.
    mix[:tail] += mix[n:]
    mix = mix[:n]

    # Air, so the quiet between sounds is a room and not a muted speaker.
    air = np.stack([low(rng.standard_normal(n + SR), 420) for _ in range(2)], axis=1)
    seam = np.linspace(0, 1, SR)[:, None]
    air[:SR] = air[:SR] * seam + air[n:] * (1 - seam)
    mix += air[:n] / np.abs(air[:n]).max() * 0.006

    # Headroom for the AAC encoder, which overshoots a limited peak by a decibel or two.
    mix = np.tanh(mix / np.abs(mix).max() * 2.2) / np.tanh(2.2) * 0.7
    sf.write(job["out"], np.tile(mix, (int(job.get("loops", 1)), 1)), SR, subtype="PCM_16")


main()
