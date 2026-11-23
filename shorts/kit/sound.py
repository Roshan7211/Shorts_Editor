"""The sound of a Short, made from the moments its scene reports.

Reads one JSON object on stdin:
  {"out": "/abs/sound.wav", "duration": 18, "loop": true,
   "events": [{"t": 1.3, "kind": "mallet", "pitch": 523.2, "gain": 0.6, "pan": -0.3}, ...],
   "voice": [{"t": 0.3, "file": "/abs/line-1.wav"}, ...], "bed": "/abs/music.wav"}

A narrated Short gives `voice`, and may give a `bed` of music. Then the voice
is the mix: the sounds sit under it, the music under them and lower still
while someone is speaking, and the whole is set to the loudness YouTube plays
at (-14 LUFS), so it is neither turned down nor left quiet. What was measured
is printed, to be read before the picture is rendered.

Kinds, each built from what makes the real sound:
  mallet   a wooden bar struck: `pitch` in Hz, rings longer the lower it is
  clack    hard plastic on something hard: a die, a counter
  glass    a marble on glass or on another marble
  thud     something landing on wood
  pop      a bubble bursting (`pitch` is its size: 1 is ordinary)
  tick     a grain: the smallest sound here
  click    a small metal part snapping home: a pin, a latch (`pitch` 1 is ordinary)
  scrape   metal drawn along metal: a key going in; `dur` seconds
  crowd    many people talking at once, far off; `dur` seconds
  boing    a spring let go: for a comic wobble (`pitch` 1 is ordinary)
  trombone the sad trombone, wah-wah-wah-waaah, for a failure (`pitch` 1 starts on B flat)
  kaching  a till ringing up: money spent
  slap     something flat slapped down: a sticker, a stamp
  creak    big metal groaning as it moves; `dur` seconds
  snip     scissors closing: a ribbon cut
  engine   an old petrol car idling or pulling away; `dur` seconds, `pitch` 1 idles, 2 revs
  honk     a little car horn, two notes at once
  rustle   paper handled: a page, a card, a cut-out moved
  chime    a clear bell, for the one moment that matters (a win, a finish)
  whoosh   air moving; `dur` seconds
  roll     a marble rolling; `dur` seconds, louder with `gain`
  jet      compressed air blasting out of a nozzle (a cold-gas thruster): a hard hiss with a thump; `dur` seconds
  whine    an electric motor spinning up; `dur` seconds, `pitch` 1 is a car's
  fan      a fan running: a whir with its blade note; `dur` seconds, `pitch` 1 is ordinary
  squeal   tyres spinning on concrete; `dur` seconds
  deflate  a balloon let go: the rude raspberry as it flies off; `dur` seconds

Everything is synthesised, so there is nothing to license and nothing for
Content ID to match. With "loop", whatever rings past the end is folded back
onto the start, so the Short repeats without a seam in the sound either.
"""
import json
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 48000
rng = np.random.default_rng(20261012)


def axis(sec):
    return np.arange(max(1, int(sec * SR))) / SR


def band(sig, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, SR * 0.45)], btype="band", fs=SR, output="sos"), sig)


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


def mallet(e):
    f = float(e.get("pitch", 440))
    ring = float(np.clip(0.2 * (260 / f) ** 0.6, 0.04, 0.22))
    t = axis(ring * 5)
    bar = np.sin(2 * np.pi * f * t) * np.exp(-t / ring) + 0.28 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t / (ring * 0.22))
    knock = band(rng.standard_normal(len(t)), 900, 5000) * np.exp(-t / 0.004) * 0.35
    return fade_in(bar + knock, 0.001)


def clack(e):
    t = axis(0.09)
    f = rng.uniform(1900, 3400) * float(e.get("pitch", 1))
    shell = band(rng.standard_normal(len(t)), f * 0.6, f * 1.7) * np.exp(-t / 0.006)
    body = np.sin(2 * np.pi * f * 0.21 * t) * np.exp(-t / 0.014) * 0.6
    return fade_in(shell + body, 0.0005)


def glass(e):
    t = axis(0.2)
    f = rng.uniform(2300, 4200) * float(e.get("pitch", 1))
    ring = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.03) + 0.5 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t / 0.012)
    tap = high(rng.standard_normal(len(t)), 3000) * np.exp(-t / 0.0015) * 0.5
    return fade_in(ring + tap, 0.0004)


def thud(e):
    t = axis(0.3)
    f = 110 * float(e.get("pitch", 1))
    body = tone(f * (1 - 0.35 * np.minimum(1, t / 0.08))) * np.exp(-t / 0.06)
    return fade_in(body + low(rng.standard_normal(len(t)), 900) * np.exp(-t / 0.02) * 0.4, 0.002)


def pop(e):
    size = float(e.get("pitch", 1))
    t = axis(0.12)
    ring = tone(560 / size * (1 + 1.7 * np.exp(-t / 0.004))) * np.exp(-t / 0.02)
    return ring + high(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.0014) * 0.9


def tick(e):
    t = axis(0.02)
    f = rng.uniform(3200, 7800)
    return fade_in(band(rng.standard_normal(len(t)), f * 0.7, f * 1.5) * np.exp(-t / 0.0028), 0.0004)


def click(e):
    t = axis(0.11)
    f = rng.uniform(3000, 3600) * float(e.get("pitch", 1))
    ring = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d) for k, a, d in [(1, 1, 0.016), (1.83, 0.5, 0.009), (2.9, 0.3, 0.005)])
    snap = high(rng.standard_normal(len(t)), 2200) * np.exp(-t / 0.0012) * 0.8
    seat = np.sin(2 * np.pi * f * 0.11 * t) * np.exp(-t / 0.012) * 0.5
    return fade_in(ring + snap + seat, 0.0004)


