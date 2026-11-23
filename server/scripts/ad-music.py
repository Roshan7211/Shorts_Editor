"""Original soundtrack, sound design and voiceover mix for a Marketing ad.

Reads one JSON object on stdin:
  {"out": "/abs/mix.wav", "voiceOut": "/abs/voice.wav", "duration": 24.5,
   "mood": "luxe" | "desi" | "upbeat" | "calm" | "pulse" | "cafe" | "fiesta" | "gallery" | "lofi" | "whimsy" | "none",
   "seed": 123456,
   "scenes": [{"start": 0, "end": 3.5, "kind": "hero", "mood": "night"}, ...],
   "voice": [{"at": 0.3, "file": "/abs/line-1.wav"}],
   "events": {"ticks": [...], "chimes": [...], "swooshes": [...],
              "hits": [...], "snaps": [...], "drops": [...], "climbs": [...],
              "rustles": [...], "slaps": [...], "clinks": [...],
              "scribbles": [...], "kachings": [...], "flaps": [...], "dings": [...],
              "steps": [...], "clunks": [...], "swishes": [...], "bells": [...], "buzzes": [...],
              "clicks": [...], "magic": [...], "thuds": [...], "samples": [[at, name, gain], ...]},
   "bed": "/abs/loop.wav"}            (optional)

Everything is synthesised here, so there is nothing to license and nothing for
Content ID to match. The tempo is fixed at 120 BPM because the planner snaps
every scene boundary to a half second: a beat. That is what makes each drop
land on a cut without any beat tracking.

A mood is a family, not a track. From the ad's seed come the key, the chord
progression, the melody, the drum pattern and the instruments, so two ads in
one mood are two pieces of music. And it is scored to the picture: how much
of the band plays follows the scenes (a sparse opening, the full beat over
the app, a breakdown under a statement, a peak before the end card), the
tone darkens with the world's mood, and the world's own moments are played —
a hit where something lands, a shutter on a snap, the beat dropping on a
`drop`, a rising note for each `climb` — and, for a world of real things,
their sounds: paper rustling, a note slapped down, coins and glass clinking,
a pen scribbling, a till ringing.

With `bed`, the soundtrack is that file looped instead of a synthesised one —
an app's own music, say — with the same whooshes and chimes laid over it.

Writes the full mix to `out` and, when there is a voice, the processed voice on
its own to `voiceOut` (for posting with a trending sound instead).
"""
import json
import os
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 48000
BEAT = 0.5
# Reseeded from the ad in main(): the same ad always gets the same piece.
rng = np.random.default_rng(11)


def t_axis(sec):
    return np.arange(int(sec * SR)) / SR


def put(dst, sig, at, gain=1.0):
    i = int(max(0.0, at) * SR)
    if i >= len(dst):
        return
    j = min(len(dst), i + len(sig))
    dst[i:j] += sig[: j - i] * gain


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, btype=kind, fs=SR, output='sos'), x)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def adsr(n, a=0.01, d=0.1, s=0.7, r=0.3):
    a_n, d_n, r_n = int(a * SR), int(d * SR), int(r * SR)
    s_n = max(0, n - a_n - d_n - r_n)
    env = np.concatenate([
        np.linspace(0, 1, a_n, endpoint=False),
        np.linspace(1, s, d_n, endpoint=False),
        np.full(s_n, s),
        np.linspace(s, 0, r_n),
    ])
    return np.pad(env, (0, max(0, n - len(env))))[:n]


def reverb(x, sec=2.2, mix=0.25, pre=0.02, bright=6000):
    n = int(sec * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * sec / 6.5))
    ir = filt(ir, 'low', bright)
    ir = np.concatenate([np.zeros(int(pre * SR)), ir])
    ir /= np.sqrt(np.sum(ir ** 2))
    wet = fftconvolve(x, ir)[: len(x)]
    return x * (1 - mix) + wet * mix


# ------------------------------------------------------------- instruments ---
def pluck(freq, sec=1.6, bright=0.5, decay=0.996):
    """Karplus-Strong string: a santoor or harp-like pluck."""
    n = int(sec * SR)
    p = max(2, int(SR / freq))
    exc = filt(rng.uniform(-1, 1, p), 'low', 2000 + 6000 * bright)
    x = np.zeros(n)
    x[:p] = exc
    a = np.zeros(p + 2)
    a[0] = 1
    a[p] = a[p + 1] = -0.5 * decay
    return lfilter([1.0], a, x) * np.exp(-np.arange(n) / (SR * sec * 0.45))


def saw(freq, sec, detune=(0, -0.11, 0.09, -0.19, 0.17)):
    t = t_axis(sec)
    out = np.zeros_like(t)
    for d in detune:
        f = freq * 2 ** (d / 12)
        out += 2 * ((t * f + rng.uniform(0, 1)) % 1) - 1
    return out / len(detune)


def pad_chord(notes, sec):
    s = sum(saw(hz(m), sec) for m in notes) / len(notes)
    return s * adsr(len(s), a=0.35, d=0.4, s=0.8, r=0.6)


def kick(punch=1.0):
    t = t_axis(0.45)
    f = 45 + 95 * np.exp(-t * 28)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    click = filt(rng.standard_normal(len(t)), 'high', 3000) * np.exp(-t * 300) * 0.25 * punch
    return np.tanh(1.6 * (body + click))


def sub808(freq, sec):
    t = t_axis(sec)
    f = freq * (1 + 0.5 * np.exp(-t * 40))
    return np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * adsr(len(t), 0.005, 0.2, 0.75, 0.12)


def clap():
    t = t_axis(0.35)
    noise = filt(rng.standard_normal(len(t)), 'band', [900, 3200])
    env = np.zeros_like(t)
    for off in (0, 0.011, 0.023):
        env += np.where(t >= off, np.exp(-(t - off) * (180 if off < 0.02 else 18)), 0)
    return noise * env * 0.8


def hat(open_=False):
    t = t_axis(0.3 if open_ else 0.06)
    return filt(rng.standard_normal(len(t)), 'high', 7500) * np.exp(-t * (14 if open_ else 90))


def tabla(freq=330, bright=1.0):
    t = t_axis(0.5)
    f = freq * (1 + 0.04 * (1 - np.exp(-t * 30)))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) * np.exp(-t * 9) + 0.35 * np.sin(2.76 * ph) * np.exp(-t * 16) * bright
    slap = filt(rng.standard_normal(len(t)), 'band', [1500, 5000]) * np.exp(-t * 120) * 0.3
    return tone + slap


def bell(freq, sec=3.0):
    t = t_axis(sec)
    partials = [(1, 1.0, 1.4), (2.0, 0.5, 2.2), (2.76, 0.35, 3.0), (5.4, 0.2, 5.0), (8.9, 0.1, 7.0)]
    return sum(a * np.sin(2 * np.pi * freq * r * t) * np.exp(-t * d) for r, a, d in partials)


def whoosh(sec=1.0, rise=True):
    t = t_axis(sec)
    n = rng.standard_normal(len(t) + 1000)
    out = np.zeros_like(t)
    steps = 24
    seg = max(1, len(t) // steps)
    for k in range(steps):
        p = k / (steps - 1)
        f = 400 * (20 ** (p if rise else 1 - p))
        piece = filt(n[k * seg:(k + 1) * seg + 400], 'band', [f * 0.7, min(f * 1.5, SR / 2 - 100)])
        end = min(len(out), k * seg + len(piece))
        out[k * seg:end] += piece[: end - k * seg]
    env = (t / sec) ** 2.2 if rise else np.exp(-t * 5)
    return out * env


def keys(freq, sec=1.4, bright=0.5):
    """An FM electric piano: a bell of an attack over a round body."""
    t = t_axis(sec)
    index = (1.0 + 3.0 * bright) * np.exp(-t * 9) + 0.25
    return np.sin(2 * np.pi * freq * t + index * np.sin(4 * np.pi * freq * t)) * np.exp(-t * (2.4 + 2 * bright)) * np.minimum(1, t / 0.003)


def square(freq, sec=0.6, bright=0.6):
    """A synth pluck: a square wave whose upper harmonics close down like a filter."""
    t = t_axis(sec)
    out = np.zeros_like(t)
    for k in (1, 3, 5, 7, 9, 11):
        if freq * k < SR / 2.2:
            out += np.sin(2 * np.pi * freq * k * t) / k * np.exp(-t * (3 + k * (9 - 6 * bright)))
    return out * np.minimum(1, t / 0.004) * np.exp(-t * 3.5)


def marimba(freq, sec=0.9):
    t = t_axis(sec)
    return (np.sin(2 * np.pi * freq * t) * np.exp(-t * 7) + 0.3 * np.sin(8 * np.pi * freq * t) * np.exp(-t * 22)) * np.minimum(1, t / 0.002)


def snare():
    t = t_axis(0.22)
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28) * 0.5
    return body + filt(rng.standard_normal(len(t)), 'band', [1200, 7000]) * np.exp(-t * 22) * 0.7


