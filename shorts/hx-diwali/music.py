"""Original Diwali music for HEXAVO's greeting, written for this video's picture, in Raag Bhupali (Sa Re Ga Pa Dha:
bright and auspicious, an evening raga), Sa = D. Every instrument is synthesised here, so it belongs to us.

    tanpura   drone, Pa Sa' Sa' Sa, with the jawari buzz moving through its overtones
    bansuri   flute: breath, a soft chiff on each note, vibrato that grows, slides (meend) between notes
    santoor   hammered strings, three to a note, slightly out of tune with each other as on the real instrument
    tabla     dayan (na, tin, ti) tuned to Sa, bayan (ge, ka) with its pitch rising; keherwa theka; a tihai
    manjira   small cymbals; ghungroo-like bells as the diyas light

The music follows the picture:
    0.0-2.9   the first diya catches: tanpura fades in, the flute's slow alaap
    2.9-6.6   the wave of diyas: a santoor note for each diya as it lights, the flute climbing to Sa'
    6.6-8.7   up to the sky: santoor tremolo, a tabla roll, a tihai whose last Dha lands on the first burst (8.7 s)
    8.7-18.3  the fireworks: keherwa at 0.3 s a beat, the festive tune
    18.3-20   tihai to the end, landing on Sa', ringing out

Usage: python music.py fireworks.wav out.wav [video.mp4 final.mp4]
Writes the music under the fireworks (the video's own soundtrack, from make.ts --sound) and, given the video, puts the
mix on it.
"""
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 48000
DUR = 20.0
N = int(SR * DUR)
rng = np.random.default_rng(1108)
SA = 293.66  # D4
M = 0.3      # one matra (beat) of the keherwa, in seconds


def freq(deg, octave=0):
    return SA * 2 ** ((deg + 12 * octave) / 12)


def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)


def lp(x, f, o=2):
    return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)


def axis(sec):
    return np.arange(int(sec * SR)) / SR


BUF = np.zeros((N + 6 * SR, 2))


def add(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= len(BUF) or i < 0:
        return
    j = min(len(BUF), i + len(sig))
    a = (np.clip(pan, -1, 1) * 0.5 + 1) * np.pi / 4
    BUF[i:j, 0] += sig[: j - i] * gain * np.cos(a) * 1.414
    BUF[i:j, 1] += sig[: j - i] * gain * np.sin(a) * 1.414


# ------------------------------------------------------------------ instruments ---

def tanpura(f, sec=3.6):
    t = axis(sec)
    out = np.zeros(len(t))
    k = 1
    while k * f < 9000 and k <= 26:
        # Jawari: each overtone swells and fades in its own time, so the buzz moves up and down the string.
        swell = 0.55 + 0.45 * np.sin(2 * np.pi * (0.35 + 0.045 * k) * t + k * 1.3)
        out += np.sin(2 * np.pi * k * f * (1 + rng.normal(0, 0.0004)) * t + rng.random() * 6.28) * swell * np.exp(-t * (0.45 + 0.07 * k)) / k ** 0.7
        k += 1
    return out * np.minimum(1, t / 0.008)


def santoor(f, sec=2.6, bright=1.0):
    t = axis(sec)
    out = np.zeros(len(t))
    for cents in (-3.5, 0.0, 3.0):
        fc = f * 2 ** (cents / 1200)
        for k in range(1, 13):
            fk = k * fc * np.sqrt(1 + 0.0004 * k * k)
            if fk > 12000:
                break
            out += np.sin(2 * np.pi * fk * t + rng.random() * 6.28) * np.exp(-t * (1.1 + 0.4 * k / bright)) / k ** 1.05
    click = hp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 600) * 0.6
    return (out / 3 + click) * np.minimum(1, t / 0.002)