def scrape(e):
    t = axis(float(e.get("dur", 0.5)))
    edge = np.minimum(1, np.minimum(t / 0.03, (t[-1] - t) / 0.06))
    # Teeth over a ward: the hiss comes in grains, quicker as it goes.
    grain = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(38 + 30 * t / t[-1]) / SR) ** 2
    return (band(rng.standard_normal(len(t)), 2400, 7500) + 0.5 * band(rng.standard_normal(len(t)), 700, 1600)) * grain * edge


def crowd(e):
    t = axis(float(e.get("dur", 2)))
    out = np.zeros(len(t))
    # A dozen voices, each a run of syllables: noise shaped like speech, rising and falling a few times a second.
    for _ in range(12):
        rate = rng.uniform(3.5, 6)
        syll = np.clip(np.sin(2 * np.pi * rate * t + rng.uniform(0, 6)) + rng.uniform(-0.2, 0.5), 0, None) ** 1.5
        syll = low(syll, 12)
        f = rng.uniform(380, 900)
        out += band(rng.standard_normal(len(t)), f, f * 2.6) * syll * rng.uniform(0.5, 1)
    edge = np.minimum(1, np.minimum(t / 0.4, (t[-1] - t) / 0.4))
    return low(out, 3200) * edge


def boing(e):
    t = axis(0.9)
    f = 150 * float(e.get("pitch", 1)) * (1 + 0.45 * np.sin(2 * np.pi * 7.5 * t) * np.exp(-t / 0.35))
    body = tone(f) + 0.35 * tone(f * 2.01)
    return fade_in(body * np.exp(-t / 0.32), 0.002)


def trombone(e):
    base = 233.08 * float(e.get("pitch", 1))
    notes = [(0, 0.42), (-1, 0.42), (-2, 0.42), (-3, 1.35)]
    parts = []
    for k, (semi, dur) in enumerate(notes):
        t = axis(dur)
        # A pitch for every sample, as `tone` takes it: held, or with a wobble on the last note.
        f = base * 2 ** (semi / 12) * (1 + 0.012 * np.sin(2 * np.pi * 5.5 * t) * np.minimum(1, t / 0.3) * (k == 3))
        saw = sum(tone(f * h) / h for h in range(1, 14))
        # The wah: a mute opened and closed over each note, slower on the last.
        opening = np.sin(np.pi * np.minimum(1, t / (dur * (0.6 if k < 3 else 0.35)))) if k < 3 else 0.55 + 0.45 * np.sin(2 * np.pi * 2.2 * t)
        y = np.zeros(len(t))
        for lo_cut in (500, 900, 1500, 2300):
            y += low(saw, lo_cut) * np.clip(opening * 4 - (lo_cut / 700), 0, 1)
        env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
        parts.append(y * env * 0.5)
    return np.concatenate(parts)


def kaching(e):
    t = axis(1.2)
    bell = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(2093, 1, 0.5), (2637, 0.7, 0.4), (3136, 0.4, 0.3), (4186, 0.2, 0.2)])
    drawer = band(rng.standard_normal(len(t)), 200, 1600) * np.exp(-((t - 0.12) / 0.04) ** 2) * 0.8
    coins = np.zeros(len(t))
    for k in range(6):
        at = int((0.16 + k * 0.035 + rng.uniform(0, 0.02)) * SR)
        f = rng.uniform(4000, 6500)
        n = int(0.06 * SR)
        coins[at : at + n] += np.sin(2 * np.pi * f * t[:n]) * np.exp(-t[:n] / 0.015) * 0.4
    return fade_in(bell * 0.6 + drawer + coins, 0.001)


def slap(e):
    t = axis(0.18)
    smack = band(rng.standard_normal(len(t)), 500, 7000) * np.exp(-t / 0.012)
    body = np.sin(2 * np.pi * 140 * t) * np.exp(-t / 0.04) * 0.8
    return fade_in(smack + body, 0.0004)


def creak(e):
    t = axis(float(e.get("dur", 0.8)))
    # Stick and slip: a train of little catches, uneven, a few dozen a second.
    rate = 34 * float(e.get("pitch", 1)) * (1 + 0.25 * np.sin(2 * np.pi * 1.3 * t + rng.uniform(0, 6)))
    phase = np.cumsum(rate) / SR
    catches = (np.diff(np.floor(phase), prepend=0) > 0).astype(float) * rng.uniform(0.4, 1, len(t))
    ring = np.exp(-axis(0.02) / 0.004)
    y = band(np.convolve(catches, ring)[: len(t)], 220, 1800, 2) + 0.4 * band(np.convolve(catches, ring)[: len(t)], 90, 240)
    swell = np.sin(np.pi * np.clip(t / t[-1], 0, 1)) ** 0.8
    return y * swell


def snip(e):
    out = np.zeros(int(0.14 * SR))
    for at, f in [(0.0, 5200), (0.06, 4300)]:
        t = axis(0.05)
        i = int(at * SR)
        out[i : i + len(t)] += band(rng.standard_normal(len(t)), f * 0.7, f * 1.4) * np.exp(-t / 0.006)
    return out