def shutter():
    """A camera's shutter: the mirror up, the mirror down."""
    t = t_axis(0.2)
    out = np.zeros_like(t)
    for off, g, f in ((0.0, 1.0, 2600), (0.055, 0.7, 1700)):
        click = filt(rng.standard_normal(len(t)), 'band', [f * 0.6, f * 2.2]) * np.where(t >= off, np.exp(-(t - off) * 130), 0)
        out += click * g
    return out


def upright(freq, sec=0.7):
    """A plucked double bass: a round fundamental, a woody knock, a short slide into the note."""
    t = t_axis(sec)
    f = freq * (1 - 0.03 * np.exp(-t * 45))
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(ph) + 0.42 * np.sin(2 * ph) * np.exp(-t * 6) + 0.16 * np.sin(3 * ph) * np.exp(-t * 11)
    knock = filt(rng.standard_normal(len(t)), 'band', [500, 1800]) * np.exp(-t * 110) * 0.22
    return (tone * np.exp(-t * 4.2) + knock) * np.minimum(1, t / 0.004)


def nylon(freq, sec=1.3, bright=0.3):
    """A nylon-string guitar: a soft pluck with a warm body."""
    return filt(pluck(freq, sec, bright=bright * 0.6, decay=0.992), 'low', 2600 + 2400 * bright)


def shaker(accent=1.0):
    t = t_axis(0.09)
    return filt(rng.standard_normal(len(t)), 'band', [4500, 11000]) * np.sin(np.pi * np.minimum(1, t / 0.07)) ** 2 * accent


def rim():
    """A cross-stick on the snare's rim."""
    t = t_axis(0.09)
    return (np.sin(2 * np.pi * 1750 * t) * 0.6 + np.sin(2 * np.pi * 820 * t) * 0.4) * np.exp(-t * 85) + filt(rng.standard_normal(len(t)), 'high', 3000) * np.exp(-t * 300) * 0.3


def finger_snap():
    t = t_axis(0.12)
    return filt(rng.standard_normal(len(t)), 'band', [1700, 3600]) * (np.exp(-t * 95) + 0.25 * np.exp(-t * 22)) * np.minimum(1, t / 0.0015)


def felt_kick():
    t = t_axis(0.3)
    f = 52 + 40 * np.exp(-t * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 13)


def brush_swell(sec=0.5):
    """A wire brush swept across a snare head, rising."""
    t = t_axis(sec)
    return filt(rng.standard_normal(len(t)), 'band', [2500, 9000]) * (t / sec) ** 2.5 * (0.8 + 0.2 * np.sin(2 * np.pi * 23 * t))


def rustle(sec=0.35):
    """Paper: a flurry of small crackles."""
    t = t_axis(sec)
    grains = np.zeros_like(t)
    for _ in range(int(sec * 55)):
        at = rng.uniform(0, sec * 0.9)
        grains += np.where(t >= at, np.exp(-(t - at) * rng.uniform(140, 420)), 0) * rng.uniform(0.3, 1)
    return filt(rng.standard_normal(len(t)), 'band', [2200, 9500]) * grains * np.sin(np.pi * t / sec) * 0.6


def slap():
    """A sticky note pressed onto wood: a soft thump and a papery tick."""
    t = t_axis(0.16)
    thump = np.sin(2 * np.pi * (150 + 90 * np.exp(-t * 60)) * t) * np.exp(-t * 42)
    return thump * 0.8 + filt(rng.standard_normal(len(t)), 'band', [1800, 6000]) * np.exp(-t * 130) * 0.5


def clink(base=3400, ring=14):
    """Metal or glass struck: a few partials that have nothing to do with each other."""
    t = t_axis(0.9)
    out = np.zeros_like(t)
    for ratio, amp, damp in ((1, 1.0, 1.0), (1.53, 0.6, 1.3), (2.31, 0.45, 1.7), (3.42, 0.25, 2.4)):
        out += amp * np.sin(2 * np.pi * base * ratio * t + rng.uniform(0, 6.28)) * np.exp(-t * ring * damp)
    return out * np.minimum(1, t / 0.0008)


def scribble(sec=0.5):
    """A marker on paper: friction, in strokes."""
    t = t_axis(sec)
    strokes = 0.35 + 0.65 * np.abs(np.sin(2 * np.pi * 7.5 * t))
    return filt(rng.standard_normal(len(t)), 'band', [900, 4200]) * strokes * np.sin(np.pi * t / sec) ** 0.6 * 0.5


def kaching():
    """A till: two bells and the drawer."""
    t = t_axis(1.3)
    out = np.zeros_like(t)
    for at, f in ((0.0, 2093.0), (0.11, 3135.96)):
        ring = np.where(t >= at, np.exp(-(t - at) * 5.5), 0)
        out += (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t)) * ring * 0.5
    drawer = filt(rng.standard_normal(len(t)), 'band', [300, 2200]) * np.where(t >= 0.2, np.exp(-(t - 0.2) * 28), 0) * 0.5
    return out + drawer


def flutter(sec=1.15):
    """A split-flap board turning: a hail of small cards falling, thinning out as the letters arrive."""
    t = t_axis(sec)
    out = np.zeros_like(t)
    at = 0.0
    while at < sec - 0.05:
        n = int(0.03 * SR)
        card = filt(rng.standard_normal(n), 'band', [1600, 6500]) * np.exp(-np.arange(n) / SR * 260)
        card += np.sin(2 * np.pi * rng.uniform(280, 420) * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 180) * 0.4
        put(out, card, at, rng.uniform(0.45, 1.0) * (1 - 0.55 * at / sec))
        # Dense at first, then the last few stragglers.
        at += rng.uniform(0.008, 0.02) * (1 + 4.5 * (at / sec) ** 2)
    return out


def ding():
    """The two notes a station plays before it speaks."""
    t = t_axis(1.9)
    out = np.zeros_like(t)
    for at, f in ((0.0, 659.25), (0.42, 523.25)):
        ring = np.where(t >= at, np.exp(-(t - at) * 3.2), 0) * np.minimum(1, np.maximum(0, t - at) / 0.004)
        out += (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2 * t) + 0.12 * np.sin(2 * np.pi * f * 3 * t)) * ring
    return out * 0.5


def impact():
    t = t_axis(1.8)
    f = 34 + 50 * np.exp(-t * 9)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.6)
    hiss = filt(rng.standard_normal(len(t)), 'high', 2500) * np.exp(-t * 6) * 0.25
    return np.tanh(1.4 * (boom + hiss))