def bansuri(notes, gain=1.0, pan=0.0):
    """One breath of flute: notes [(start, dur, freq)] played legato, sliding between them."""
    t0, t1 = notes[0][0], notes[-1][0] + notes[-1][1]
    t = axis(t1 - t0 + 0.3)
    f = np.zeros(len(t))
    amp = np.zeros(len(t))
    prev = None
    for (s, d, fr) in notes:
        a, b = int((s - t0) * SR), int((s - t0 + d) * SR)
        seg = np.full(b - a, fr)
        if prev is not None:  # meend: a short slide from the last note, in log frequency
            g = min(b - a, int(0.075 * SR))
            seg[:g] = np.exp(np.linspace(np.log(prev), np.log(fr), g))
        tt = np.arange(b - a) / SR
        vib = 1 + 0.0055 * np.sin(2 * np.pi * 5.3 * tt) * np.clip((tt - 0.22) / 0.3, 0, 1)
        f[a:b] = seg * vib
        env = np.minimum(1, tt / 0.05) * (0.86 + 0.14 * np.minimum(1, tt / 0.12))
        amp[a:b] = env
        # A soft chiff where the note is tongued.
        ch = min(b - a, int(0.03 * SR))
        chiff = hp(rng.standard_normal(ch), 1800) * np.exp(-np.arange(ch) / (0.008 * SR)) * 0.18
        BUF_FL[int((s - t0) * SR):int((s - t0) * SR) + ch] += chiff
        prev = fr
    end = int((t1 - t0) * SR)
    f[end:] = prev
    amp[end:] = 0
    amp[end - int(0.14 * SR):end] *= np.linspace(1, 0, int(0.14 * SR))
    amp = lp(amp, 40)
    ph = np.cumsum(2 * np.pi * f / SR)
    tone = np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.11 * np.sin(3 * ph) + 0.04 * np.sin(4 * ph)
    breath = bp(rng.standard_normal(len(t)), 1200, 5200) * 0.075
    sig = (tone + breath) * amp + BUF_FL[: len(t)]
    BUF_FL[:] = 0
    add(lp(sig, 7000), t0, gain, pan)


BUF_FL = np.zeros(int(14 * SR))


def membrane(f0, harmonics, decays, sec, glide=0.0):
    t = axis(sec)
    fr = f0 * (1 + glide * (1 - np.exp(-t * 9)))
    ph = np.cumsum(2 * np.pi * fr / SR)
    out = sum(a * np.sin(h * ph) * np.exp(-t * d) for h, (a, d) in zip(range(1, len(harmonics) + 1), zip(harmonics, decays)))
    return out * np.minimum(1, t / 0.0015)


def stroke(name):
    """Tabla bols. Dayan (right) tuned to Sa; bayan (left) low, its pitch rising as the palm lifts."""
    n = lambda: membrane(SA, [1, .62, .48, .3, .2], [7, 9, 11, 14, 17], 0.6) + hp(rng.standard_normal(int(0.6 * SR)), 3000) * np.exp(-axis(0.6) * 300) * 0.3
    tin = lambda: membrane(SA, [1, .4, .2], [5, 8, 12], 0.7)
    ti = lambda: membrane(SA * 1.01, [1, .3], [28, 40], 0.2) + bp(rng.standard_normal(int(0.2 * SR)), 1500, 6000) * np.exp(-axis(0.2) * 120) * 0.35
    ge = lambda: membrane(92, [1, .35, .1], [4.5, 6, 9], 0.8, glide=0.16)
    ka = lambda: lp(rng.standard_normal(int(0.15 * SR)), 500) * np.exp(-axis(0.15) * 45) * 1.4
    pad = lambda a, b: np.pad(a, (0, max(0, len(b) - len(a)))) + np.pad(b, (0, max(0, len(a) - len(b))))
    return {'na': n, 'tin': tin, 'ti': ti, 'ge': ge, 'ka': ka,
            'dha': lambda: pad(n(), ge()), 'dhi': lambda: pad(tin(), ge())}[name]()


def manjira(open_=True):
    t = axis(1.2 if open_ else 0.25)
    partials = [3150, 4320, 5870, 7410, 9200]
    out = sum(np.sin(2 * np.pi * p * (1 + rng.normal(0, 0.003)) * t) * np.exp(-t * (3.5 if open_ else 22) * (1 + i * 0.25)) for i, p in enumerate(partials))
    return out / len(partials) * np.minimum(1, t / 0.001)