def engine(e):
    t = axis(float(e.get("dur", 1.5)))
    rev = float(e.get("pitch", 1))
    # Firing pulses of a four-cylinder at tickover, rising if it revs; a muffled, throaty note.
    rate = 22 * rev * (1 + 0.6 * (rev > 1) * np.minimum(1, t / max(0.3, t[-1])))
    phase = np.cumsum(rate) / SR
    pulses = np.maximum(0, np.sin(2 * np.pi * phase)) ** 6 * (0.8 + 0.4 * rng.random(len(t)))
    body = low(pulses, 260 * rev) + 0.3 * band(rng.standard_normal(len(t)), 120, 700) * np.maximum(0, np.sin(2 * np.pi * phase))
    edge = np.minimum(1, np.minimum(t / 0.15, (t[-1] - t) / 0.25))
    return body * edge


def honk(e):
    t = axis(float(e.get("dur", 0.35)))
    f = 410 * float(e.get("pitch", 1))
    tone2 = sum(np.sign(np.sin(2 * np.pi * ff * t)) * a for ff, a in [(f, 1), (f * 1.26, 0.8)])
    env = np.minimum(1, np.minimum(t / 0.01, (t[-1] - t) / 0.03))
    return low(tone2, 2400) * env * 0.5


def rustle(e):
    t = axis(float(e.get("dur", 0.35)))
    crackle = (rng.random(len(t)) < 0.004).astype(float) * rng.uniform(0.3, 1, len(t))
    grain = band(np.convolve(crackle, np.exp(-axis(0.006) / 0.0015))[: len(t)], 1500, 9000) + 0.3 * band(rng.standard_normal(len(t)), 2000, 7000)
    swell = np.sin(np.pi * np.clip(t / t[-1], 0, 1)) ** 0.7
    return grain * swell


def chime(e):
    f = float(e.get("pitch", 1046.5))
    t = axis(1.6)
    out = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t / d) for k, a, d in [(1, 1, 0.5), (2.0, 0.45, 0.3), (3.01, 0.25, 0.18), (4.2, 0.12, 0.1)])
    return fade_in(out, 0.002)


def whoosh(e):
    t = axis(float(e.get("dur", 0.6)))
    # Held at nought: the sine can end a hair below it, and a root of that is not a number, which silences the whole mix.
    swell = np.clip(np.sin(np.pi * t / t[-1]), 0, None) ** 1.5
    return band(rng.standard_normal(len(t)), 300, 2600) * swell


def roll(e):
    t = axis(float(e.get("dur", 1)))
    edge = np.minimum(1, np.minimum(t, t[-1] - t) / 0.08)
    rumble = band(rng.standard_normal(len(t)), 180, 1400) * (0.75 + 0.25 * np.sin(2 * np.pi * 23 * t + rng.uniform(0, 6)))
    return rumble * edge


def flush(e):
    """A cistern emptying: a rush of water that swirls (its band sweeping) and gurgles away at the end."""
    t = axis(float(e.get("dur", 2.2)))
    end = t[-1]
    env = np.minimum(1, t / 0.06) * np.exp(-np.maximum(0, t - 0.4) / (end * 0.45))
    rush = band(rng.standard_normal(len(t)), 250, 5000) * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * t))
    swirl = band(rng.standard_normal(len(t)), 600, 1400) * (0.5 + 0.5 * np.sin(2 * np.pi * (2 + 3 * t / end) * t))
    bubbles = np.resize(gurgle({"dur": len(t) / SR, "density": 9}), len(t))
    return (rush + 0.6 * swirl) * env + 0.5 * bubbles * np.minimum(1, t / end) ** 2


def plop(f, length=0.06):
    t = axis(length)
    return tone(f * (1 + 1.4 * np.minimum(1, t / length))) * np.exp(-t / (length * 0.35)) * np.minimum(1, t / 0.002)


def drip(e):
    return plop(700 * float(e.get("pitch", 1)), 0.07)


def gurgle(e):
    t = axis(float(e.get("dur", 1.0)))
    out = np.zeros(len(t))
    n = int(float(e.get("density", 14)) * t[-1]) + 1
    for _ in range(n):
        at = int(rng.uniform(0, max(1, len(t) - 0.08 * SR)))
        b = plop(rng.uniform(180, 520) * float(e.get("pitch", 1)), rng.uniform(0.03, 0.08))
        out[at:at + len(b)] += b[: len(out) - at] * rng.uniform(0.4, 1)
    return out


def splash(e):
    t = axis(0.5)
    return band(rng.standard_normal(len(t)), 500, 7000) * np.exp(-t / 0.09) * np.minimum(1, t / 0.004) + 0.4 * np.resize(gurgle({"dur": len(t) / SR, "density": 16}), len(t))


def buzz(e):
    """A fly going past: a buzzing whine that wobbles in pitch and loudness."""
    t = axis(float(e.get("dur", 1.2)))
    f = 205 * float(e.get("pitch", 1)) * (1 + 0.06 * np.sin(2 * np.pi * 5.3 * t) + 0.04 * np.sin(2 * np.pi * 1.7 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    saw = sum(np.sin(ph * k) / k for k in range(1, 9))
    env = np.clip(np.sin(np.pi * t / t[-1]), 0, None) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t))
    return band(saw, 150, 4000) * env


def jet(e):
    t = axis(float(e.get("dur", 0.8)))
    env = np.minimum(1, t / 0.012) * np.minimum(1, (t[-1] - t) / 0.12)
    hiss = high(rng.standard_normal(len(t)), 1800) * 0.8 + band(rng.standard_normal(len(t)), 300, 1800) * 0.6
    thump = low(rng.standard_normal(len(t)), 120) * np.exp(-t / 0.15) * 3
    return (hiss * (0.85 + 0.15 * np.sin(2 * np.pi * 31 * t)) + thump) * env


