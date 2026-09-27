"""Original soundtrack, sound design and voiceover mix for a Marketing ad.

Reads one JSON object on stdin:
  {"out": "/abs/mix.wav", "voiceOut": "/abs/voice.wav", "duration": 24.5,
   "mood": "luxe" | "desi" | "upbeat" | "calm" | "none",
   "scenes": [{"start": 0, "end": 3.5, "kind": "hero"}, ...],
   "voice": [{"at": 0.3, "file": "/abs/line-1.wav"}],
   "events": {"ticks": [...], "chimes": [...], "swooshes": [...]}}

Everything is synthesised here, so there is nothing to license and nothing for
Content ID to match. The tempo is fixed at 120 BPM because the planner snaps
every scene boundary to a half second: a beat. That is what makes each drop
land on a cut without any beat tracking.

Writes the full mix to `out` and, when there is a voice, the processed voice on
its own to `voiceOut` (for posting with a trending sound instead).
"""
import json
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 48000
BEAT = 0.5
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


def impact():
    t = t_axis(1.8)
    f = 34 + 50 * np.exp(-t * 9)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.6)
    hiss = filt(rng.standard_normal(len(t)), 'high', 2500) * np.exp(-t * 6) * 0.25
    return np.tanh(1.4 * (boom + hiss))


# ------------------------------------------------------------------ moods ---
# Each chord is (bass root, voicing), one bar (2 s) apiece.
MOODS = {
    'luxe': dict(chords=[(38, [62, 65, 69, 76]), (34, [62, 65, 69, 70]), (31, [62, 65, 67, 70]), (33, [61, 64, 67, 69])],
                 motif=[74, None, 77, 76, 74, None, 72, 69, None, 72, 74, None, 69, None, 67, 69],
                 kick=[0, 0.75, 1.5, 1.75], claps=[0.5, 1.5], drums=True, tabla=False, drone=None, bright=0.55),
    'desi': dict(chords=[(38, [62, 65, 69, 76]), (34, [62, 65, 69, 70]), (31, [62, 65, 67, 70]), (33, [61, 64, 67, 69])],
                 motif=[74, None, 77, 76, 74, None, 72, 69, None, 72, 74, None, 69, None, 67, 69],
                 kick=[0, 0.75, 1.5, 1.75], claps=[0.5, 1.5], drums=True, tabla=True, drone=(50, 57, 62), bright=0.5),
    'upbeat': dict(chords=[(36, [60, 64, 67, 71, 74]), (33, [60, 64, 67, 69]), (29, [60, 65, 69, 72]), (31, [59, 62, 67, 69])],
                   motif=[76, 79, None, 76, 74, None, 72, 74, 76, None, 79, 81, None, 79, 76, None],
                   kick=[0, 0.5, 1.0, 1.5], claps=[0.5, 1.5], drums=True, tabla=False, drone=None, bright=0.8),
    'calm': dict(chords=[(38, [62, 65, 69, 72]), (34, [62, 65, 70, 74]), (29, [60, 65, 69, 72]), (36, [60, 64, 67, 71])],
                 motif=[74, None, None, 72, None, 69, None, None, 72, None, None, 74, None, 77, None, None],
                 kick=[0], claps=[], drums=False, tabla=False, drone=(50, 57), bright=0.35),
}


def in_ranges(x, ranges):
    return any(a <= x < b for a, b in ranges)