# ------------------------------------------------------------------ moods ---
SCALES = {'minor': [0, 2, 3, 5, 7, 8, 10], 'major': [0, 2, 4, 5, 7, 9, 11]}
PENTATONIC = {'minor': [0, 3, 5, 7, 10], 'major': [0, 2, 4, 7, 9]}
# Four bars of chords, as steps of the scale counted from 0.
PROGRESSIONS = {
    'minor': [[0, 5, 2, 6], [0, 3, 5, 4], [5, 6, 0, 0], [0, 6, 5, 6], [3, 5, 0, 6], [0, 2, 5, 6]],
    'major': [[0, 4, 5, 3], [0, 5, 3, 4], [3, 0, 4, 5], [5, 3, 0, 4], [0, 2, 3, 4], [3, 4, 5, 0]],
}
# Where in a bar of sixteen the melody speaks.
RHYTHMS = ['x.xxx.xx.xx.x.xx', 'xx.xx.xxx.xx.xx.', 'x..x.x..x.x.x.x.', 'x.x.xx.x.x.xx.x.', 'x..xx.x.x..xx.x.', 'xx.x.xx..x.xx.x.']
# The order an arpeggio takes a chord's notes in.
ARPS = [[0, 2, 1, 3, 2, 1, 3, 2], [0, 1, 2, 3, 2, 1, 0, 1], [0, 2, 3, 2, 1, 3, 2, 1], [3, 2, 1, 0, 1, 2, 3, 2], [0, 3, 1, 2, 0, 3, 2, 1]]
# Drum feels: where the kick and the clap fall in a 2 s bar, and how the hats are played.
FEELS = {
    'trap': dict(kicks=[[0, 0.75, 1.5, 1.75], [0, 0.75, 1.25], [0, 1.0, 1.75], [0, 0.625, 1.5]], claps=[[0.5, 1.5], [1.0]], open_every=8, open_on=7),
    'half': dict(kicks=[[0, 1.25], [0, 0.75, 1.5], [0, 1.25, 1.75]], claps=[[1.0]], open_every=8, open_on=6),
    'four': dict(kicks=[[0, 0.5, 1.0, 1.5]], claps=[[0.5, 1.5]], open_every=4, open_on=2),
    'two': dict(kicks=[[0, 1.25], [0, 0.75, 1.25], [0, 1.25, 1.75]], claps=[[0.5, 1.5]], open_every=4, open_on=2),
    'none': dict(kicks=[[0]], claps=[[]], open_every=8, open_on=7),
    # Played by hand: a felt kick on one and three, snaps where the claps would be.
    'bossa': dict(kicks=[[0, 1.0], [0, 0.75, 1.0], [0, 1.0, 1.75]], claps=[[0.5, 1.5]], open_every=8, open_on=7),
}
# The rim click's pattern over two bars of eighths: the bossa nova clave and two cousins.
CLAVES = [[0, 3, 6, 10, 13], [0, 3, 6, 10, 12], [0, 2, 5, 8, 11, 14]]
HAT_ACCENTS = [(0.55, 0.25, 0.38, 0.22), (0.5, 0.2, 0.45, 0.3), (0.6, 0.18, 0.3, 0.18), (0.45, 0.3, 0.5, 0.25)]
# A mood is a family of music: what it may be made of. The seed chooses within it.
MOODS = {
    'luxe': dict(mode='minor', key=50, feels=['trap', 'half'], leads=['pluck', 'keys'], arps=['pluck'], bright=0.55, drums=True),
    'desi': dict(mode='minor', key=50, feels=['trap'], leads=['pluck'], arps=['pluck'], bright=0.5, drums=True, tabla=True, drone=True),
    'upbeat': dict(mode='major', key=48, feels=['four', 'two'], leads=['pluck', 'marimba', 'keys'], arps=['pluck', 'marimba'], bright=0.8, drums=True),
    'calm': dict(mode='major', key=50, feels=['none'], leads=['pluck', 'keys'], arps=['pluck', 'keys'], bright=0.35, drums=False, drone=True),
    # An acoustic trio in the corner of a café: nylon guitar, electric piano, double bass, brushes.
    'cafe': dict(mode='major', key=48, feels=['bossa'], leads=['keys', 'nylon'], arps=['nylon'], bright=0.45, drums=True,
                 band='acoustic', sevenths=True),
    # A Spanish street band: nylon guitar and marimba over the descending Andalusian chords, hand claps (palmas)
    # where the café's snaps would be.
    'fiesta': dict(mode='minor', key=52, feels=['bossa'], leads=['nylon', 'marimba'], arps=['nylon'], bright=0.65, drums=True,
                   band='acoustic', progressions=[[0, 6, 5, 4]], palmas=True),
    # Synthesisers: for apps that live on a screen at night.
    'pulse': dict(mode='minor', key=45, feels=['four', 'two', 'half'], leads=['square', 'keys'], arps=['square', 'pluck'], bright=0.7, drums=True, pump=True),
    # A piano, strings and a cello in a hall: for a world that is a quiet room.
    'gallery': dict(mode='major', key=50, feels=['none'], leads=['keys'], arps=['keys'], bright=0.4, drums=False, band='chamber', sevenths=True),
    # A worn electric piano, a dusty half-time beat and the record's surface: for a rainy night in town.
    'lofi': dict(mode='minor', key=50, feels=['half'], leads=['keys'], arps=['keys'], bright=0.35, drums=True, band='lofi', sevenths=True),
    # A music box come to life: celesta and glockenspiel over pizzicato strings, building to a bouncy beat.
    'whimsy': dict(mode='major', key=53, feels=['two', 'four'], leads=['celesta', 'glock'], arps=['pizz'], bright=0.75, drums=True, arc='build', hats=0.45),
}
LEADS = {
    'pluck': (lambda f, b: pluck(f, 1.4, bright=b + 0.15), 0.5),
    'keys': (lambda f, b: keys(f, 1.4, bright=b), 0.3),
    'square': (lambda f, b: square(f, 0.7, bright=b), 0.42),
    'marimba': (lambda f, b: marimba(f), 0.5),
    'nylon': (lambda f, b: nylon(f, 1.3, bright=b), 0.62),
    'celesta': (lambda f, b: celesta(f * 2, 1.4), 0.34),
    'glock': (lambda f, b: glock(f * 2, 1.6), 0.26),
    'pizz': (lambda f, b: pizz(f, 0.5), 0.55),
}
# How bright the music is under each of the world's moods.
TONE = {'clear': 1.0, 'golden': 0.92, 'night': 0.8, 'overcast': 0.68, 'rain': 0.55}


def pick(options):
    return options[int(rng.integers(len(options)))]