def whine(e):
    t = axis(float(e.get("dur", 1.0)))
    f = 300 * float(e.get("pitch", 1)) * (1 + 3 * np.minimum(1, t / max(0.2, t[-1])) ** 0.7)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) + 0.4 * np.sin(ph * 2.01) + 0.2 * np.sin(ph * 3.3)
    env = np.minimum(1, t / 0.05) * np.minimum(1, (t[-1] - t) / 0.15)
    return (y * 0.6 + 0.3 * band(rng.standard_normal(len(t)), 800, 4000)) * env


def fan(e):
    t = axis(float(e.get("dur", 1.5)))
    f = 160 * float(e.get("pitch", 1)) * np.minimum(1, 0.3 + t / 0.5)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = band(rng.standard_normal(len(t)), 250, 3000) * (0.7 + 0.3 * np.sin(ph)) + 0.25 * np.sin(ph)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (t[-1] - t) / 0.3)
    return y * env


def squeal(e):
    t = axis(float(e.get("dur", 1.0)))
    y = band(rng.standard_normal(len(t)), 900, 2600, 4) * (1 + 0.5 * np.sin(2 * np.pi * 13 * t)) + 0.4 * band(rng.standard_normal(len(t)), 150, 600)
    env = np.minimum(1, t / 0.05) * np.minimum(1, (t[-1] - t) / 0.2)
    return y * env


def wind(e):
    """Outdoor air: a soft broadband hush that swells and falls, for a place that should never be quite silent."""
    t = axis(float(e.get("dur", 3.0)))
    phase = rng.uniform(0, 6)
    body = band(rng.standard_normal(len(t)), 120, 1100) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t + phase)) + 0.25 * band(rng.standard_normal(len(t)), 1100, 4000)
    return body * np.minimum(1, np.minimum(t, t[-1] - t) / 0.4)


def birds(e):
    """Small birds far off: now and then a quick chirp or two, high and bright."""
    t = axis(float(e.get("dur", 3.0)))
    out = np.zeros(len(t))
    for _ in range(int(float(e.get("density", 2.5)) * t[-1]) + 1):
        at = int(rng.uniform(0, max(1, len(t) - 0.2 * SR)))
        for k in range(int(rng.integers(1, 4))):
            c = axis(rng.uniform(0.04, 0.08))
            n = len(c)
            f = rng.uniform(3200, 5200) * (1 + 0.25 * np.sin(np.pi * c / c[-1]))
            chirp = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * c / c[-1]) ** 2
            i = at + k * int(0.09 * SR)
            m = max(0, min(n, len(out) - i))
            out[i:i + m] += chirp[:m] * rng.uniform(0.4, 1)
    return out


def water(e):
    """A river at the wall: small waves slapping and sucking back, irregular."""
    t = axis(float(e.get("dur", 3.0)))
    slap = np.abs(np.sin(2 * np.pi * 0.7 * t + rng.uniform(0, 6))) ** 3 * (0.6 + 0.4 * np.sin(2 * np.pi * 1.9 * t))
    body = band(rng.standard_normal(len(t)), 180, 1600) * (0.35 + slap)
    bubbles = 0.3 * np.resize(gurgle({"dur": len(t) / SR, "density": 5}), len(t))
    return (body + bubbles) * np.minimum(1, np.minimum(t, t[-1] - t) / 0.3)


def flap(e):
    """One wing beat of a big bird: a soft whump of air."""
    t = axis(0.12)
    return band(rng.standard_normal(len(t)), 120, 1400) * np.exp(-t / 0.03) * np.minimum(1, t / 0.008) + 0.4 * tone(90 * (1 - t)) * np.exp(-t / 0.03)


def baa(e):
    """A sheep: a wavering, nasal "baa"."""
    t = axis(0.7)
    f = 300 * float(e.get("pitch", 1)) * (1 + 0.05 * np.sin(2 * np.pi * 7 * t)) * (1.05 - 0.1 * t / t[-1])
    ph = 2 * np.pi * np.cumsum(f) / SR
    buzz = sum(np.sin(ph * k) / k ** 0.8 for k in range(1, 14))
    env = np.minimum(1, t / 0.05) * np.clip(1 - (t / t[-1]) ** 3, 0, 1) * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * t))
    return (band(buzz, 500, 2800) + 0.3 * band(buzz, 2800, 4500)) * env * 0.6


def caw(e):
    """A raven's croak: a hoarse, nasal "kraa", its pitch bending down, rough with breath."""
    t = axis(float(e.get("dur", 0.32)))
    f = 330 * float(e.get("pitch", 1)) * (1.15 - 0.3 * t / t[-1])
    ph = 2 * np.pi * np.cumsum(f) / SR
    buzz = sum(np.sin(ph * k) / k ** 0.7 for k in range(1, 18)) * (0.75 + 0.25 * np.sin(2 * np.pi * 47 * t))
    rough = band(rng.standard_normal(len(t)), 900, 3500) * 0.6
    voice = band(buzz, 600, 2600) + 0.35 * band(buzz, 2600, 4200) + rough
    env = np.minimum(1, t / 0.02) * np.clip(1 - ((t - t[-1] * 0.45) / (t[-1] * 0.55)) ** 2, 0, 1)
    return voice * env * 0.6