def harmonium(freqs, sec, swell=0.25):
    """Reed organ chord: two reeds a note, a hair apart (its chorus), bright reedy overtones softened, bellows swell."""
    t = axis(sec)
    out = np.zeros(len(t))
    for f in freqs:
        for cents in (0.0, 4.0):
            fc = f * 2 ** (cents / 1200)
            k = 1
            while k * fc < 6000 and k <= 30:
                out += np.sin(2 * np.pi * k * fc * t + rng.random() * 6.28) * (1 / k) * (1.0 if k % 2 else 0.75)
                k += 1
    env = np.minimum(1, t / swell) * np.minimum(1, (sec - t) / 0.12) * (0.92 + 0.08 * np.sin(2 * np.pi * 0.7 * t))
    return lp(out / max(1, len(freqs) * 2), 2600) * env


def clap():
    """Taali: a few hands at once, a hair apart."""
    t = axis(0.25)
    out = np.zeros(len(t))
    for off in rng.uniform(0, 0.018, 4):
        i = int(off * SR)
        out[i:] += bp(rng.standard_normal(len(t) - i), 900, 3200) * np.exp(-np.arange(len(t) - i) / SR * 55)
    return out * 0.6


def dholak(kind):
    """Dholak: a deep, bending 'dhum' on the bass head, a sharp 'ta' slapped on the treble head."""
    if kind == 'dhum':
        t = axis(0.6)
        f = 73.42 * (1 + 0.25 * np.exp(-t * 18))  # settles on Sa (D2)
        return np.sin(np.cumsum(2 * np.pi * f / SR)) * np.exp(-t * 6) * 1.2 + lp(rng.standard_normal(len(t)), 300) * np.exp(-t * 40) * 0.4
    t = axis(0.2)
    return membrane(440.0, [1, .5, .25], [30, 40, 55], 0.2) * 0.7  # Pa (A4) + bp(rng.standard_normal(len(t)), 1500, 6000) * np.exp(-t * 90) * 0.5


def bell(f):
    t = axis(1.5)
    return sum(np.sin(2 * np.pi * f * r * t) * np.exp(-t * (2.5 + i)) / (i + 1) for i, r in enumerate([1, 2.76, 5.4, 8.93])) * np.minimum(1, t / 0.001)


# ------------------------------------------------------------------ the piece ---

def litAt(order):
    return 2.9 + (6.6 - 2.9) * order / 12