def compose(req, n):
    mood = MOODS.get(req['mood'], MOODS['luxe'])
    dur = req['duration']
    scenes = req['scenes']
    t = np.arange(n) / SR
    cuts = [s['start'] for s in scenes[1:]]
    intro_end = scenes[1]['start'] if len(scenes) > 1 else dur
    outro_start = scenes[-1]['start'] if len(scenes) > 1 else dur
    beat_end = min(dur, outro_start + 2.5)
    # The calmest scene in the middle gets the breakdown, so the energy has
    # somewhere to come back from.
    breaks = [(s['start'], s['end']) for s in scenes[1:-1] if s['kind'] in ('statement', 'wall', 'device')][:1]
    full = [(intro_end, beat_end)]
    for a, b in breaks:
        full = [(x, a) for x, y in full if x < a] + [(b, y) for x, y in full if y > b]

    pad, drone, plk, drums, bass, sfx = (np.zeros(n) for _ in range(6))
    bars = int(dur // 2) + 2
    for bar in range(bars):
        root, notes = mood['chords'][bar % 4]
        if bar * 2.0 < beat_end:
            put(pad, pad_chord(notes, 2.4), bar * 2.0, 0.35)

    if mood['drone']:
        for m, g in zip(mood['drone'], (0.5, 0.35, 0.25)):
            s = saw(hz(m), dur + 1)[:n]
            drone += filt(s, 'low', 1400) * g * (0.75 + 0.25 * np.sin(2 * np.pi * 0.23 * t + m))
        drone *= np.clip(t / 1.2, 0, 1)

    arp = [0, 2, 1, 3, 2, 1, 3, 2]
    for step in range(int(beat_end / 0.25)):
        at = step * 0.25
        root, notes = mood['chords'][int(at // 2) % 4]
        if in_ranges(at, full) and mood['drums']:
            m = mood['motif'][step % 16]
            if m is not None:
                put(plk, pluck(hz(m), 1.4, bright=mood['bright'] + 0.15), at, 0.5)
        else:
            if at < intro_end and step % 2:
                continue
            note = notes[arp[step % 8] % len(notes)] + (12 if step % 16 >= 8 else 0)
            put(plk, pluck(hz(note), 1.8, bright=mood['bright']), at, 0.38)

    for bar in range(bars):
        t0 = bar * 2.0
        root, _ = mood['chords'][bar % 4]
        for k in mood['kick']:
            at = t0 + k
            if in_ranges(at, full):
                put(drums, kick(), at, 0.9 if mood['drums'] else 0.45)
                if mood['drums']:
                    put(bass, sub808(hz(root), 0.45 if k % 1 else 0.7), at, 0.55)
        if not mood['drums']:
            continue
        for c in mood['claps']:
            if in_ranges(t0 + c, full):
                put(drums, clap(), t0 + c, 0.55)
        for h in range(16):
            at = t0 + h * 0.125
            swing = 0.018 if h % 2 else 0
            vel = (0.55, 0.25, 0.38, 0.22)[h % 4]
            open_hat = (h % 4 == 2) if req['mood'] == 'upbeat' else (h % 8 == 7)
            if in_ranges(at, full):
                put(drums, hat(open_=open_hat), at + swing, vel * (0.6 if open_hat else 1))
            elif in_ranges(at, breaks) and h % 2 == 0:
                put(drums, hat(), at + swing, vel * 0.6)
        if mood['tabla']:
            for off, f, g in ((0.0, 300, 0.5), (0.375, 420, 0.35), (0.75, 300, 0.4), (1.25, 420, 0.3), (1.5, 360, 0.4)):
                at = t0 + off
                if at < intro_end - 0.1 or in_ranges(at, breaks):
                    put(drums, tabla(f), at, g)

    # the last chord rings out under the end card
    root, notes = mood['chords'][0]
    put(pad, pad_chord(notes + [notes[0] + 12], 2.4), beat_end, 0.45)
    put(plk, pluck(hz(notes[-1] + 12 if notes[-1] < 70 else notes[-1]), 2.2, bright=0.6), beat_end, 0.6)
    put(bass, sub808(hz(root), 1.6), beat_end, 0.5 if mood['drums'] else 0.25)

    # the intro opens up from a low-passed start
    open_env = np.clip((t - 0.2) / max(0.5, intro_end - 0.2), 0, 1)
    pad = filt(pad, 'low', 700) * (1 - open_env) + filt(pad, 'low', 3200) * open_env

    for i, cut in enumerate(cuts):
        rise = min(1.3, max(0.6, cut - (cuts[i - 1] if i else 0) - 0.5))
        put(sfx, whoosh(rise), cut - rise, 0.35)
        put(sfx, impact(), cut, 0.6 if mood['drums'] else 0.3)
    ev = req.get('events', {})
    for at in ev.get('ticks', []):
        put(sfx, filt(tabla(900, 0.3), 'high', 600), at, 0.12)
    for at in ev.get('swooshes', []):
        put(sfx, whoosh(0.5, rise=False), at, 0.25)
    for i, at in enumerate(ev.get('chimes', [])):
        put(sfx, bell(hz(81 + (0, 3, 5, 7)[i % 4]), 1.6), at, 0.08)
    if len(scenes) > 1:
        put(sfx, bell(hz(86), 3.5), outro_start + 0.35, 0.16)
        put(sfx, bell(hz(93), 3.0), outro_start + 0.4, 0.08)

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
    )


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
    req = json.load(sys.stdin)
    dur = float(req['duration'])
    n = int(dur * SR) + SR
    t = np.arange(n) / SR
    fade = np.clip((dur - t) / 0.8, 0, 1)

    voice = voice_track(req, n)
    music = compose(req, n) if req.get('mood', 'none') != 'none' else None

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
    json.dump({'voice': voice is not None, 'music': music is not None}, sys.stdout)


if __name__ == '__main__':
    main()