def deflate(e):
    t = axis(float(e.get("dur", 1.2)))
    f = 260 * (1 + 0.6 * (1 - t / t[-1])) * (1 + 0.12 * np.sin(2 * np.pi * 7 * t) + 0.08 * np.sin(2 * np.pi * 17 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sign(np.sin(ph)) * 0.5 + np.sin(ph * 2) * 0.3
    env = np.minimum(1, t / 0.02) * np.minimum(1, (t[-1] - t) / 0.08)
    return band(y, 150, 3500) * env + 0.2 * band(rng.standard_normal(len(t)), 1000, 5000) * env


def _jit(r):
    """Picks uniformly between a and b from this sound's own random stream, so no two sounds come out the same."""
    return lambda a, b: a + (b - a) * r.random()


def launch(e):
    """A firework mortar firing: a hollow "thoonk", a puff of air and a little crack, each one a bit different."""
    r = np.random.default_rng(int(e.get("seed", 11)))
    j = _jit(r)
    t = axis(0.35)
    noise = r.standard_normal(len(t))
    f = j(110, 170) * float(e.get("pitch", 1)) * (1 + j(0.3, 0.7) * np.exp(-t * 40))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * j(16, 28))
    puff = band(noise, j(200, 320), j(1400, 2200)) * np.exp(-t * j(22, 34)) * j(0.6, 1.0)
    crack = band(noise, 2000, 7000) * np.exp(-t * j(90, 150)) * j(0.3, 0.8)
    return high(body + puff + crack, 70)


def whistle(e):
    """A rocket climbing, `dur` seconds: a rising hiss; some carry a whistle, some a warbling scream."""
    r = np.random.default_rng(int(e.get("seed", 12)))
    j = _jit(r)
    dur = float(e.get("dur", 1.0))
    t = axis(dur)
    p = t / dur
    hiss = r.standard_normal(len(t))
    lo, hi = j(900, 1500) + j(2000, 3200) * p, j(2200, 3000) + j(3500, 5000) * p
    out = np.zeros(len(t))
    for k in range(8):
        a, b = int(k * len(t) / 8), int((k + 1) * len(t) / 8)
        out[a:b] = band(hiss, lo[(a + b) // 2], hi[(a + b) // 2])[a:b]
    style = r.random()
    tonal = np.zeros(len(t))
    if style < 0.45 or float(e.get("tone", 0)):
        f0, rise, warble = j(700, 1100), j(900, 2000), (j(6, 12) if style < 0.15 else 0)
        f = (f0 + rise * p) * (1 + (0.04 if warble else 0.008) * np.sin(2 * np.pi * (warble or 7) * t))
        tonal = np.sin(2 * np.pi * np.cumsum(f) / SR) * j(0.25, 0.5)
    env = np.minimum(1, t / j(0.04, 0.1)) * (0.4 + 0.6 * p) * np.minimum(1, (dur - t) / 0.03)
    return (out * j(1.6, 2.6) + tonal) * env


def boom(e):
    """A shell bursting, as a phone records it. Each burst is its own: size, depth, how sharp the crack is, how long
    the rumble rolls and which walls throw back an echo all vary by `seed`.
    `type`: 'peony' a full boom, 'salute' a single hard bang, 'willow' a softer, rounder boom.
    `pitch` scales its size (lower is bigger); `far` 0..1 dulls, softens and lengthens it with distance."""
    r = np.random.default_rng(int(e.get("seed", 13)))
    j = _jit(r)
    size, far, typ = float(e.get("pitch", 1)), float(e.get("far", 0)), e.get("type", "peony")
    t = axis(2.4)
    noise = r.standard_normal(len(t))
    crack_gain = {"salute": 8.0, "willow": 2.4}.get(typ, 5.0) * j(0.8, 1.2) * (1 - 0.8 * far)
    crack_decay = {"salute": j(90, 130), "willow": j(25, 38)}.get(typ, j(35, 60)) * (1 - 0.5 * far)
    lo = j(500, 900)
    crack = band(noise, lo, max(lo * 2.5, j(6000, 9500) - 5500 * far)) * np.exp(-t * crack_decay) * crack_gain * 1.3
    pop = band(noise, j(280, 380), j(1100, 1600)) * np.exp(-t * j(14, 22)) * 2.6 * (1 - 0.6 * far)
    f = j(75, 120) * size * (1 + j(0.6, 1.2) * np.exp(-t * j(25, 45)))
    whump_gain = {"salute": 0.6, "willow": 1.4}.get(typ, 1.0)
    whump = (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * j(7, 13)) * 1.2
             + band(noise, j(90, 140), j(330, 500)) * np.exp(-t * j(9, 14)) * 1.4) * whump_gain * 0.8
    rumble_decay = {"salute": j(4.5, 6.0), "willow": j(2.2, 3.0)}.get(typ, j(2.6, 4.2)) - 1.2 * far
    rumble = band(noise, 70, j(600, 850) - 350 * far) * np.exp(-t * rumble_decay * 1.7) * (0.55 + 0.6 * far) * np.minimum(1, t / 0.04)
    dry = (crack + pop + whump + rumble) * np.minimum(1, t / 0.0008)
    # Slap-back off the buildings round about: two to four echoes, at distances of their own, dulled.
    out = dry.copy()
    for _ in range(int(r.integers(2, 5))):
        d = int(j(0.05, 0.38) * SR)
        out[d:] += low(dry, j(1200, 2600))[: len(dry) - d] * j(0.08, 0.18) * (1 - 0.5 * far)
    return high(out, 60)


def crossette(e):
    """A shell that splits: a few smaller pops a moment after the burst, each from its own part of the sky."""
    r = np.random.default_rng(int(e.get("seed", 14)))
    j = _jit(r)
    out = np.zeros(int(1.2 * SR))
    for _ in range(int(r.integers(3, 7))):
        at = int(j(0.0, 0.5) * SR)
        k = int(0.25 * SR)
        tt = np.arange(k) / SR
        n = r.standard_normal(k)
        pop = (band(n, 600, 6000) * np.exp(-tt * j(60, 100)) * 2.5 + band(n, 150, 500) * np.exp(-tt * j(18, 30))) * j(0.5, 1.0)
        out[at:at + k] += pop[: len(out) - at]
    return high(out, 80)


def crackle(e):
    """Burning stars crackling: many tiny sharp snaps, thick at first and thinning out; `dur` seconds."""
    dur = float(e.get("dur", 1.4))
    out = np.zeros(int(dur * SR) + SR // 10)
    r = np.random.default_rng(int(e.get("seed", 7)))
    n = int(dur * 70 * float(e.get("density", 1)))
    for _ in range(n):
        at = (r.random() ** 1.6) * dur
        k = int(r.integers(30, 160))
        snap = high(r.standard_normal(k), 2500) * np.exp(-np.arange(k) / (k / 5)) * (0.3 + r.random())
        i = int(at * SR)
        out[i:i + k] += snap
    return out


def sizzle(e):
    """Falling sparks hissing, as a willow's trails come down: a soft high hiss that thins away; `dur` seconds."""
    r = np.random.default_rng(int(e.get("seed", 15)))
    dur = float(e.get("dur", 2.0))
    t = axis(dur)
    hiss = band(r.standard_normal(len(t)), 2500 + 1500 * r.random(), 9000)
    flutter = 0.6 + 0.4 * np.abs(low(r.standard_normal(len(t)), 25)) * 3
    env = np.minimum(1, t / 0.2) * np.exp(-t * (2.0 + r.random()) / dur)
    return hiss * flutter * env * 0.7


def ladi(e):
    """A string of firecrackers (a ladi) going off: rapid, irregular sharp pops for `dur` seconds, now and then a
    bigger one, ending in a last few. `far` 0..1 dulls it with distance."""
    r = np.random.default_rng(int(e.get("seed", 16)))
    j = _jit(r)
    dur, far = float(e.get("dur", 3.0)), float(e.get("far", 0.6))
    out = np.zeros(int((dur + 0.6) * SR))
    rate = j(12, 26)
    at = 0.0
    while at < dur:
        k = int(0.08 * SR)
        tt = np.arange(k) / SR
        n = r.standard_normal(k)
        big = r.random() < 0.06
        g = j(0.45, 1.0) * (1.8 if big else 1)
        pop = band(n, 900, 7500) * np.exp(-tt * j(110, 220)) * 2.2 + band(n, 180, 700) * np.exp(-tt * j(45, 80)) * (0.8 if big else 0.35)
        i = int(at * SR)
        out[i:i + k] += pop[: len(out) - i] * g
        at += r.exponential(1 / rate) + 0.004
        if r.random() < 0.03:
            at += j(0.08, 0.25)
    return high(low(out, 7000 - 4500 * far), 120)


KINDS = {"launch": launch, "whistle": whistle, "boom": boom, "crossette": crossette, "ladi": ladi, "crackle": crackle, "sizzle": sizzle, "wind": wind, "birds": birds, "water": water, "flap": flap, "baa": baa, "caw": caw, "jet": jet, "whine": whine, "fan": fan, "squeal": squeal, "deflate": deflate, "flush": flush, "drip": drip, "gurgle": gurgle, "splash": splash, "buzz": buzz, "mallet": mallet, "clack": clack, "glass": glass, "thud": thud, "pop": pop, "tick": tick, "click": click, "scrape": scrape, "chime": chime, "crowd": crowd, "engine": engine, "honk": honk, "rustle": rustle, "boing": boing, "trombone": trombone, "kaching": kaching, "slap": slap, "creak": creak, "snip": snip, "whoosh": whoosh, "roll": roll}


def put(dst, sig, at, gain=1.0, pan=0.0):
    """Adds a mono sound to the stereo mix at `at` seconds, placed left to right by `pan`."""
    i = int(max(0.0, at) * SR)
    if i >= len(dst):
        return
    j = min(len(dst), i + len(sig))
    a = (np.clip(pan, -1, 1) * 0.4 + 1) * np.pi / 4
    dst[i:j, 0] += sig[: j - i] * gain * np.cos(a) * 1.414
    dst[i:j, 1] += sig[: j - i] * gain * np.sin(a) * 1.414


def room(length=0.42):
    """A small soft room, a little different in each ear, so nothing sounds pasted on."""
    t = axis(length)
    ir = np.stack([low(high(rng.standard_normal(len(t)), 250), 5200) * np.exp(-t / 0.085) for _ in range(2)], axis=1)
    ir[: int(0.006 * SR)] = 0
    return ir / np.sqrt((ir**2).sum(axis=0))


def outside(length=3.0):
    """Open air between buildings: a few late echoes off walls and a long dark tail, so a boom rolls away."""
    n = int(length * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    # One tail both ears hear (mostly the same, a little different), so the stereo stays natural; short, open air.
    common = low(rng.standard_normal(n), 1500) * np.exp(-t * 4.5) * 0.35
    for c in range(2):
        ir[:, c] = common * 0.7 + low(rng.standard_normal(n), 1500) * np.exp(-t * 4.5) * 0.3
        for delay, g in [(0.09 + 0.02 * c, 0.3), (0.21 + 0.03 * c, 0.2), (0.43 - 0.02 * c, 0.14), (0.8, 0.08)]:
            i = int(delay * SR)
            ir[i:i + 400, c] += low(rng.standard_normal(400), 1200) * g * np.exp(-np.arange(400) / 80)
    # Scaled by its energy, not its highest sample: a long tail adds up, and the echo must stay under the bang.
    return ir / np.sqrt((ir ** 2).sum(axis=0).mean())


def effects_only(mix, target=-14.0):
    """A Short of sound effects alone (no voice, no music), set to the same loudness and true-peak ceiling. The sub-bass
    below 55 Hz is taken out first: phone speakers cannot play it, and it would only eat the loudness."""
    mix = np.stack([high(mix[:, c], 55, 4) for c in range(2)], axis=1)
    # Fade in over 10 ms and out over the last 0.8 s, so it never starts or stops mid-sound.
    n = len(mix)
    mix[: SR // 100] *= np.linspace(0, 1, SR // 100)[:, None]
    fade = int(0.8 * SR)
    mix[n - fade:] *= (np.linspace(1, 0, fade) ** 1.5)[:, None]
    for _ in range(3):
        mix *= 10 ** ((target - loudness(mix)) / 20)
        mix = np.where(np.abs(mix) > 0.55, np.sign(mix) * (0.55 + 0.24 * np.tanh((np.abs(mix) - 0.55) / 0.24)), mix)
    # -2.5 dBTP: sharp bangs overshoot by about a decibel when the AAC encoder packs them.
    true_peak = np.abs(resample_poly(mix, 4, 1, axis=0)).max()
    if true_peak > 10 ** (-2.5 / 20):
        mix *= 10 ** (-2.5 / 20) / true_peak
    return mix, {"LUFS": round(float(loudness(mix)), 1), "true peak dBTP": round(20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()), 1)}


def loudness(mix):
    """How loud it is, as broadcasters measure it (ITU-R BS.1770, in LUFS), and the loudness YouTube levels to."""
    k = lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621], lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585], mix, axis=0), axis=0)
    size, hop = int(0.4 * SR), int(0.1 * SR)
    power = np.array([(k[i : i + size] ** 2).mean(axis=0).sum() for i in range(0, len(k) - size, hop)])
    lufs = lambda p: -0.691 + 10 * np.log10(max(1e-12, p.mean()))
    power = power[-0.691 + 10 * np.log10(np.maximum(power, 1e-12)) > -70]
    return lufs(power[-0.691 + 10 * np.log10(power) > lufs(power) - 10])