def compose():
    # Tanpura: Pa Sa' Sa' Sa, round and round, from the first second to the end; fades in.
    cycle = [freq(7, -2), freq(0, -1), freq(0, -1), freq(0, -2)]
    t, k = 0.05, 0
    while t < DUR:
        add(tanpura(cycle[k % 4]), t, 0.06 * min(1, 0.35 + t / 2.5), pan=-0.25 + 0.15 * (k % 2))
        t += 0.95
        k += 1

    # Harmonium: a soft Sa-Pa from the start, swelling with the diyas; then the festive chords, D | Bm | Esus4 | Asus2
    # (all inside Bhupali: Sa Re Ga Pa Dha), with a bass note under each.
    add(harmonium([freq(0, -1), freq(7, -1), freq(0, 0)], 8.7, swell=2.0), 0.0, 0.07, -0.1)
    add(harmonium([freq(4, -1), freq(9, -1)], 4.0, swell=1.5), 4.7, 0.05, 0.1)
    chords = [[0, 4, 7], [-3, 0, 4], [-8, -3, 2], [-5, 2, 4 - 12 + 12]]
    roots = [0, -3, -8, -5]
    at, c = 8.7, 0
    while at < 19.6:
        dur = 1.2 if at + 1.2 < 19.65 else 19.65 - at
        add(harmonium([freq(d, -1) for d in chords[c % 4]], dur + 0.05, swell=0.06), at, 0.085, 0.05)
        add(harmonium([freq(roots[c % 4], -2)], dur + 0.05, swell=0.04), at, 0.07, 0.0)
        at += 1.2
        c += 1
    add(harmonium([freq(0, -1), freq(4, -1), freq(7, -1), freq(0, -2)], 0.6, swell=0.03), 19.65, 0.09, 0.0)

    # Dholak and taali (claps) in the festive part: dhum on 1 and the off-beat of 3, ta in between, claps on 3 and 7.
    beat, i = 8.7, 0
    while beat < 18.29:
        p = i % 8
        if p in (0, 5):
            add(dholak('dhum'), beat, 0.32, -0.15)
        if p in (1, 3, 6):
            add(dholak('ta'), beat + (0.15 if p == 3 else 0), 0.18, -0.2)
        if p in (2, 6):
            add(clap(), beat, 0.16, 0.25)
        beat += M
        i += 1

    # 0-3.6: the alaap, slow: Sa, up to Ga, back to Sa.
    bansuri([(0.4, 0.95, freq(0, 0)), (1.35, 0.35, freq(2, 0)), (1.7, 0.85, freq(4, 0)), (2.55, 0.3, freq(2, 0)), (2.85, 0.75, freq(0, 0))], 0.3, 0.15)
    # 2.9-6.6: one santoor note for each diya as it lights, climbing the raga; bells with them.
    scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28]
    for o in range(1, 13):
        add(santoor(freq(scale[o], -1 if o < 6 else 0)), litAt(o), 0.2, pan=(-0.5 if o % 2 else 0.5) * 0.6)
        add(bell(freq(scale[o], 2) * 2), litAt(o) + 0.02, 0.025, pan=(0.5 if o % 2 else -0.5))
    bansuri([(3.8, 0.5, freq(4, 0)), (4.3, 0.5, freq(7, 0)), (4.8, 0.6, freq(9, 0)), (5.4, 1.15, freq(12, 0))], 0.3, 0.15)

    # 6.6-8.7: santoor tremolo on Sa' and Pa, a tabla roll growing, a tihai: the last Dha on the first burst.
    tt = 6.6
    while tt < 8.0:
        add(santoor(freq(12 if int((tt - 6.6) / 0.08) % 2 else 7, -1), 0.6), tt, 0.07 + 0.08 * (tt - 6.6) / 1.4)
        tt += 0.08
    tt = 7.2
    while tt < 7.85:
        add(stroke('ti' if int((tt - 7.2) / 0.075) % 2 else 'na'), tt, 0.1 + 0.25 * (tt - 7.2) / 0.65, pan=0.1)
        tt += 0.075
    for land in (8.1, 8.4, 8.7):
        add(stroke('ti'), land - 0.2, 0.32, 0.1); add(stroke('na'), land - 0.1, 0.32, 0.1); add(stroke('dha'), land, 0.5, 0.1)
        add(santoor(freq(0, 0)), land, 0.16)
    add(manjira(), 8.7, 0.12, 0.3)

    # 8.7-18.3: keherwa, Dha Ge Na Ti | Na Ka Dhi Na, at 0.3 s a matra; manjira on 1 and 5.
    theka = ['dha', 'ge', 'na', 'ti', 'na', 'ka', 'dhi', 'na']
    beat, i = 8.7, 0
    while beat < 18.29:
        b = theka[i % 8]
        add(stroke(b), beat + rng.normal(0, 0.004), (0.42 if i % 8 in (0, 6) else 0.32), pan=0.1)
        if i % 8 in (0, 4):
            add(manjira(i % 8 == 0), beat, 0.09, 0.35)
        else:
            add(manjira(False), beat, 0.04, 0.35)
        # Santoor: a low Sa-Pa on the off-beats, a chord on each cycle's first beat.
        if i % 8 == 0:
            for d in (0, 7, 12):
                add(santoor(freq(d, -1)), beat, 0.09, -0.3)
        elif i % 2 == 1:
            add(santoor(freq(0 if i % 4 == 1 else 7, -1)), beat, 0.06, -0.35)
        beat += M
        i += 1
    # The festive tune, a breath a section.
    tune = [
        [12, 9, 7, 4, 2, 4, 7, 7],
        [4, 7, 9, 12, 14, 12, 9, 7],
        [12, 9, 7, 4, 2, 4, 2, 0],
        [7, 9, 12, 14, 16, 14, 12, 12],
    ]
    for s, notes in enumerate(tune):
        start = 8.7 + s * 8 * M
        phrase, k = [], 0
        while k < 8:
            d = 1
            while k + d < 8 and notes[k + d] == notes[k]:
                d += 1
            phrase.append((start + k * M, d * M - (0.06 if k + d == 8 else 0), freq(notes[k], 0)))
            k += d
        bansuri(phrase, 0.34, 0.15)
        if s == 3:
            for (st, d, fr) in phrase:
                add(santoor(fr * 2, 1.2), st, 0.07, 0.4)

    # 18.3-20: tihai on the flute and tabla, Sa' Dha Pa three times, landing on Sa' at 19.65; then it rings.
    for g, at in enumerate((18.3, 18.75, 19.2)):
        bansuri([(at, 0.14, freq(12, 0)), (at + 0.15, 0.14, freq(9, 0)), (at + 0.3, 0.12, freq(7, 0))], 0.3, 0.15)
        for q, b in enumerate(('dha', 'ti', 'dha')):
            add(stroke(b), at + q * 0.15, 0.4, 0.1)
    bansuri([(19.65, 0.33, freq(12, 0))], 0.34, 0.15)
    add(stroke('dha'), 19.65, 0.55, 0.1)
    add(manjira(), 19.65, 0.14, 0.3)
    for d in (0, 7, 12, 19):
        add(santoor(freq(d, -1), 3.0), 19.65, 0.12, -0.2 + d * 0.02)


