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


KINDS = {"mallet": mallet, "clack": clack, "glass": glass, "thud": thud, "pop": pop, "tick": tick, "click": click, "scrape": scrape, "chime": chime, "crowd": crowd, "engine": engine, "honk": honk, "rustle": rustle, "boing": boing, "trombone": trombone, "kaching": kaching, "slap": slap, "creak": creak, "snip": snip, "whoosh": whoosh, "roll": roll}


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


def narration(lines, n):
    """The voice, in the middle, and where in time it is speaking (0 to 1)."""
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
    voice = voice + band(voice, 3000, 7000) * 0.22
    speaking = np.clip(fftconvolve(spoken.astype(float), np.ones(SR // 5) / (SR // 5), mode="same") * 1.6, 0, 1)
    return voice / np.sqrt((voice[spoken] ** 2).mean()), speaking, spoken


def narrated(job, sfx, n):
    """The mix of a Short that is spoken: voice, then its sounds, then its music."""
    voice, speaking, spoken = narration(job["voice"], n)
    # Levels are against the voice at 1: the sounds peak near its peaks, the music sits 18dB under it and 6 more while it speaks.
    mix = np.stack([voice, voice], axis=1) * 0.707 + sfx / max(1e-9, np.abs(sfx).max()) * 4.2 * float(job.get("soundLevel", 1))
    report = {"voice dB": 0.0, "sounds dB": round(rms_db(sfx / max(1e-9, np.abs(sfx).max()) * 4.2) - rms_db(voice[spoken]), 1)}
    if job.get("bed"):
        bed, rate = sf.read(job["bed"], always_2d=True)
        bed = np.stack([resample_poly(bed[:, c], SR, rate) for c in range(2)], axis=1)[:n] if rate != SR else bed[:n, :2]
        bed = np.pad(bed, ((0, n - len(bed)), (0, 0)))
        bed = bed / max(1e-9, np.sqrt((bed**2).mean())) * 0.125 * float(job.get("musicLevel", 1))
        mix += bed * (1 - 0.5 * speaking)[:, None]
        report["music dB under voice"] = round(rms_db((bed * (1 - 0.5 * speaking)[:, None])[spoken]) - rms_db(voice[spoken]) + 3, 1)
    # To YouTube's loudness, with the peaks that would clip rounded off rather than cut.
    for _ in range(3):
        mix *= 10 ** ((-14 - loudness(mix)) / 20)
        mix = np.where(np.abs(mix) > 0.6, np.sign(mix) * (0.6 + 0.29 * np.tanh((np.abs(mix) - 0.6) / 0.29)), mix)
    report.update({"LUFS": round(float(loudness(mix)), 1), "peak dBFS": round(20 * np.log10(np.abs(mix).max()), 1), "spoken": f"{spoken.mean() * 100:.0f}% of the time"})
    return mix, report


def main():
    job = json.load(sys.stdin)
    n = int(float(job["duration"]) * SR)
    tail = 2 * SR
    mix = np.zeros((n + tail, 2))
    for e in job["events"]:
        put(mix, KINDS[e["kind"]](e), float(e["t"]), float(e.get("gain", 0.5)), float(e.get("pan", 0)))

    ir = room()
    wet = np.stack([fftconvolve(mix[:, c], ir[:, c])[: len(mix)] for c in range(2)], axis=1)
    mix = mix + wet * 0.16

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
    mix += air[:n] / np.abs(air[:n]).max() * 0.004

    # Level by how loud it is, not by its highest peak: a Short of sparse pops is pushed up
    # into the limiter, one of many overlapping notes is held back so it never gets harsh.
    # The ceiling leaves headroom for the AAC encoder, which overshoots a limited peak.
    mix = mix / max(1e-9, np.abs(mix).max())
    drive = min(2.2, 0.15 / max(1e-9, np.sqrt((mix**2).mean())))
    mix = np.tanh(mix * drive) / np.tanh(2.2) * 0.7
    sf.write(job["out"], mix, SR, subtype="PCM_16")


main()