def rms_db(sig):
    return 20 * np.log10(max(1e-9, np.sqrt((sig**2).mean())))


def narration(lines, n, tone="bright"):
    """The voice, in the middle, and where in time it is speaking (0 to 1).

    `tone` "clear" is the voice-first sound of the million-view explainers (measured 28 Oct 2026): no added air,
    the body below 200Hz brought up and the 4-10kHz edge taken down, so it is full and soft rather than bright."""
    voice = np.zeros(n)
    for line in lines:
        v, rate = sf.read(line["file"])
        v = resample_poly(v if v.ndim == 1 else v.mean(axis=1), SR, rate)
        i = int(float(line["t"]) * SR)
        voice[i : i + len(v)] += v[: max(0, n - i)]
    voice = high(voice, 85)
    # Evened out, so a quiet word is not lost under a click; then a little air on top.
    level = np.sqrt(fftconvolve(voice**2, np.ones(960) / 960, mode="same").clip(0))
    spoken = level > level.max() * 0.03
    voice = voice / np.maximum(1, level / (2.2 * np.sqrt((voice[spoken] ** 2).mean()))) ** 0.6
    if tone == "lively":
        # The rival's sound (measured 31 Oct 2026, @unnecessaryengineering): lean under 150Hz, strong 500-3000Hz
        # where a phone speaker is loudest, so the voice cuts through at the same loudness; the edge eased a little.
        voice = high(voice, 70)
        voice = voice + low(voice, 170) * 0.28 + band(voice, 800, 2000) * 0.1 - band(voice, 2200, 5000) * 0.18 - band(voice, 5000, 10000) * 0.2
    elif tone == "clear":
        voice = voice + low(voice, 200) * 0.35 - band(voice, 4000, 10000) * 0.55
    else:
        voice = voice + band(voice, 3000, 7000) * 0.22
        # A little warmth and a small room, so it sounds like a man at a microphone and not a voice from nowhere.
        voice = voice + low(voice, 220) * 0.12
    voice = voice + fftconvolve(voice, room()[:, 0])[: len(voice)] * 0.05
    speaking = np.clip(fftconvolve(spoken.astype(float), np.ones(SR // 5) / (SR // 5), mode="same") * 1.6, 0, 1)
    return voice / np.sqrt((voice[spoken] ** 2).mean()), speaking, spoken


def narrated(job, sfx, n):
    """The mix of a Short that is spoken: voice, then its sounds, then its music."""
    balance = job.get("mix") or {}
    voice, speaking, spoken = narration(job["voice"], n, balance.get("voice", "bright"))
    # Levels are against the voice at 1: the sounds peak near its peaks, the music sits 18dB under it and 6 more while it speaks.
    level = float(balance.get("sounds", job.get("soundLevel", 1)))
    mix = np.stack([voice, voice], axis=1) * 0.707 + sfx / max(1e-9, np.abs(sfx).max()) * 4.2 * level
    report = {"voice dB": 0.0, "sounds dB": round(rms_db(sfx / max(1e-9, np.abs(sfx).max()) * 4.2 * level) - rms_db(voice[spoken]), 1)}
    if job.get("bed"):
        bed, rate = sf.read(job["bed"], always_2d=True)
        bed = np.stack([resample_poly(bed[:, c], SR, rate) for c in range(2)], axis=1)[:n] if rate != SR else bed[:n, :2]
        bed = np.pad(bed, ((0, n - len(bed)), (0, 0)))
        bed = bed / max(1e-9, np.sqrt((bed**2).mean())) * 0.125 * float(job.get("musicLevel", 1))
        mix += bed * (1 - 0.5 * speaking)[:, None]
        report["music dB under voice"] = round(rms_db((bed * (1 - 0.5 * speaking)[:, None])[spoken]) - rms_db(voice[spoken]) + 3, 1)
    # To YouTube's loudness, with the peaks that would clip rounded off rather than cut. The knee is low enough that
    # a sharp voice's "s" sounds are rounded too: their true peaks, between the samples, run nearly 2dB over them.
    for _ in range(3):
        mix *= 10 ** ((-14 - loudness(mix)) / 20)
        mix = np.where(np.abs(mix) > 0.55, np.sign(mix) * (0.55 + 0.24 * np.tanh((np.abs(mix) - 0.55) / 0.24)), mix)
    # Measured the way broadcast meters do, four times oversampled; anything still over -1.5dBTP turns the whole down.
    true_peak = np.abs(resample_poly(mix, 4, 1, axis=0)).max()
    if true_peak > 10 ** (-1.5 / 20):
        mix *= 10 ** (-1.5 / 20) / true_peak
    report["true peak dBTP"] = round(20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()), 1)
    report.update({"LUFS": round(float(loudness(mix)), 1), "peak dBFS": round(20 * np.log10(np.abs(mix).max()), 1), "spoken": f"{spoken.mean() * 100:.0f}% of the time"})
    return mix, report


def musical(job, sfx, n):
    """The mix of a Short with music and no voice (a greeting, say): the music leads, the sounds sit in it at
    `mix.sounds` (1 = peaking about level with the music), to the same loudness and true-peak ceiling as a narrated one."""
    bed, rate = sf.read(job["bed"], always_2d=True)
    bed = np.stack([resample_poly(bed[:, c], SR, rate) for c in range(2)], axis=1)[:n] if rate != SR else bed[:n, :2]
    bed = np.pad(bed, ((0, n - len(bed)), (0, 0)))
    bed = bed / max(1e-9, np.sqrt((bed**2).mean())) * 0.2 * float(job.get("musicLevel", 1))
    level = float((job.get("mix") or {}).get("sounds", 0.6))
    hits = sfx / max(1e-9, np.abs(sfx).max()) * 0.6 * level
    mix = bed + hits
    report = {"music dB": 0.0, "sounds dB vs music": round(rms_db(hits) - rms_db(bed), 1)}
    for _ in range(3):
        mix *= 10 ** ((-14 - loudness(mix)) / 20)
        mix = np.where(np.abs(mix) > 0.55, np.sign(mix) * (0.55 + 0.24 * np.tanh((np.abs(mix) - 0.55) / 0.24)), mix)
    true_peak = np.abs(resample_poly(mix, 4, 1, axis=0)).max()
    if true_peak > 10 ** (-1.5 / 20):
        mix *= 10 ** (-1.5 / 20) / true_peak
    report["true peak dBTP"] = round(20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()), 1)
    report["LUFS"] = round(float(loudness(mix)), 1)
    return mix, report


def main():
    job = json.load(sys.stdin)
    n = int(float(job["duration"]) * SR)
    tail = 2 * SR
    mix = np.zeros((n + tail, 2))
    for e in job["events"]:
        put(mix, KINDS[e["kind"]](e), float(e["t"]), float(e.get("gain", 0.5)), float(e.get("pan", 0)))

    outdoor = (job.get("mix") or {}).get("space") == "outdoor"
    ir = outside() if outdoor else room()
    wet = np.stack([fftconvolve(mix[:, c], ir[:, c])[: len(mix)] for c in range(2)], axis=1)
    mix = mix + wet * (0.32 if outdoor else 0.16)

    if job.get("loop", True):
        mix[:tail] += mix[n:]
    mix = mix[:n]

    # Air, so the quiet between sounds is a room and not a muted speaker.
    air = np.stack([low(rng.standard_normal(n + SR), 420) for _ in range(2)], axis=1)
    seam = np.linspace(0, 1, SR)[:, None]
    air[:SR] = air[:SR] * seam + air[n:] * (1 - seam)

    if job.get("voice"):
        mix, report = narrated(job, mix, n)
        mix += air[:n] / np.abs(air[:n]).max() * 0.002
        sf.write(job["out"], mix, SR, subtype="PCM_24")
        print("  " + ", ".join(f"{k}: {v}" for k, v in report.items()))
        return
    if job.get("bed"):
        # Music and no voice: before, the bed was dropped here, so a music-only Short came out without its music.
        mix, report = musical(job, mix, n)
        sf.write(job["out"], mix, SR, subtype="PCM_24")
        print("  " + ", ".join(f"{k}: {v}" for k, v in report.items()))
        return
    mix += air[:n] / np.abs(air[:n]).max() * 0.004
    if outdoor:
        # Effects alone, outdoors (fireworks): levelled by loudness like the narrated mixes, not by peak.
        mix, report = effects_only(mix, float((job.get("mix") or {}).get("loudness", -14)))
        sf.write(job["out"], mix, SR, subtype="PCM_24")
        print("  " + ", ".join(f"{k}: {v}" for k, v in report.items()))
        return

    # Level by how loud it is, not by its highest peak: a Short of sparse pops is pushed up
    # into the limiter, one of many overlapping notes is held back so it never gets harsh.
    # The ceiling leaves headroom for the AAC encoder, which overshoots a limited peak.
    mix = mix / max(1e-9, np.abs(mix).max())
    drive = min(2.2, 0.15 / max(1e-9, np.sqrt((mix**2).mean())))
    mix = np.tanh(mix * drive) / np.tanh(2.2) * 0.7
    sf.write(job["out"], mix, SR, subtype="PCM_16")


main()