def write_piece(mood):
    """The piece for this ad: everything the seed decides, within the mood's family."""
    key = mood['key'] + int(rng.integers(-3, 4))
    scale = SCALES[mood['mode']]

    def chord(degree, rich):
        tones = [scale[(degree + k) % 7] + 12 * ((degree + k) // 7) for k in ((0, 2, 4, 6) if rich else (0, 2, 4, 8))]
        bass = 28 + (key + tones[0] - 28) % 12
        voiced = sorted(60 + (key + x - 60) % 12 for x in tones)
        return bass, voiced + [voiced[0] + 12]

    rich = bool(rng.integers(2)) or bool(mood.get('sevenths'))
    # Two octaves and a bit of the pentatonic, from the tonic at or above middle C: indices 0, 5 and 10 are tonics.
    ladder = [60 + key % 12 + p + 12 * o for o in range(3) for p in PENTATONIC[mood['mode']]]

    def melody(rhythm, start):
        idx, out = start, []
        for ch in rhythm:
            if ch == 'x':
                idx = int(np.clip(idx + pick([-2, -1, -1, 1, 1, 2]), 3, 11))
                out.append(ladder[idx])
            else:
                out.append(None)
        return out

    rhythm = pick(RHYTHMS)
    first = melody(rhythm, int(rng.integers(5, 9)))
    # The answering phrase: the same opening, a new ending.
    second = first[:9] + melody(rhythm, int(rng.integers(5, 9)))[9:]
    feel = FEELS[pick(mood['feels'])]
    return dict(
        key=key, ladder=ladder, chords=[chord(d, rich) for d in pick(mood.get('progressions', PROGRESSIONS[mood['mode']]))],
        motif=[first, second], arp=pick(ARPS), lead=pick(mood['leads']), arp_voice=pick(mood['arps']),
        kick=pick(feel['kicks']), claps=pick(feel['claps']), open_every=feel['open_every'], open_on=feel['open_on'],
        accents=pick(HAT_ACCENTS), swing=float(rng.uniform(0.008, 0.024)), clave=pick(CLAVES),
    )


def sections(req):
    """
    How much of the band plays, when: (start, end, level) through the ad.
      1    the opening — pads and a sparse arpeggio
      1.5  a breakdown under a statement — the arpeggio and hats, no kick
      3    the full beat and the melody
      4    the peak — as 3, with the melody doubled an octave up
    A `drop` inside a scene holds it back until that moment, then lets the beat in.
    """
    scenes, dur = req['scenes'], req['duration']
    drops = sorted(req.get('events', {}).get('drops', []))
    levels = [1.0 if i == 0 and len(scenes) > 1 else 1.5 if s['kind'] == 'statement' else 3.0 for i, s in enumerate(scenes)]
    full = [i for i in range(1, len(scenes) - 1) if levels[i] >= 3]
    # The last full scene before the end card is the peak, if there was one to build from.
    if len(full) >= 2:
        levels[full[-1]] = 4.0
    out = []
    for s, lv in zip(scenes, levels):
        drop = next((d for d in drops if s['start'] < d < s['end'] - 0.5), None)
        if drop is None:
            out.append((s['start'], s['end'], lv))
        else:
            out += [(s['start'], drop, min(lv, 1.0)), (drop, s['end'], 3.0)]
    # The beat carries a little way into the end card, then the last chord rings.
    beat_end = min(dur, scenes[-1]['start'] + 2.5) if len(scenes) > 1 else dur
    a, _, lv = out[-1]
    out[-1] = (a, beat_end, 3.0 if len(scenes) > 1 else lv)
    return out, beat_end


def compose(req, n):
    mood = MOODS.get(req['mood'], MOODS['luxe'])
    if mood.get('band') == 'chamber':
        return compose_chamber(req, n, mood)
    if mood.get('band') == 'lofi':
        return compose_lofi(req, n, mood)
    piece = write_piece(mood)
    dur = req['duration']
    scenes = req['scenes']
    t = np.arange(n) / SR
    intro_end = scenes[1]['start'] if len(scenes) > 1 else dur
    outro_start = scenes[-1]['start'] if len(scenes) > 1 else dur
    parts, beat_end = build_sections(req) if mood.get('arc') == 'build' else sections(req)
    level_at = lambda at: next((lv for a, b, lv in parts if a <= at < b), 0.0)
    drums_on = mood['drums']
    # An acoustic band has no synthesiser pad, no 808 and no drum machine: the
    # same parts are played on an electric piano, a double bass and by hand.
    acoustic = mood.get('band') == 'acoustic'
    low = (lambda f, sec: upright(f, max(0.6, sec))) if acoustic else sub808
    lead, lead_gain = LEADS[piece['lead']]
    arp_voice, arp_gain = LEADS[piece['arp_voice']]

    pad, drone, plk, drums, bass, sfx = (np.zeros(n) for _ in range(6))
    bars = int(dur // 2) + 2
    for bar in range(bars):
        root, notes = piece['chords'][bar % 4]
        if bar * 2.0 < beat_end and not acoustic:
            put(pad, pad_chord(notes, 2.4), bar * 2.0, 0.35)
        elif bar * 2.0 < beat_end:
            # The chord on the piano, and answered off the beat once the band is in.
            for when, g in ((0.0, 0.2), (0.75, 0.13), (1.25, 0.11)):
                if when and level_at(bar * 2.0 + when) < 2:
                    continue
                for m in notes[:4]:
                    put(pad, keys(hz(m), 2.0, bright=0.25), bar * 2.0 + when + rng.uniform(0, 0.012), g)

    if mood.get('drone'):
        tonic = 48 + piece['key'] % 12
        for m, g in zip((tonic, tonic + 7, tonic + 12), (0.5, 0.35, 0.25)):
            s = saw(hz(m), dur + 1)[:n]
            drone += filt(s, 'low', 1400) * g * (0.75 + 0.25 * np.sin(2 * np.pi * 0.23 * t + m))
        drone *= np.clip(t / 1.2, 0, 1)

    for step in range(int(beat_end / 0.25)):
        at = step * 0.25
        bar = int(at // 2)
        root, notes = piece['chords'][bar % 4]
        lv = level_at(at)
        if lv >= 3 and drums_on:
            # A phrase is two bars; the two phrases take turns.
            m = piece['motif'][(bar // 2) % 2][step % 16]
            if m is not None:
                put(plk, lead(hz(m), mood['bright']), at, lead_gain)
                if lv >= 4:
                    put(plk, lead(hz(m + 12), mood['bright']), at, lead_gain * 0.4)
        else:
            # The opening is sparse: every other note, until the picture gets going.
            if lv <= 1 and step % 2:
                continue
            note = notes[piece['arp'][step % 8] % len(notes)] + (12 if step % 16 >= 8 else 0)
            put(plk, arp_voice(hz(note), mood['bright'] - 0.1), at, arp_gain * 0.76)

    for bar in range(bars):
        t0 = bar * 2.0
        root, _ = piece['chords'][bar % 4]
        for k in piece['kick']:
            at = t0 + k
            if level_at(at) >= 2:
                put(drums, felt_kick() if acoustic else kick(), at, 0.5 if acoustic else 0.9 if drums_on else 0.45)
                if drums_on and not acoustic:
                    put(bass, sub808(hz(root), 0.45 if k % 1 else 0.7), at, 0.55)
        # The double bass plays the bossa's own line: the root, and the fifth pushed ahead of the beat.
        if acoustic:
            for when, lift in ((0.0, 0), (0.75, 7), (1.0, 0), (1.75, 7)):
                if level_at(t0 + when) >= 2:
                    put(bass, low(hz(root + 12 + lift), 0.7), t0 + when, 0.6)
        # Under the opening, the bass is a single low note a bar: something is coming.
        if drums_on and 0 < level_at(t0) <= 1.5 and t0 < beat_end:
            put(bass, low(hz(root + (12 if acoustic else 0)), 1.5), t0, 0.45 if acoustic else 0.3)
        if not drums_on:
            continue
        if acoustic:
            # By hand: a shaker in eighths, a rim click on the clave, snaps on two and four.
            for e in range(8):
                at = t0 + e * 0.25
                lv = level_at(at)
                if lv >= 1.5:
                    put(drums, shaker(1.0 if e % 2 == 0 else 0.6), at + (piece['swing'] * 1.4 if e % 2 else 0), 0.3 * (1.2 if lv >= 4 else 1))
                if lv >= 4:
                    put(drums, shaker(0.5), at + 0.125, 0.22)
                if lv >= 3 and (e + 8 * (bar % 2)) in piece['clave']:
                    put(drums, rim(), at, 0.42)
            for c in piece['claps']:
                if level_at(t0 + c) >= 3:
                    put(drums, clap() if mood.get('palmas') else finger_snap(), t0 + c, 0.45 if mood.get('palmas') else 0.6)
            continue
        for c in piece['claps']:
            if level_at(t0 + c) >= 3:
                put(drums, clap(), t0 + c, 0.55)
        for h in range(16):
            at = t0 + h * 0.125
            lv = level_at(at)
            swing = piece['swing'] if h % 2 else 0
            vel = piece['accents'][h % 4]
            open_hat = h % piece['open_every'] == piece['open_on']
            if lv >= 3:
                put(drums, hat(open_=open_hat), at + swing, vel * (0.6 if open_hat else 1) * (1.15 if lv >= 4 else 1) * mood.get('hats', 1.0))
            elif lv >= 1.5 and h % 2 == 0:
                put(drums, hat(), at + swing, vel * 0.6 * mood.get('hats', 1.0))
        if mood.get('tabla'):
            for off, f, g in ((0.0, 300, 0.5), (0.375, 420, 0.35), (0.75, 300, 0.4), (1.25, 420, 0.3), (1.5, 360, 0.4)):
                at = t0 + off
                if 0 < level_at(at) < 2:
                    put(drums, tabla(f), at, g)

    # the last chord rings out under the end card
    root, notes = piece['chords'][0]
    put(pad, pad_chord(notes + [notes[0] + 12], 2.4), beat_end, 0.45)
    put(plk, pluck(hz(notes[-1] + 12 if notes[-1] < 70 else notes[-1]), 2.2, bright=0.6), beat_end, 0.6)
    put(bass, low(hz(root + (12 if acoustic else 0)), 1.6), beat_end, 0.5 if drums_on else 0.25)
    if acoustic:
        for k, m in enumerate(notes[:4] + [notes[0] + 12]):
            put(pad, keys(hz(m), 3.0, bright=0.3), beat_end + k * 0.05, 0.22)

    # The pads breathe with the kick while the beat is in.
    if mood.get('pump'):
        playing = np.zeros(n)
        for a, b, lv in parts:
            if lv >= 2:
                playing[int(a * SR):int(b * SR)] = 1
        pad *= 1 - 0.42 * playing * np.exp(-(t % 0.5) / 0.11)

    # the intro opens up from a low-passed start
    open_env = np.clip((t - 0.2) / max(0.5, intro_end - 0.2), 0, 1)
    pad = filt(pad, 'low', 700) * (1 - open_env) + filt(pad, 'low', 3200) * open_env

    # The tone follows the world: darker under rain and cloud, open in clear light.
    tone = np.ones(n)
    for s in scenes:
        tone[int(s['start'] * SR):int(s['end'] * SR)] = TONE.get(s.get('mood'), 1.0)
    tone = fftconvolve(tone, np.ones(SR // 2) / (SR // 2), mode='same')
    melodic = plk
    plk = filt(melodic, 'low', 1500) * (1 - tone) + melodic * tone

    # Every change of level is a moment: a rise is built up to and lands hard, a
    # fall lets go. A build is as long as it has room for, so its peak is the cut.
    edges = [(parts[i][1], parts[i][2], parts[i + 1][2]) for i in range(len(parts) - 1)]
    for i, (at, before, after) in enumerate(edges):
        room = at - (edges[i - 1][0] if i else 0)
        rise = min(1.3, max(0.6, room - 0.5))
        if acoustic:
            # No machines here either: a brush swept up to the cut, a rim shot on it, a shaker roll into the band.
            put(sfx, brush_swell(min(rise, 0.6)), at - min(rise, 0.6), 0.3)
            put(drums, rim(), at, 0.5 if after >= before else 0.25)
            if after > before and after >= 3:
                for k in range(6):
                    put(drums, shaker(0.5 + k * 0.1), at - 0.5 + k * 0.0833, 0.34)
        elif after > before:
            put(sfx, whoosh(rise), at - rise, 0.4)
            put(sfx, impact(), at, 0.7 if drums_on else 0.3)
            if drums_on and after >= 3:
                for off, g in ((0.5, 0.16), (0.375, 0.2), (0.25, 0.26), (0.1875, 0.3), (0.125, 0.36), (0.0625, 0.44)):
                    put(drums, snare(), at - off, g)
        elif after < before:
            put(sfx, whoosh(0.9, rise=False), at, 0.3)
            put(sfx, impact(), at, 0.3)
        else:
            put(sfx, whoosh(rise), at - rise, 0.3)
            put(sfx, impact(), at, 0.45 if drums_on else 0.25)

    ladder = piece['ladder']
    ev = req.get('events', {})
    for at in ev.get('ticks', []):
        put(sfx, filt(tabla(900, 0.3), 'high', 600), at, 0.12)
    for at in ev.get('swooshes', []):
        put(sfx, rustle(0.3) if acoustic else whoosh(0.5, rise=False), at, 0.3 if acoustic else 0.25)
    for i, at in enumerate(ev.get('chimes', [])):
        put(sfx, bell(hz(ladder[10 + i % 4]), 1.6), at, 0.08)
    # The sounds of real things, dry and close: they are on the table, not in the hall.
    foley = np.zeros(n)
    for at in ev.get('rustles', []):
        put(foley, rustle(0.4), at - 0.05, 0.95)
    for at in ev.get('slaps', []):
        put(foley, slap(), at - 0.01, 1.5)
    for i, at in enumerate(ev.get('clinks', [])):
        put(foley, clink(3100 + 420 * (i % 3), 16 if i % 2 else 11), at, 0.55)
    for at in ev.get('scribbles', []):
        put(foley, scribble(0.5), at, 0.7)
    for at in ev.get('kachings', []):
        put(foley, kaching(), at, 0.55)
    for at in ev.get('flaps', []):
        put(foley, flutter(), at, 1.5)
    for at in ev.get('dings', []):
        put(foley, ding(), at, 1.1)
    for at in ev.get('clicks', []):
        put(foley, lamp_click(), at, 0.9)
    for at in ev.get('magic', []):
        put(sfx, magic(60 + piece['key'] % 12), at - 0.05, 0.32)
    for at in ev.get('thuds', []):
        put(foley, thud(), at, 1.0)
    # Recorded calls: the ad's own sounds, beside its audio folder.
    sounds = os.path.join(os.path.dirname(req['out']), '..', 'captures', 'sounds')
    for at, name, gain in ev.get('samples', []):
        f = os.path.join(sounds, f'{name}.wav')
        if os.path.exists(f):
            put(foley, load_sample(f), at, 0.75 * gain)
    for at in ev.get('hits', []):
        put(sfx, impact(), at, 0.4)
    for at in ev.get('snaps', []):
        put(sfx, shutter(), at - 0.03, 0.55)
    # A climb is played: up the scale, a note a step, arriving on the tonic.
    climbs = sorted(ev.get('climbs', []))
    for i, at in enumerate(climbs):
        note = ladder[max(0, 10 - 2 * (len(climbs) - 1 - i))]
        put(sfx, bell(hz(note), 1.8), at, 0.14)
        put(plk, lead(hz(note), mood['bright']), at, lead_gain * 0.9)
    if len(scenes) > 1:
        put(sfx, bell(hz(ladder[10]), 3.5), outro_start + 0.35, 0.16)
        put(sfx, bell(hz(ladder[13]), 3.0), outro_start + 0.4, 0.08)

    # A warm pad: the raw sawtooth chords, low-passed, so they hum softly instead of buzzing (asked for by the Shorts).
    if req.get('warm'):
        pad = filt(filt(pad, 'low', 900), 'low', 1400) * 1.4

    def widen(x, ms=11):
        d = int(ms / 1000 * SR)
        return np.stack([x, np.concatenate([np.zeros(d), x[:-d]])]) * 0.7

    mono = lambda x: np.stack([x, x]) * 0.707
    return (
        widen(reverb(pad, 2.8, 0.35)) * 0.8
        + widen(reverb(filt(drone, 'high', 90), 3.0, 0.3)) * 0.22
        + widen(reverb(plk, 2.0, 0.3), 17) * 0.9
        + mono(reverb(drums, 1.0, 0.12)) * 0.9
        + mono(filt(bass, 'low', 180)) * 0.95
        + widen(reverb(sfx, 2.4, 0.3), 7)
        + widen(reverb(foley, 0.5, 0.1), 5) * 1.1
    ), piece


# ------------------------------------------------------- a chamber ensemble ---
def piano(freq, sec=2.6, vel=0.6):
    """A grand piano: stretched partials that die away at different rates, a pair of strings beating, the hammer."""
    t = t_axis(sec)
    out = np.zeros_like(t)
    B = 0.00032
    for k in range(1, 11):
        f = k * freq * np.sqrt(1 + B * k * k)
        if f > 16000:
            break
        amp = k ** -1.25 * np.exp(-(k - 1) * (0.55 - 0.3 * vel))
        fast, slow = 1.4 + 0.4 * k + freq / 700, 0.32 + 0.1 * k + freq / 2400
        env = 0.62 * np.exp(-t * fast) + 0.38 * np.exp(-t * slow)
        out += amp * env * (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 1.0007 * t + 1.1))
    hammer = filt(rng.standard_normal(len(t)), 'band', [400, 2500 + 2500 * vel]) * np.exp(-t * 160) * 0.12
    tail = np.clip((sec - t) / 0.2, 0, 1)
    return (out * 0.6 + hammer) * np.minimum(1, t / 0.0015) * tail * (0.35 + 0.65 * vel)


def bowed(freq, sec, attack=0.5, bright=2200, voices=4, vib=0.0028):
    """Bowed strings: detuned saws, a slow vibrato that arrives after the note, and the bow's swell."""
    t = t_axis(sec)
    out = np.zeros_like(t)
    for v in range(voices):
        cents = (v - (voices - 1) / 2) * 5 + rng.uniform(-1.5, 1.5)
        rate = 5.0 + rng.uniform(-0.4, 0.4)
        depth = vib * np.clip((t - 0.25) / 0.6, 0, 1)
        f = freq * 2 ** (cents / 1200) * (1 + depth * np.sin(2 * np.pi * rate * t + rng.uniform(0, 6.28)))
        ph = np.cumsum(f) / SR
        out += 2 * (ph % 1) - 1
    out = filt(filt(out, 'low', bright), 'high', freq * 0.7)
    env = np.clip(t / attack, 0, 1) ** 1.5 * np.clip((sec - t) / min(0.8, sec * 0.4), 0, 1)
    return out / voices * env


def cello(freq, sec):
    return filt(bowed(freq, sec, attack=0.14, bright=1300, voices=2, vib=0.004), 'band', [60, 1800]) * 1.4


def footstep(weight=1.0):
    """A shoe on polished concrete: the heel's knock, the sole's click, a short scuff."""
    t = t_axis(0.35)
    f = 70 + 40 * np.exp(-t * 60)
    heel = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 34) * 0.7
    click = filt(rng.standard_normal(len(t)), 'band', [1400, 5200]) * np.exp(-t * 140) * 0.55
    off = 0.05 + rng.uniform(0, 0.02)
    scuff = filt(rng.standard_normal(len(t)), 'band', [700, 3200]) * np.where(t > off, np.exp(-(t - off) * 45), 0) * 0.16
    return (heel + click + scuff) * weight * np.minimum(1, t / 0.001)


def clunk():
    """A gallery light switched on: the breaker's snap, the fitting's knock, the lamp settling with a hum."""
    t = t_axis(0.9)
    snap = filt(rng.standard_normal(len(t)), 'band', [1800, 7000]) * np.exp(-t * 260)
    knock = np.sin(2 * np.pi * (120 + 60 * np.exp(-t * 50)) * t) * np.exp(-t * 26) * 0.8
    ring = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, a, d in ((910, 0.25, 18), (1530, 0.15, 24), (2410, 0.08, 30)))
    hum = sum(np.sin(2 * np.pi * 100 * k * t) / k for k in (1, 2, 3)) * np.clip((t - 0.02) / 0.05, 0, 1) * np.exp(-t * 4.5) * 0.06
    return (snap + knock + ring + hum) * np.minimum(1, t / 0.0008)


def room_tone(n):
    """A large quiet room: air handling, far away."""
    x = filt(rng.standard_normal(n), 'low', 260) * 1.6 + filt(rng.standard_normal(n), 'band', [2000, 6000]) * 0.05
    return x * (0.85 + 0.15 * np.sin(2 * np.pi * 0.07 * np.arange(n) / SR))


def arc_sections(req):
    """
    A slow build across a run of exhibits: a hush for the opening, each scene
    after it a step fuller up to the last before the end card's own; that one
    drops back to almost nothing (it is a question, not a peak), and the end
    card resolves.
    """
    scenes, dur = req['scenes'], req['duration']
    k = len(scenes)
    middle = list(range(1, k - 1))
    hush = middle[-1] if len(middle) >= 3 else None
    ramp = [i for i in middle if i != hush]
    levels = [1.0] * k
    for j, i in enumerate(ramp):
        levels[i] = 2.0 + 2.0 * j / max(1, len(ramp) - 1)
    if hush is not None:
        levels[hush] = 1.5
    levels[-1] = 3.0 if k > 1 else 1.0
    beat_end = min(dur, scenes[-1]['start'] + 2.5) if k > 1 else dur
    parts = [(s['start'], s['end'], lv) for s, lv in zip(scenes, levels)]
    a, _, lv = parts[-1]
    parts[-1] = (a, beat_end, lv)
    return parts, beat_end


def compose_chamber(req, n, mood):
    """
    A piano, a string section and a cello in a hall: no drums, no synthesisers,
    no whooshes. The piano carries the piece; the strings come in as it builds
    and swell into each cut; the room is heard between the notes, and the
    footsteps and the lights are in it.
    """
    piece = write_piece(mood)
    dur = req['duration']
    scenes = req['scenes']
    parts, beat_end = arc_sections(req)
    level_at = lambda at: next((lv for a, b, lv in parts if a <= at < b), 0.0)
    keys_, strings, low, foley = (np.zeros(n) for _ in range(4))
    hum = lambda: rng.uniform(-0.008, 0.008)

    for bar in range(int(beat_end // 2) + 1):
        t0 = bar * 2.0
        root, notes = piece['chords'][bar % 4]
        lv = level_at(t0)
        if lv <= 0:
            continue
        # The strings hold the chord once the piece has started to build.
        if lv >= 1.5:
            for m in notes[:4]:
                put(strings, bowed(hz(m), 2.25, attack=0.7), t0, 0.1 * (0.6 + 0.25 * lv))
        if lv >= 3.5:
            for m in notes[:3]:
                put(strings, bowed(hz(m + 12), 2.25, attack=0.5, bright=3200), t0, 0.07)
        # The cello: a long root, then root and fifth as it gathers pace.
        if lv >= 2:
            if lv >= 3:
                put(low, cello(hz(root + 12), 1.0), t0, 0.5)
                put(low, cello(hz(root + 19), 0.95), t0 + 1.0, 0.42)
            else:
                put(low, cello(hz(root + 12), 2.0), t0, 0.5)
        if lv >= 3.5:
            put(low, felt_kick(), t0, 0.35)
        # The piano's left hand: the root, low, to start each bar.
        put(keys_, piano(hz(root + 24), 2.6, 0.45 + 0.08 * lv), t0 + hum(), 0.5)

    for step in range(int(beat_end / 0.25)):
        at = step * 0.25
        bar = int(at // 2)
        root, notes = piece['chords'][bar % 4]
        lv = level_at(at)
        if lv <= 0:
            continue
        # The right hand: the chord broken, in quarters at first, then eighths.
        if lv < 2 and step % 2:
            continue
        low_octave = -12 if lv >= 3 else 0
        note = notes[piece['arp'][step % 8] % len(notes)] + low_octave
        vel = (0.32 + 0.06 * lv) * (1.15 if step % 4 == 0 else 1) + rng.uniform(-0.05, 0.05)
        put(keys_, piano(hz(note), 2.2, vel), at + hum(), 0.32)
        # Over it, from the middle of the build, the melody.
        if lv >= 3:
            m = piece['motif'][(bar // 2) % 2][step % 16]
            if m is not None:
                put(keys_, piano(hz(m + 12), 2.4, 0.72 + rng.uniform(-0.05, 0.05)), at + hum(), 0.5)
                if lv >= 3.5:
                    put(strings, bowed(hz(m), 0.6, attack=0.08, bright=3600, voices=3), at, 0.08)

    # Into each cut that builds, the strings swell; one that falls back gets a single low note.
    for i in range(len(parts) - 1):
        at, before, after = parts[i][1], parts[i][2], parts[i + 1][2]
        root, notes = piece['chords'][int(at // 2) % 4]
        if after > before:
            for m in notes[:3]:
                sw = bowed(hz(m), 1.2, attack=1.1) * np.linspace(0.3, 1, int(1.2 * SR))
                put(strings, sw, at - 1.1, 0.12)
        else:
            put(keys_, piano(hz(root + 12), 3.0, 0.5), at, 0.6)

    # The end: a chord rolled up the keyboard, and the strings left ringing under it.
    root, notes = piece['chords'][0]
    for k, m in enumerate([root + 24] + notes[:4] + [notes[0] + 12]):
        put(keys_, piano(hz(m), 4.5, 0.55), beat_end + k * 0.07, 0.42)
    for m in notes[:4]:
        put(strings, bowed(hz(m), max(1.0, dur - beat_end + 0.5), attack=0.4), beat_end, 0.12)
    put(low, cello(hz(root + 12), max(1.0, dur - beat_end + 0.5)), beat_end, 0.45)

    ev = req.get('events', {})
    ladder = piece['ladder']
    for i, at in enumerate(ev.get('chimes', [])):
        put(keys_, piano(hz(ladder[10 + i % 3] + 12), 2.5, 0.5), at, 0.3)
    for i, at in enumerate(ev.get('steps', [])):
        put(foley, footstep(0.8 + 0.2 * (i % 2)), at + rng.uniform(-0.01, 0.01), 1.0)
    for at in ev.get('clunks', []):
        put(foley, clunk(), at, 1.25)

    # The tone follows the world, as in every piece.
    tone = np.ones(n)
    for s in scenes:
        tone[int(s['start'] * SR):int(s['end'] * SR)] = TONE.get(s.get('mood'), 1.0)
    tone = fftconvolve(tone, np.ones(SR // 2) / (SR // 2), mode='same')
    keys_ = filt(keys_, 'low', 2400) * (1 - tone) + keys_ * tone

    def widen(x, ms=11):
        d = int(ms / 1000 * SR)
        return np.stack([x, np.concatenate([np.zeros(d), x[:-d]])]) * 0.7

    mono = lambda x: np.stack([x, x]) * 0.707
    return (
        widen(reverb(keys_, 3.2, 0.34, pre=0.03, bright=5200), 13) * 1.0
        + widen(reverb(strings, 3.6, 0.45, pre=0.04, bright=4200), 19) * 0.9
        + mono(reverb(filt(low, 'low', 1600), 2.8, 0.3)) * 0.8
        # The room is big and hard: the footsteps and the lights ring in it.
        + widen(reverb(foley, 1.6, 0.32, pre=0.012, bright=7000), 5) * 1.0
        + mono(room_tone(n)) * 0.012
    ), piece


# ------------------------------------------------------------ a rainy night ---
def rhodes(freq, sec=1.8, vel=0.5):
    """An electric piano: a bell-like tine over a soft body, the tine fading first."""
    t = t_axis(sec)
    body = np.sin(2 * np.pi * freq * t) + 0.18 * np.sin(4 * np.pi * freq * t)
    tine = np.sin(2 * np.pi * freq * 7.02 * t) * np.exp(-t * 14) * (0.12 + 0.25 * vel)
    trem = 1 + 0.12 * np.sin(2 * np.pi * 4.6 * t)
    env = np.exp(-t * 1.4) * np.minimum(1, t / 0.004) * np.clip((sec - t) / 0.25, 0, 1)
    return (body * trem + tine) * env * (0.4 + 0.6 * vel)


def dusty_kick():
    t = t_axis(0.42)
    f = 48 + 70 * np.exp(-t * 32)
    return np.tanh(2.2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)) * 0.9


def dusty_snare():
    """A snare sampled off an old record: a short crack and a lot of room, the top rolled off."""
    t = t_axis(0.35)
    crack = filt(rng.standard_normal(len(t)), 'band', [900, 5200]) * np.exp(-t * 26)
    body = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 30) * 0.5
    return filt(crack + body, 'low', 5500) * 0.8


def soft_hat(open_=False):
    t = t_axis(0.18 if open_ else 0.05)
    return filt(rng.standard_normal(len(t)), 'band', [6000, 11000]) * np.exp(-t * (18 if open_ else 90)) * 0.5


def crackle(n):
    """The record's surface: hiss, and pops at random."""
    out = filt(rng.standard_normal(n), 'band', [1500, 9000]) * 0.03
    for at in rng.integers(0, n, int(n / SR * 9)):
        k = rng.uniform(0.2, 1.0)
        m = min(n - at, 200)
        out[at:at + m] += filt(rng.standard_normal(m), 'high', 2500) * np.exp(-np.arange(m) / 20) * k * 0.3
    return out


def rain_bed(n):
    """Rain on a street: a wash of water, the patter on hard surfaces, drips from somewhere near."""
    wash = filt(rng.standard_normal(n), 'band', [400, 7000]) * 0.5
    wash *= 0.85 + 0.15 * np.sin(2 * np.pi * 0.11 * np.arange(n) / SR + 1.0)
    patter = np.zeros(n)
    for at in rng.integers(0, n, int(n / SR * 140)):
        m = min(n - at, 300)
        patter[at:at + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / rng.uniform(15, 60)) * rng.uniform(0.1, 0.6)
    patter = filt(patter, 'band', [1500, 9000])
    drips = np.zeros(n)
    for at in rng.integers(0, n, int(n / SR * 1.6)):
        m = min(n - at, int(0.12 * SR))
        tt = np.arange(m) / SR
        drips[at:at + m] += np.sin(2 * np.pi * (rng.uniform(900, 1700) + 900 * np.exp(-tt * 60)) * tt) * np.exp(-tt * 45) * 0.5
    return wash + patter * 0.8 + drips * 0.6


def car_swish(sec=2.2):
    """A car going by on a wet road: tyres hissing through water, rising and falling past."""
    t = t_axis(sec)
    pass_at = sec * 0.55
    near = np.exp(-((t - pass_at) / (sec * 0.22)) ** 2)
    hiss = filt(rng.standard_normal(len(t)), 'band', [700, 6500]) * near
    spray = filt(rng.standard_normal(len(t)), 'high', 3500) * near ** 2 * 0.6
    engine = np.sin(2 * np.pi * np.cumsum(70 + 18 * np.tanh((pass_at - t) * 3)) / SR) * near * 0.25
    pan = np.tanh((t - pass_at) * 2.5)
    mono = hiss + spray + engine
    return mono, pan


def shop_bell():
    """The bell over a shop door, on its spring: struck, struck again, rattling to rest."""
    t = t_axis(1.6)
    out = np.zeros_like(t)
    for k, (at, g) in enumerate(((0.0, 1.0), (0.09, 0.7), (0.17, 0.55), (0.27, 0.38), (0.4, 0.25), (0.55, 0.14))):
        ring = np.where(t >= at, np.exp(-(t - at) * 6.5), 0)
        for ratio, amp in ((1, 1.0), (2.76, 0.45), (5.4, 0.22)):
            out += np.sin(2 * np.pi * 2350 * ratio * (1 + 0.004 * k) * t) * ring * amp * g
    return out * 0.35


def neon_buzz(sec=2.0):
    """A neon tube striking: stutters, then a steady hum that settles back."""
    t = t_axis(sec)
    gate = np.interp(t, [0, 0.06, 0.061, 0.12, 0.121, 0.2, 0.201, 0.26, 0.261, sec], [0.7, 0.7, 0.1, 0.1, 0.9, 0.9, 0.3, 0.3, 1, 1])
    hum = sum(np.sin(2 * np.pi * 100 * k * t) / k ** 0.8 for k in range(1, 9))
    crack = filt(rng.standard_normal(len(t)), 'high', 3000) * (t < 0.3) * 0.5
    return (hum * 0.25 + crack) * gate * (0.35 + 0.65 * np.exp(-t * 2.2))


def compose_lofi(req, n, mood):
    """
    Lo-fi for a wet night: a worn electric piano on minor sevenths and ninths,
    a half-time beat swung lazily, a sub bass, and the hiss of the record, all
    on tape that wavers. It builds as the shops do and drops back for the last
    before the end card, as the gallery's does; the street is heard throughout.
    """
    piece = write_piece(mood)
    dur = req['duration']
    scenes = req['scenes']
    parts, beat_end = arc_sections(req)
    level_at = lambda at: next((lv for a, b, lv in parts if a <= at < b), 0.0)
    t = np.arange(n) / SR
    keys_, drums, bass, lead = (np.zeros(n) for _ in range(4))
    swing = 0.045

    for bar in range(int(beat_end // 2) + 1):
        t0 = bar * 2.0
        root, notes = piece['chords'][bar % 4]
        lv = level_at(t0)
        if lv <= 0:
            continue
        # The chord, rolled a little, held for the bar; a ninth on top once the beat is in.
        voicing = notes[:4] + ([notes[1] + 12] if lv >= 2 else [])
        for k, m in enumerate(voicing):
            put(keys_, rhodes(hz(m), 2.1, 0.32 + 0.05 * lv), t0 + k * 0.018 + rng.uniform(0, 0.01), 0.34)
        if lv >= 2.5:
            for m in voicing[1:4]:
                put(keys_, rhodes(hz(m), 0.9, 0.3), t0 + 1.25 + swing, 0.12)
        # The beat: kick on one and the and-of-two, the snare on three, laid back.
        if lv >= 2:
            for k in (0.0, 0.75 + swing, 1.25 if bar % 2 else None):
                if k is not None:
                    put(drums, dusty_kick(), t0 + k, 0.8)
            put(drums, dusty_snare(), t0 + 1.0 + 0.012, 0.7)
            put(bass, sub808(hz(root), 0.9), t0, 0.5)
            put(bass, sub808(hz(root + (7 if bar % 2 else 0)), 0.5), t0 + 0.75 + swing, 0.38)
        if lv >= 1.5:
            for h in range(8):
                at = t0 + h * 0.25 + (swing if h % 2 else 0)
                put(drums, soft_hat(open_=(h == 7 and lv >= 3)), at, (0.32 if h % 2 else 0.45) * (0.6 if lv < 2 else 1))
        if lv >= 3.5:
            for at in (t0 + 0.5, t0 + 1.5):
                put(drums, rim(), at + swing, 0.22)
        # The tune, sparse, from the middle of the build.
        if lv >= 3:
            for step in range(8):
                m = piece['motif'][(bar // 2) % 2][(bar % 2) * 8 + step]
                if m is not None and step % 2 == 0:
                    put(lead, rhodes(hz(m + 12), 1.2, 0.55), t0 + step * 0.25 + (swing if step % 2 else 0), 0.3)

    # The last chord rings under the end card, and the record keeps turning.
    root, notes = piece['chords'][0]
    for k, m in enumerate(notes[:4] + [notes[1] + 12]):
        put(keys_, rhodes(hz(m), max(1.5, dur - beat_end + 0.4), 0.4), beat_end + k * 0.05, 0.24)
    put(bass, sub808(hz(root), 1.6), beat_end, 0.45)

    # The street, close to the microphone.
    street = rain_bed(n) * 0.045
    ev = req.get('events', {})
    left, right = np.zeros(n), np.zeros(n)
    for at in ev.get('swishes', []):
        mono, pan = car_swish(2.2)
        i = int(max(0, at - 1.2) * SR)
        j = min(n, i + len(mono))
        left[i:j] += mono[: j - i] * (1 - pan[: j - i]) * 0.5 * 0.16
        right[i:j] += mono[: j - i] * (1 + pan[: j - i]) * 0.5 * 0.16
    foley = np.zeros(n)
    for at in ev.get('bells', []):
        put(foley, shop_bell(), at, 1.8)
    for at in ev.get('buzzes', []):
        put(foley, neon_buzz(2.0), at, 0.5)
    for at in ev.get('clunks', []):
        put(foley, clunk(), at, 0.9)
    for i, at in enumerate(ev.get('chimes', [])):
        put(lead, rhodes(hz(piece['ladder'][10 + i % 3] + 12), 2.0, 0.5), at, 0.3)

    # Tape: everything musical wavers a touch in pitch, and the top is rolled off.
    music = keys_ * 1.0 + lead * 0.9
    wow = (0.0016 * (1 + np.sin(2 * np.pi * 0.55 * t)) + 0.0004 * np.sin(2 * np.pi * 6.1 * t)) * SR
    music = np.interp(np.arange(n) - wow, np.arange(n), music)
    music = filt(music, 'low', 3800)

    def widen(x, ms=11):
        d = int(ms / 1000 * SR)
        return np.stack([x, np.concatenate([np.zeros(d), x[:-d]])]) * 0.7

    mono = lambda x: np.stack([x, x]) * 0.707
    return (
        widen(reverb(music, 1.8, 0.28, bright=4500), 14)
        + mono(reverb(filt(drums, 'low', 7000), 0.8, 0.18)) * 0.85
        + mono(filt(bass, 'low', 160)) * 0.85
        + widen(crackle(n), 9) * 0.35
        + widen(street, 23) * 1.0
        + np.stack([left, right]) * 0.9
        + widen(reverb(foley, 1.2, 0.25, bright=7500), 5)
    ), piece


# ------------------------------------------------------------- a music box ---
def celesta(freq, sec=1.4):
    """A celesta: a struck metal bar in a wooden box, soft and bell-like, the octave above it ringing too."""
    t = t_axis(sec)
    tone = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 6) + 0.12 * np.sin(2 * np.pi * freq * 3.98 * t) * np.exp(-t * 14)
    return tone * np.exp(-t * 3.2) * np.minimum(1, t / 0.002) * np.clip((sec - t) / 0.1, 0, 1)


def glock(freq, sec=1.6):
    """A glockenspiel: brighter and longer than the celesta, with the bar's own clang."""
    t = t_axis(sec)
    tone = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-t * 4) + 0.1 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-t * 9)
    return tone * np.exp(-t * 2.2) * np.minimum(1, t / 0.0015) * np.clip((sec - t) / 0.12, 0, 1)


def pizz(freq, sec=0.5):
    """Plucked strings: a short pluck with a woody body."""
    return filt(pluck(freq, sec, bright=0.45, decay=0.985), 'low', 3200) * np.exp(-t_axis(sec) * 3)


def lamp_click():
    """A lamp's switch: the press and the catch."""
    t = t_axis(0.12)
    out = np.zeros_like(t)
    for at, g, f in ((0.0, 1.0, 3200), (0.028, 0.7, 2100)):
        out += filt(rng.standard_normal(len(t)), 'band', [f * 0.6, f * 1.8]) * np.where(t >= at, np.exp(-(t - at) * 260), 0) * g
    return out


def magic(key_note):
    """A shadow coming alive: a quick run up the bells and a shimmer of sparkle."""
    t = t_axis(1.6)
    out = np.zeros_like(t)
    for k, step in enumerate((0, 4, 7, 12, 16, 19, 24)):
        put(out, celesta(hz(key_note + 12 + step), 1.0), k * 0.055, 0.5 - k * 0.03)
    sparkle = np.zeros_like(t)
    for at in rng.uniform(0, 0.9, 40):
        n = int(0.02 * SR)
        i = int(at * SR)
        sparkle[i:i + n] += np.sin(2 * np.pi * rng.uniform(5000, 9000) * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 260) * rng.uniform(0.1, 0.4)
    return out + sparkle * np.clip(1 - t / 1.2, 0, 1)


def thud():
    """Something very heavy landing on a wooden floor."""
    t = t_axis(0.8)
    f = 38 + 50 * np.exp(-t * 14)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6)
    knock = filt(rng.standard_normal(len(t)), 'band', [150, 900]) * np.exp(-t * 30) * 0.5
    return np.tanh(1.6 * (boom + knock))


def load_sample(path):
    v, vsr = sf.read(path)
    if v.ndim > 1:
        v = v.mean(axis=1)
    if vsr != SR:
        v = resample_poly(v, SR, vsr)
    v = v / (np.max(np.abs(v)) + 1e-9)
    fade = int(0.03 * SR)
    v[-fade:] *= np.linspace(1, 0, fade)
    return v


def build_sections(req):
    """
    For a story told in beats that each top the last: a sparse opening, every scene
    after it a step fuller, the last before the end card at the peak, and the end
    card resolving.
    """
    scenes, dur = req['scenes'], req['duration']
    k = len(scenes)
    # The opening already has its beat: a promo has to be moving from its first second.
    levels = ([2.0] + [2.5 + 1.5 * j / max(1, k - 3) for j in range(k - 2)] + [3.0])[:k]
    beat_end = min(dur, scenes[-1]['start'] + 2.5) if k > 1 else dur
    parts = [(s['start'], s['end'], lv) for s, lv in zip(scenes, levels)]
    a, _, lv = parts[-1]
    parts[-1] = (a, beat_end, lv)
    return parts, beat_end


def bed_track(req, n):
    """The given music, looped to length, under the ad's own sound design."""
    b, bsr = sf.read(req['bed'], always_2d=True)
    b = b.T[:2]
    if b.shape[0] == 1:
        b = np.vstack([b, b])
    if bsr != SR:
        b = np.stack([resample_poly(c, SR, bsr) for c in b])
    bed = np.tile(b, int(np.ceil(n / b.shape[1])))[:, :n]
    bed = bed * np.clip(np.arange(n) / (0.6 * SR), 0, 1)
    sfx = np.zeros(n)
    for s in req['scenes'][1:]:
        put(sfx, whoosh(0.7), s['start'] - 0.55, 0.22)
    ev = req.get('events', {})
    for at in ev.get('swooshes', []):
        put(sfx, whoosh(0.5, rise=False), at, 0.18)
    for i, at in enumerate(ev.get('chimes', [])):
        put(sfx, bell(hz(81 + (0, 3, 5, 7)[i % 4]), 1.6), at, 0.05)
    wet = reverb(sfx, 2.0, 0.3)
    return bed + np.stack([wet, wet]) * 0.6


def voice_track(req, n):
    voice = np.zeros(n)
    for line in req.get('voice', []):
        v, vsr = sf.read(line['file'])
        if v.ndim > 1:
            v = v.mean(axis=1)
        v = resample_poly(v, SR, vsr)
        v = filt(v, 'high', 90)
        v = v / (np.max(np.abs(v)) + 1e-9)
        put(voice, v, line['at'])
    if not np.any(voice):
        return None
    env = np.sqrt(fftconvolve(voice ** 2, np.ones(480) / 480, mode='same').clip(0))
    voice = voice / np.maximum(1, (env / 0.18) ** 0.5)
    voice = voice + filt(voice, 'band', [2500, 6000]) * 0.25
    return reverb(voice, 0.9, 0.08, bright=5000)


def main():
    global rng
    req = json.load(sys.stdin)
    rng = np.random.default_rng(int(req.get('seed', 11)) % (2 ** 32))
    dur = float(req['duration'])
    n = int(dur * SR) + SR
    t = np.arange(n) / SR
    fade = np.clip((dur - t) / 0.8, 0, 1)

    voice = voice_track(req, n)
    piece = None
    if req.get('bed'):
        music = bed_track(req, n)
    elif req.get('mood', 'none') != 'none':
        music, piece = compose(req, n)
    else:
        music = None

    if music is not None:
        music /= np.max(np.abs(music)) + 1e-9
    if voice is not None:
        voice /= np.max(np.abs(voice)) + 1e-9
        if music is not None:
            venv = fftconvolve(np.abs(voice), np.ones(SR // 8) / (SR // 8), mode='same')
            music = music * (1 - 0.55 * np.clip(venv / (np.max(venv) * 0.35), 0, 1))

    mix = np.zeros((2, n))
    if music is not None:
        mix += music * 0.55
    if voice is not None:
        mix += np.stack([voice, voice]) * 0.72
    mix = np.tanh(mix * fade * 1.1) / np.tanh(1.1)
    sf.write(req['out'], mix[:, : int(dur * SR)].T, SR, subtype='PCM_24')
    if voice is not None and req.get('voiceOut'):
        vo = np.stack([voice, voice]) * 0.72 * fade
        sf.write(req['voiceOut'], vo[:, : int(dur * SR)].T, SR, subtype='PCM_24')
    # What was written, for the log: the key as a MIDI note, and the choices made.
    wrote = piece and {k: piece[k] for k in ('key', 'lead', 'arp_voice', 'kick', 'claps')}
    json.dump({'voice': voice is not None, 'music': music is not None, 'piece': wrote}, sys.stdout)


if __name__ == '__main__':
    main()