def hall(x, sec=1.9, mix=0.22):
    n = int(sec * SR)
    t = np.arange(n) / SR
    ir = np.stack([lp(rng.standard_normal(n), 5000) * np.exp(-t * 3.6) for _ in range(2)], axis=1)
    ir[: int(0.02 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(axis=0).mean())
    wet = np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], axis=1)
    return x + wet * mix


def loudness(mix):
    k = lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621],
                lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585], mix, axis=0), axis=0)
    return -0.691 + 10 * np.log10(np.mean(k ** 2) * 2 + 1e-12)


def main():
    fireworks, out = sys.argv[1], sys.argv[2]
    compose()
    music = hall(BUF[:N])
    music = np.stack([hp(music[:, c], 45) for c in range(2)], axis=1)
    # A gentle lift above 2.5 kHz: sparkle and air, so it sounds bright and festive, not muffled.
    music = music + np.stack([hp(music[:, c], 2500) for c in range(2)], axis=1) * 0.6
    fx, rate = sf.read(fireworks, always_2d=True)
    fx = fx[:N] if rate == SR else np.stack([resample_poly(fx[:, c], SR, rate) for c in range(2)], axis=1)[:N]
    fx = np.pad(fx, ((0, N - len(fx)), (0, 0)))
    # The music leads; the fireworks sit under it, about 8 dB down, still heard bang by bang.
    music *= 10 ** ((-19 - loudness(music)) / 20)
    fx *= 10 ** ((-27 - loudness(fx)) / 20)
    mix = music + fx
    for _ in range(3):
        mix *= 10 ** ((-17 - loudness(mix)) / 20)
        mix = np.where(np.abs(mix) > 0.6, np.sign(mix) * (0.6 + 0.25 * np.tanh((np.abs(mix) - 0.6) / 0.25)), mix)
    tp = np.abs(resample_poly(mix, 4, 1, axis=0)).max()
    if tp > 10 ** (-2.5 / 20):
        mix *= 10 ** (-2.5 / 20) / tp
    mix[: SR // 100] *= np.linspace(0, 1, SR // 100)[:, None]
    mix[-int(0.5 * SR):] *= (np.linspace(1, 0, int(0.5 * SR)) ** 1.5)[:, None]
    sf.write(out, mix, SR, subtype='PCM_24')
    if len(sys.argv) > 5:  # the music alone, for checking
        sf.write(sys.argv[5], music, SR, subtype='PCM_24')
    print(f'music + fireworks: {loudness(mix):.1f} LUFS, true peak {20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()):.1f} dBTP')
    if len(sys.argv) > 4:
        subprocess.run(['/usr/local/bin/ffmpeg', '-loglevel', 'error', '-y', '-i', sys.argv[3], '-i', out, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                        '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-t', str(DUR), '-map_metadata', '-1', '-movflags', '+faststart', sys.argv[4]], check=True)
        print('video:', sys.argv[4])


main()
