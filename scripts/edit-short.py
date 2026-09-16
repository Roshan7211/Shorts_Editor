#!/usr/bin/env python3
"""
A properly edited Short, rather than a crop with subtitles on it.

What the reference clips do that a static crop does not:
  - the picture never sits still: every shot pushes in slowly, and the frame
    snaps in harder on a punchline
  - dead air is gone, but the laughs are not; the laugh IS the content
  - captions are large, uppercase, and highlight the word being said
  - a whoosh sells every cut and a low impact lands on every punchline
  - the crop follows the subject instead of sitting in the middle of the frame

Two passes: tighten first, then treat. Keeping them apart means the second pass
works on a clip whose timeline already matches the captions, which is far easier
to reason about than one graph doing both.
"""
import json, os, re, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FF = os.path.join(ROOT, "vendor", "bin", "ffmpeg")
FP = os.path.join(ROOT, "vendor", "bin", "ffprobe")
FONTS = os.path.join(ROOT, "assets", "fonts")
SFX = os.path.join(ROOT, "assets", "sfx")

W, H = 1080, 1920
CAPTION_FONT = os.path.join(FONTS, "Poppins-Bold.ttf")

# Gaps with a crowd reaction in them keep this much; the laugh is the payoff and
# cutting it makes the joke land in silence. Gaps without one are dead air.
LAUGH_KEEP = 1.7
DEAD_KEEP = 0.32
GAP_MIN = 0.55


def run(args, **kw):
    return subprocess.run(args, capture_output=True, **kw)


def probe(path):
    out = run([FP, "-v", "error", "-select_streams", "v:0", "-show_entries",
               "stream=width,height", "-of", "csv=p=0:nk=1", path]).stdout.decode()
    w, h = out.strip().split(",")[:2]
    return int(w), int(h)


# --------------------------------------------------------------- tightening ---

def plan_segments(words, start, end):
    """Keep-segments that drop dead air but preserve reactions."""
    inside = [(t, w) for t, w in words if start <= t <= end]
    speech = [t for t, w in inside if not w.startswith("[")]
    tags = [t for t, w in inside if w.startswith("[")]
    if not speech:
        return [(start, end)], []

    cuts = []          # (gap_start, gap_end) that we shorten
    for a, b in zip(speech, speech[1:]):
        gap = b - a
        if gap < GAP_MIN:
            continue
        has_reaction = any(a < t < b for t in tags)
        keep = LAUGH_KEEP if has_reaction else DEAD_KEEP
        if gap > keep:
            cuts.append((a + keep * 0.55, b - keep * 0.45))

    segs, cursor = [], start
    for c0, c1 in cuts:
        if c0 > cursor:
            segs.append((cursor, c0))
        cursor = c1
    segs.append((cursor, end))
    return [(a, b) for a, b in segs if b - a > 0.08], cuts


def remap(t, segs):
    """Source time -> tightened time. None when t was cut out."""
    acc = 0.0
    for a, b in segs:
        if t < a:
            return acc
        if t <= b:
            return acc + (t - a)
        acc += b - a
    return acc


def tighten(src, segs, out):
    v = "".join(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS[v{i}];" for i, (a, b) in enumerate(segs))
    a = "".join(f"[0:a]atrim={x}:{y},asetpts=PTS-STARTPTS[a{i}];" for i, (x, y) in enumerate(segs))
    n = len(segs)
    joins = "".join(f"[v{i}][a{i}]" for i in range(n))
    graph = f"{v}{a}{joins}concat=n={n}:v=1:a=1[vo][ao]"
    run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", src,
         "-filter_complex", graph, "-map", "[vo]", "-map", "[ao]",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
         "-c:a", "pcm_s16le", out], check=False)


# -------------------------------------------------------------- shot layout ---

def scene_cuts(path, duration):
    out = run([FF, "-hide_banner", "-i", path, "-filter:v",
               "select='gt(scene,0.25)',showinfo", "-f", "null", "-"]).stderr.decode()
    ts = sorted({round(float(m.split("pts_time:")[1].split()[0]), 2)
                 for m in out.split("\n") if "pts_time:" in m})
    return [0.0] + [t for t in ts if 0.4 < t < duration - 0.4]


SEG_PY = os.path.join(ROOT, "vendor", "seg-venv", "bin", "python")
SEG_MODEL = os.path.join(ROOT, "vendor", "seg-models", "u2netp.onnx")
BOX_SCRIPT = os.path.join(ROOT, "scripts", "subject-box.py")


def subject_box(path, t0, t1, work):
    """
    Salient-subject box for one shot, averaged over a few frames.

    An earlier version scored edge energy per column. It failed in two ways that
    are obvious on screen: on a two-shot the densest columns straddle both
    people so the crop framed the microphone between them, and knowing nothing
    about where a head ends, the push-in sheared the top of a skull. u2netp
    already ships here for the photo studio and answers both questions.
    """
    samples = []
    for k in range(3):
        t = t0 + (t1 - t0) * (0.2 + 0.3 * k)
        png = os.path.join(work, f"box-{t:.2f}.png")
        run([FF, "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{t:.2f}",
             "-i", path, "-frames:v", "1", "-vf", "scale=512:-1", png])
        if not os.path.exists(png):
            continue
        out = run([SEG_PY, BOX_SCRIPT, SEG_MODEL, png]).stdout.decode()
        vals = dict(kv.split("=") for kv in out.split() if "=" in kv)
        if vals.get("coverage") and float(vals["coverage"]) > 0.02:
            samples.append({k: float(v) for k, v in vals.items()})
    if not samples:
        return {"cx": 0.5, "y0": 0.12, "y1": 0.95}
    y0 = min(s["y0"] for s in samples)
    y1 = max(s["y1"] for s in samples)
    # A box covering almost the entire frame means the model latched onto the
    # lit set rather than a person. Framing on that gives a wide shot with the
    # performer tiny in it, so pull in to a plausible upper-body band instead.
    if y1 - y0 > 0.86:
        y0, y1 = 0.16, 0.90
    return {
        "cx": sum(s["cx"] for s in samples) / len(samples),
        "y0": y0,
        "y1": y1,
    }


def laugh_onsets(path, hints):
    """
    Snap each effect to where the laugh actually starts, in the audio.

    The caption track's [laughter] marker is where the transcriber noticed the
    laugh, which trails the real onset by a few hundred milliseconds and drifts
    differently every time. An effect fired on that marker lands late and reads
    as sloppy. The audio knows exactly: a laugh is a fast, large rise in short-
    term energy, so each hint is refined to the steepest rise near it.
    """
    raw = run([FF, "-v", "error", "-i", path, "-ac", "1", "-ar", "8000",
               "-f", "s16le", "-"]).stdout
    a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if not len(a):
        return hints
    sr = 8000
    win = int(sr * 0.05)
    energy = np.sqrt(np.convolve(a * a, np.ones(win) / win, mode="same"))
    rise = np.diff(energy, prepend=energy[0])

    out = []
    for h in hints:
        lo = max(0, int((h - 0.70) * sr))
        hi = min(len(rise), int((h + 0.45) * sr))
        if hi <= lo:
            out.append(h)
            continue
        out.append(round(lo / sr + int(np.argmax(rise[lo:hi])) / sr, 3))
    return out


# ---------------------------------------------------------------- captions ---

def esc(p):
    return p.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")


def caption_cards(words, segs, roman, start, end):
    """2-3 word cards on the tightened timeline, romanised, uppercase."""
    cards, group = [], []
    for t, w in words:
        if not (start <= t <= end) or w.startswith("["):
            continue
        nt = remap(t, segs)
        if nt is None:
            continue
        group.append((nt, roman.get(w, w)))
        budget = sum(len(x) + 1 for _, x in group)
        if budget >= 15 or len(group) >= 1:
            cards.append(group)
            group = []
    if group:
        cards.append(group)

    out = []
    for i, g in enumerate(cards):
        s = g[0][0]
        e = cards[i + 1][0][0] - 0.02 if i + 1 < len(cards) else g[-1][0] + 0.7
        text = " ".join(x for _, x in g).replace("।", "")
        if e > s and text.strip():
            out.append({"s": round(s, 3), "e": round(e, 3), "text": text})
    return out


DEVA = os.path.join(FONTS, "NotoSansDevanagari-Static-Bold.ttf")
_deva = lambda t: any("\u0900" <= ch <= "\u097f" for ch in t)


def caption_filters(cards, cards_dir, punch_times):
    """
    Large uppercase cards that pop in, with the punchline cards in accent yellow.

    Two drawtext layers per card reproduce an overshoot-and-settle: drawtext's
    fontsize is fixed for the life of a filter instance, so the pop has to be
    two instances rather than an animated one.
    """
    os.makedirs(cards_dir, exist_ok=True)
    parts = []
    for i, c in enumerate(cards):
        f = os.path.join(cards_dir, f"c{i:03d}.txt")
        open(f, "w", encoding="utf-8").write(c["text"])
        hot = any(c["s"] - 0.55 <= p <= c["e"] + 0.15 for p in punch_times)
        colour = "0xF5E14A" if hot else "white"
        size = int(CAPTION_SIZE * 1.1) if hot else CAPTION_SIZE
        # y is an expression, so the card slides up into place and settles —
        # a caption that simply appears is the thing that reads as "no edit".
        rise = f"{CAPTION_Y}-th/2+30*exp(-18*max(0,t-{c['s']}))"
        pop = min(c["s"] + 0.09, c["e"])
        for px, a, b in ((int(size * 1.18), c["s"], pop), (size, pop, c["e"])):
            if b <= a:
                continue
            # Playfair and Bebas carry no Indic glyphs, so any word the
            # romaniser did not cover would set as tofu boxes. Fall back to a
            # face that has them rather than printing squares.
            face = DEVA if _deva(c["text"]) else SERIF
            parts.append(
                f"drawtext=fontfile='{esc(face)}':textfile='{esc(f)}'"
                f":fontcolor={colour}:fontsize={px}"
                f":borderw=7:bordercolor=0x080808"
                f":shadowx=0:shadowy=8:shadowcolor=0x000000D0"
                f":x=(w-tw)/2:y='{rise}':enable='between(t,{a},{b})'"
            )
    return ",".join(parts)


# ------------------------------------------------------------------- render ---

# Layout measured off the reference Short, row by row: colour saturation marks
# the picture band, white-pixel density marks the text. Percentages of 1920.
HEADLINE_Y = 150          # first line; second sits a line below
HEADLINE_SIZE = 92
BAND_Y, BAND_H = 620, 670  # picture: 32%-67% of frame
CAPTION_Y = 1268           # sits on the picture's bottom edge, as the reference does
CAPTION_SIZE = 84
MARK_Y = 1545
SERIF = os.path.join(FONTS, "PlayfairDisplay-Bold.ttf")
CONDENSED = os.path.join(FONTS, "BebasNeue-Regular.ttf")


def wrap_lines(text, size, maxw, maxlines=2):
    for px in range(size, int(size * 0.6), -2):
        budget = max(8, int(maxw / (px * 0.55)))
        lines, cur = [], ""
        for word in text.split():
            t = f"{cur} {word}".strip()
            if len(t) > budget and cur:
                lines.append(cur); cur = word
            else:
                cur = t
        if cur:
            lines.append(cur)
        if len(lines) <= maxlines:
            return lines, px
    return [text], int(size * 0.6)


def build(tight, out, cards, shots, punches, srcW, srcH, keep, duration, work,
          headline="", wordmark=""):
    """The reference layout: black ground, headline, picture band, serif karaoke."""
    usableH = int(srcH * keep)
    fps = 25

    # Picture band is 1080x670, so the source is cropped to that aspect and the
    # window is placed on the subject box rather than the middle of the frame.
    aspect = W / BAND_H
    geo = []
    for (t0, t1, box) in shots:
        ch = int(min(usableH, max(usableH * 0.6,
                                  (box["y1"] - box["y0"]) * usableH / 0.78))) // 2 * 2
        cw = min(srcW, int(ch * aspect)) // 2 * 2
        ch = int(cw / aspect) // 2 * 2
        cy = int(box["y0"] * usableH - 0.17 * ch)
        cx = int(box["cx"] * srcW - cw / 2)
        geo.append((t1, max(0, min(srcW - cw, cx)), max(0, min(usableH - ch, cy)), cw, ch))

    cw = min(g[3] for g in geo) // 2 * 2
    ch = int(cw / aspect) // 2 * 2

    def nested(vals, default):
        expr = str(default)
        for (t1, v) in reversed(vals):
            expr = f"if(lt(t,{t1}),{v},{expr})"
        return expr

    xs = [(t1, max(0, min(srcW - cw, gx + (gw - cw) // 2))) for (t1, gx, gy, gw, gh) in geo]
    ys = [(t1, max(0, min(usableH - ch, gy + (gh - ch) // 2))) for (t1, gx, gy, gw, gh) in geo]
    zs = [(t1, f"(1.0+0.07*(t-{t0})/{max(0.4, t1-t0)})")
          for (t0, t1, _), (t1b, *_ ) in zip(shots, geo)]

    xexpr, yexpr = nested(xs, (srcW - cw) // 2), nested(ys, (usableH - ch) // 2)
    zexpr = nested(zs, "1.0")

    def sum_terms(fmt):
        return "+".join(fmt.format(p=p) for p in punches) or "0"

    # max(0, t-p) rather than (t-p): before a beat the bare form evaluates
    # exp(+k*(p-t)), which overflows to inf on a long clip -- the last beat at
    # 40s gives exp(886) -- and inf*0 is NaN, which blanks the whole frame.
    # It cost a fully black render to find, and only on clips long enough to
    # overflow, which is why the shorter cut looked fine.
    punch_z = sum_terms("0.20*exp(-9*max(0,t-{p}))*gt(t,{p})")
    shake_x = sum_terms("20*sin(52*max(0,t-{p}))*exp(-8*max(0,t-{p}))*gt(t,{p})")
    shake_y = sum_terms("13*cos(61*max(0,t-{p}))*exp(-8*max(0,t-{p}))*gt(t,{p})")
    flash = sum_terms("0.5*exp(-22*max(0,t-{p}))*gt(t,{p})")
    glitch = "".join(
        f"rgbashift=rh=-10:bh=10:rv=3:bv=-3:enable='between(t,{p},{p+0.09:.2f})',"
        for p in punches)

    def to_on(e):
        """
        zoompan has no `t`; it counts output frames in `on`. Rewrite time.

        A word-boundary regex rather than a chain of string swaps: the swaps
        matched "(t-" and missed "max(0,t-...", leaving a bare `t` that
        zoompan rejects outright. \bt\b cannot match the t inside gt, lt,
        exp or cos, so it is safe across the whole expression.
        """
        return re.sub(r"\bt\b", f"on/{fps}", e)

    text_parts = []
    hl, hsize = wrap_lines(headline, HEADLINE_SIZE, W - 120, 2)
    for i, line in enumerate(hl):
        fpath = os.path.join(work, "_cards", f"hl{i}.txt")
        os.makedirs(os.path.dirname(fpath), exist_ok=True)
        open(fpath, "w", encoding="utf-8").write(line)
        y = HEADLINE_Y + i * int(hsize * 1.15)
        # Two passes: a wide faint white border reads as the reference's glow,
        # then the solid glyph on top of it.
        text_parts.append(
            f"drawtext=fontfile='{esc(CAPTION_FONT)}':textfile='{esc(fpath)}'"
            f":fontcolor=white@0.16:fontsize={hsize}:borderw=14:bordercolor=white@0.10"
            f":x=(w-tw)/2:y={y}")
        text_parts.append(
            f"drawtext=fontfile='{esc(CAPTION_FONT)}':textfile='{esc(fpath)}'"
            f":fontcolor=white:fontsize={hsize}"
            f":shadowx=0:shadowy=3:shadowcolor=0x000000C0"
            f":x=(w-tw)/2:y={y}")
    if wordmark:
        fpath = os.path.join(work, "_cards", "mark.txt")
        open(fpath, "w", encoding="utf-8").write(" ".join(wordmark.upper()))
        text_parts.append(
            f"drawtext=fontfile='{esc(CONDENSED)}':textfile='{esc(fpath)}'"
            f":fontcolor=white@0.55:fontsize=38:x=(w-tw)/2:y={MARK_Y}")

    vgraph = (
        f"[0:v]crop={cw}:{ch}:'{xexpr}':'{yexpr}',"
        f"scale={W}:{BAND_H}:flags=lanczos,setsar=1,"
        f"zoompan=z='min(1.5,{to_on(zexpr)}+{to_on(punch_z)})'"
        f":x='iw/2-(iw/zoom/2)+{to_on(shake_x)}':y='ih/2-(ih/zoom/2)+{to_on(shake_y)}'"
        f":d=1:s={W}x{BAND_H}:fps={fps},"
        f"{glitch}"
        f"eq=contrast=1.10:saturation=1.16:brightness='0.01+{flash}',unsharp=5:5:0.6,"
        # The reference's caption happens to fall over dark curtain and reads
        # cleanly. On other footage it lands on a lit desk and disappears, so
        # the picture gets a scrim under the caption zone — stacked boxes,
        # because drawbox has no gradient and a single flat one shows its edge.
        f"drawbox=y={BAND_H-170}:h=44:color=black@0.14:t=fill,"
        f"drawbox=y={BAND_H-126}:h=44:color=black@0.26:t=fill,"
        f"drawbox=y={BAND_H-82}:h=44:color=black@0.40:t=fill,"
        f"drawbox=y={BAND_H-38}:h=38:color=black@0.52:t=fill[band];"
        # Flat black ground, picture dropped in at the measured offset.
        f"color=c=black:s={W}x{H}:d={duration:.2f}:r={fps}[bg];"
        f"[bg][band]overlay=0:{BAND_Y}:shortest=1[stage];"
        f"[stage]{','.join(text_parts)}{',' if text_parts else ''}{cards}[stage2]"
    )

    # ---- meme layer: an emoji lands on every laugh ----------------------
    EMOJI = os.path.join(ROOT, "assets", "emoji")
    # Rotated per beat so it never reads as a repeated sticker, and weighted to
    # the ones that carry a laugh rather than a reaction.
    cycle = ["laugh", "skull", "laugh", "fire", "laugh", "shock", "clap"]
    emoji_inputs, emoji_over = [], []
    for n, p in enumerate(punches):
        name = cycle[n % len(cycle)]
        path = os.path.join(EMOJI, f"{name}.png")
        if not os.path.exists(path):
            continue
        emoji_inputs += ["-loop", "1", "-framerate", str(fps), "-t", f"{duration:.2f}", "-i", path]
        # Alternate sides so consecutive beats do not stack in one place.
        ex = 90 if n % 2 == 0 else W - 90 - 300
        ey = BAND_Y + 70
        emoji_over.append((name, ex, ey, p))

    whoosh, impact = os.path.join(SFX, "whoosh.wav"), os.path.join(SFX, "impact.wav")
    inputs, labels, adelays, i = [], ["[0:a]"], [], 1
    for (t0, _, _) in shots[1:]:
        ms = max(0, int((t0 - 0.10) * 1000))
        inputs += ["-i", whoosh]
        adelays.append(f"[{i}:a]adelay={ms}|{ms},volume=0.6[w{i}]"); labels.append(f"[w{i}]"); i += 1
    for p in punches:
        ms = max(0, int(p * 1000))
        inputs += ["-i", impact]
        adelays.append(f"[{i}:a]adelay={ms}|{ms},volume=0.9[p{i}]"); labels.append(f"[p{i}]"); i += 1

    # Emoji inputs come after the audio ones so their stream indices are known.
    first_emoji = 1 + len(inputs) // 2
    chain, prev = [], "stage2"
    for n, (name, ex, ey, p) in enumerate(emoji_over):
        idx = first_emoji + n
        hold = 1.35
        # Drops in and bounces to rest: overlay's x/y take per-frame
        # expressions, which is the only part of it that can be animated.
        yexp = f"{ey}-190*exp(-7*max(0,t-{p}))*cos(15*max(0,t-{p}))"
        nxt = f"em{n}"
        chain.append(
            f"[{idx}:v]scale=300:-1[e{n}];"
            f"[{prev}][e{n}]overlay=x={ex}:y='{yexp}'"
            f":enable='between(t,{p},{p + hold:.2f})'[{nxt}]"
        )
        prev = nxt
    # Each link is its own filterchain, so they join with ";" -- concatenated
    # bare, ffmpeg reads "[em1][15:v]scale" as one malformed chain.
    emoji_graph = (";".join(chain) + ";") if chain else ""

    agraph = ((";".join(adelays) + ";" if adelays else "") + "".join(labels)
              + f"amix=inputs={len(labels)}:duration=first:normalize=0,"
              + "loudnorm=I=-14:TP=-1.5:LRA=11[a]")

    # Emoji ride above the captions so a sticker never lands behind a word.
    graph = (vgraph + ";" + emoji_graph
             + (f"[{prev}]null[v];" if chain else "[stage2]null[v];") + agraph)
    open(os.path.join(work, "graph.txt"), "w").write(graph)
    r = run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", tight]
            + inputs + emoji_inputs + [
        "-filter_complex", graph, "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-level", "4.1", "-c:a", "aac", "-b:a", "192k",
        "-ar", "48000", "-movflags", "+faststart", out])
    if r.returncode != 0:
        raise SystemExit("ffmpeg failed:\n" + r.stderr.decode()[-2000:])


def main():
    job = sys.argv[1]
    start, end = float(sys.argv[2]), float(sys.argv[3])
    src = os.path.join(job, "source.mp4")
    words = json.load(open(os.path.join(job, "words.json")))
    roman = {}
    for cand in [os.path.join(job, "clip.json")]:
        if os.path.exists(cand):
            roman = json.load(open(cand)).get("roman", {})

    work = os.path.join(job, "_edit")
    os.makedirs(work, exist_ok=True)
    tight = os.path.join(work, "tight.mp4")

    if os.environ.get("NOTIGHTEN"):
        # A musical or dance segment carries almost no speech, so every bar of
        # it looks like dead air to the gap finder and gets cut. Left whole.
        segs, cuts = [(start, end)], []
    else:
        segs, cuts = plan_segments(words, start, end)
    kept = sum(b - a for a, b in segs)
    print(f"  window {end-start:.1f}s -> {kept:.1f}s  ({len(cuts)} gaps tightened)")
    tighten(src, segs, tight)

    srcW, srcH = probe(src)
    # The burned subtitle band starts at ~0.86 of frame height; stopping just
    # short of it keeps 15% more picture than a 0.72 trim, and every pixel of
    # that matters when a 9:16 window is being upscaled 2x to 1080 wide.
    keep = 0.86
    dur = kept

    shot_ts = scene_cuts(tight, dur) + [dur]
    shots = []
    for a, b in zip(shot_ts, shot_ts[1:]):
        box = subject_box(tight, a, b, work)
        shots.append((round(a, 2), round(b, 2), box))
    for (a, b, box) in shots:
        print(f"  shot {a:5.2f}-{b:5.2f}  cx={box['cx']:.2f} head_y={box['y0']:.2f} foot_y={box['y1']:.2f}")

    hints = []
    for t, w in words:
        if w.startswith("[") and ("हंसी" in w or "प्रशंसा" in w) and start <= t <= end:
            nt = remap(t, segs)
            if nt is not None and (not hints or nt - hints[-1] > 1.6):
                hints.append(round(nt, 2))
    punches = laugh_onsets(tight, hints)
    print(f"  {len(punches)} beats: tag {hints}")
    print(f"           -> audio {punches}")

    # Top up the map for this window. The cached one only covers whatever
    # window was cut before, and an uncovered word sets as Devanagari in a face
    # that has no Devanagari -- which is where the tofu boxes came from.
    missing = sorted({w for t, w in words
                      if start <= t <= end and not w.startswith("[")
                      and w not in roman and any("\u0900" <= c <= "\u097f" for c in w)})
    if missing:
        print(f"  romanising {len(missing)} new words…")
        cli = os.path.join(ROOT, "server", "src", "romanise-cli.ts")
        node_bin = os.path.join(ROOT, "node_modules", ".bin", "tsx")
        env = dict(os.environ, PATH="/usr/local/bin:" + os.environ.get("PATH", ""))
        r = subprocess.run([node_bin, cli], input="\n".join(missing).encode(),
                           capture_output=True, cwd=os.path.join(ROOT, "server"), env=env)
        try:
            roman.update(json.loads(r.stdout.decode() or "{}"))
            print(f"  map now covers {len(roman)} words")
            jf = os.path.join(job, "clip.json")
            if os.path.exists(jf):
                d = json.load(open(jf)); d["roman"] = roman
                json.dump(d, open(jf, "w"), ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"  romanisation unavailable ({e}); captions stay in source script")

    cards = caption_cards(words, segs, roman, start, end)
    print(f"  {len(cards)} caption cards")
    capf = caption_filters(cards, os.path.join(work, "_cards"), punches)

    out = os.path.join(job, "edited.mp4")
    if os.environ.get("LAYOUT") == "bleed":
        vg = build_bleed(tight, out, shots, punches, srcW, srcH, keep, dur, work,
                         label=os.environ.get("LABEL", ""))
        render_bleed(tight, out, vg, dur, work)
    elif os.environ.get("LAYOUT") == "neon":
        vgraph, cw, ch = build_neon(
            tight, out, shots, punches, srcW, srcH, keep, dur, work, cards,
            plate=os.environ.get("PLATE", ""))
        render_neon(tight, out, vgraph, shots, punches, dur, work)
    else:
        build(tight, out, capf, shots, punches, srcW, srcH, keep, dur, work,
              headline=os.environ.get("HEADLINE", ""),
              wordmark=os.environ.get("WORDMARK", ""))
    json.dump({"segs": segs, "shots": shots, "punches": punches, "cards": cards},
              open(os.path.join(work, "plan.json"), "w"), indent=1)
    print(f"  wrote {out}")




# ---------------------------------------------------------- neon layout ---
# Measured off the Desai FX reference: picture 1080x960 centred at y=540, with
# mirrored scan-lined reflection bands above and below it, a name plate, and
# captions that change colour line to line. Nothing here is full-bleed -- the
# vignette and the bands are as much of the look as the picture is.
NEON_BAND_Y, NEON_BAND_H = 540, 960
NEON_PLATE_Y = 452
NEON_CAP_Y = 1272
# Cycled per caption, matching the reference's green -> red -> violet run.
NEON_COLOURS = ["0x4AE24A", "0x3C5AFF", "0xFF4CB4", "0x4AE2E2", "0x5AFFB4"]


def spaced(text, gap="\u2005"):
    """
    Letterspacing, which drawtext has no option for.

    Skipped entirely for Indic text: a space inserted between two Devanagari
    characters severs the conjunct they were meant to form, so tracking that
    flatters Latin actively breaks Hindi.
    """
    if _deva(text):
        return text
    return (gap * 2).join(gap.join(w) for w in text.split())


def build_neon(tight, out, shots, punches, srcW, srcH, keep, duration, work,
               cards_raw, plate=""):
    usableH = int(srcH * keep)
    fps = 25
    aspect = W / NEON_BAND_H

    geo = []
    for (t0, t1, box) in shots:
        ch = int(min(usableH, max(usableH * 0.62,
                                  (box["y1"] - box["y0"]) * usableH / 0.80))) // 2 * 2
        cw = min(srcW, int(ch * aspect)) // 2 * 2
        ch = int(cw / aspect) // 2 * 2
        cy = int(box["y0"] * usableH - 0.16 * ch)
        cx = int(box["cx"] * srcW - cw / 2)
        geo.append((t1, max(0, min(srcW - cw, cx)), max(0, min(usableH - ch, cy)), cw, ch))
    cw = min(g[3] for g in geo) // 2 * 2
    ch = int(cw / aspect) // 2 * 2

    def nested(vals, default):
        e = str(default)
        for (t1, v) in reversed(vals):
            e = f"if(lt(t,{t1}),{v},{e})"
        return e

    xs = [(t1, max(0, min(srcW - cw, gx + (gw - cw) // 2))) for (t1, gx, gy, gw, gh) in geo]
    ys = [(t1, max(0, min(usableH - ch, gy + (gh - ch) // 2))) for (t1, gx, gy, gw, gh) in geo]
    zs = [(t1, f"(1.0+0.08*(t-{t0})/{max(0.4, t1-t0)})")
          for (t0, t1, _), _ in zip(shots, geo)]
    xexpr, yexpr, zexpr = nested(xs, (srcW - cw) // 2), nested(ys, (usableH - ch) // 2), nested(zs, "1.0")

    def sum_terms(fmt):
        return "+".join(fmt.format(p=p) for p in punches) or "0"
    punch_z = sum_terms("0.18*exp(-9*max(0,t-{p}))*gt(t,{p})")
    shake_x = sum_terms("16*sin(52*max(0,t-{p}))*exp(-8*max(0,t-{p}))*gt(t,{p})")
    shake_y = sum_terms("11*cos(61*max(0,t-{p}))*exp(-8*max(0,t-{p}))*gt(t,{p})")
    flash = sum_terms("0.42*exp(-20*max(0,t-{p}))*gt(t,{p})")
    to_on = lambda e: re.sub(r"\bt\b", f"on/{fps}", e)

    topH, botH = NEON_BAND_Y, H - NEON_BAND_Y - NEON_BAND_H

    # No name plate: the reference carries one, but a title parked over the
    # picture for the whole clip is the first thing to go when it is not wanted.
    text_parts = []

    cap_parts = []
    for i, c in enumerate(cards_raw):
        f = os.path.join(work, "_cards", f"n{i:03d}.txt")
        os.makedirs(os.path.dirname(f), exist_ok=True)
        open(f, "w", encoding="utf-8").write(spaced(c["text"].upper()))
        colour = NEON_COLOURS[i % len(NEON_COLOURS)]
        face = DEVA if _deva(c["text"]) else CAPTION_FONT
        # Two passes make the neon: a wide soft halo in the accent colour, then
        # the solid glyph over it. drawtext has no glow of its own.
        for col, bw, size in ((f"{colour}@0.22", 9, 60), (colour, 2, 58)):
            cap_parts.append(
                f"drawtext=fontfile='{esc(face)}':textfile='{esc(f)}'"
                f":fontcolor={col}:fontsize={size}:borderw={bw}:bordercolor={colour}@0.10"
                f":shadowx=0:shadowy=4:shadowcolor=0x000000C0"
                f":x=(w-tw)/2:y={NEON_CAP_Y}:enable='between(t,{c['s']},{c['e']})'")

    vgraph = (
        f"[0:v]crop={cw}:{ch}:'{xexpr}':'{yexpr}',scale={W}:{NEON_BAND_H}:flags=lanczos,setsar=1,"
        f"zoompan=z='min(1.5,{to_on(zexpr)}+{to_on(punch_z)})'"
        f":x='iw/2-(iw/zoom/2)+{to_on(shake_x)}':y='ih/2-(ih/zoom/2)+{to_on(shake_y)}'"
        f":d=1:s={W}x{NEON_BAND_H}:fps={fps},"
        f"eq=contrast=1.12:saturation=1.10:brightness='0.012+{flash}',unsharp=5:5:0.6[pic];"
        # Bloom: a blurred copy screened back over itself is what gives the
        # reference its lit-from-within look.
        f"[pic]split=5[p0][p1][p2][p3][p4];"
        f"[p1]gblur=sigma=26,eq=brightness=0.06[glow];"
        f"[p0][glow]blend=all_mode=screen:all_opacity=0.34[lit];"
        # A halo bleeding past the picture's edges. Without it the band sits on
        # the background as a hard rectangle; the reference's picture is lit
        # into its surround, which is most of why it reads as "produced".
        f"[p4]scale={int(W*1.18)}:{int(NEON_BAND_H*1.18)},gblur=sigma=42,"
        f"eq=brightness=-0.05:saturation=1.3[halo];"
        # Reflections: bright, not dimmed to nothing. Ruled with scanlines.
        f"[p2]scale={W}:{topH},vflip,gblur=sigma=9,eq=brightness=0.13:saturation=1.5:contrast=1.25,"
        f"drawgrid=w=0:h=6:t=2:c=black@0.55[rt];"
        f"[p3]scale={W}:{botH},vflip,gblur=sigma=9,eq=brightness=0.16:saturation=1.5:contrast=1.25,"
        f"drawgrid=w=0:h=6:t=2:c=black@0.55[rb];"
        f"color=c=black:s={W}x{H}:d={duration:.2f}:r={fps}[bg];"
        f"[bg][rt]overlay=0:0[s1];"
        f"[s1][rb]overlay=0:{NEON_BAND_Y + NEON_BAND_H}[s0];"
        f"[s0][halo]overlay=x=(W-w)/2:y={NEON_BAND_Y}-{int(NEON_BAND_H*0.09)}:"
        f"format=auto,format=yuv420p[s2];"
        f"[s2][lit]overlay=0:{NEON_BAND_Y}[s3];"
        f"[s3]vignette=angle=PI/3.2[s4];"
        f"[s4]{','.join(text_parts + cap_parts) if (text_parts or cap_parts) else 'null'}[stage2]"
    )
    return vgraph, cw, ch


def render_neon(tight, out, vgraph, shots, punches, duration, work):
    """Encode the neon build: video graph plus SFX and an optional music bed."""
    whoosh, impact = os.path.join(SFX, "whoosh.wav"), os.path.join(SFX, "impact.wav")
    EMOJI = os.path.join(ROOT, "assets", "emoji")
    inputs, labels, adelays, i = [], ["[0:a]"], [], 1
    for (t0, _, _) in shots[1:]:
        ms = max(0, int((t0 - 0.10) * 1000))
        inputs += ["-i", whoosh]
        adelays.append(f"[{i}:a]adelay={ms}|{ms},volume=0.5[w{i}]"); labels.append(f"[w{i}]"); i += 1
    for p in punches:
        ms = max(0, int(p * 1000))
        inputs += ["-i", impact]
        adelays.append(f"[{i}:a]adelay={ms}|{ms},volume=0.85[p{i}]"); labels.append(f"[p{i}]"); i += 1

    # Emoji only on the biggest beats, not every one: the reference uses two in
    # thirteen seconds, and one per laugh is what made the last cut look spammy.
    picks = punches[1::3][:3]
    emoji_inputs, chain, prev = [], [], "stage2"
    for n, p in enumerate(picks):
        path = os.path.join(EMOJI, ["laugh", "skull", "fire"][n % 3] + ".png")
        if not os.path.exists(path):
            continue
        idx = 1 + (len(inputs) // 2) + n
        emoji_inputs += ["-loop", "1", "-framerate", "25", "-t", f"{duration:.2f}", "-i", path]
        ex = W - 330 if n % 2 == 0 else 60
        ey = NEON_BAND_Y + 120
        nxt = f"em{n}"
        chain.append(
            f"[{idx}:v]scale=250:-1[e{n}];"
            f"[{prev}][e{n}]overlay=x={ex}:y='{ey}-150*exp(-7*max(0,t-{p}))*cos(15*max(0,t-{p}))'"
            f":enable='between(t,{p},{p + 1.25:.2f})'[{nxt}]")
        prev = nxt

    # A bed from assets/music if one is there, ducked under the dialogue.
    music = None
    mdir = os.path.join(ROOT, "assets", "music")
    if os.path.isdir(mdir):
        for f in sorted(os.listdir(mdir)):
            if f.lower().endswith((".mp3", ".wav", ".m4a", ".aac", ".flac")):
                music = os.path.join(mdir, f)
                break
    if music:
        midx = 1 + (len(inputs) // 2) + len(picks)
        emoji_inputs += ["-stream_loop", "-1", "-i", music]
        adelays.append(f"[{midx}:a]volume=0.20,atrim=0:{duration:.2f},asetpts=PTS-STARTPTS[mus]")
        labels.append("[mus]")

    agraph = ((";".join(adelays) + ";" if adelays else "") + "".join(labels)
              + f"amix=inputs={len(labels)}:duration=first:normalize=0,"
              + "loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    graph = (vgraph + ";" + (";".join(chain) + ";" if chain else "")
             + (f"[{prev}]null[v];" if chain else "[stage2]null[v];") + agraph)
    open(os.path.join(work, "graph.txt"), "w").write(graph)

    r = run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", tight]
            + inputs + emoji_inputs + [
        "-filter_complex", graph, "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-level", "4.1", "-c:a", "aac", "-b:a", "192k",
        "-ar", "48000", "-movflags", "+faststart", out])
    if r.returncode != 0:
        raise SystemExit("ffmpeg failed:\n" + r.stderr.decode()[-2200:])


def build_bleed(tight, out, shots, punches, srcW, srcH, keep, duration, work, label=""):
    tight_path = tight
    """
    Full-bleed layout, modelled on the Edit Flow reference.

    Nothing like the neon build: no bands, no reflections, no karaoke. The
    picture fills the frame, the source's own camera cuts supply the pace
    (ten in sixteen seconds in the reference), and a single label sits over
    it for part of the run. The song, not the room, carries the audio.
    """
    usableH = int(srcH * keep)
    fps = 25

    # The reference cuts about every 1.6s. A single-camera source cannot
    # supply that, but re-framing on the same cadence reads as cutting: each
    # segment takes a different size and offset around the same subject.
    CADENCE = float(os.environ.get("CADENCE", "2.0"))
    # Size varies per segment; position does not drift off the subject. An
    # earlier version also offset horizontally by up to 12% of frame width,
    # which on a 9:16 window cut from 16:9 is most of the window -- several
    # segments framed bare curtain or a shoulder.
    VARIANTS = [(1.00, 0.00), (1.26, -0.03), (1.12, 0.04), (1.38, 0.00), (1.18, -0.02)]
    split, vi = [], 0
    for (t0, t1, _parent) in shots:
        n = max(1, int(round((t1 - t0) / CADENCE)))
        step = (t1 - t0) / n
        for k in range(n):
            a, b = t0 + k * step, t0 + (k + 1) * step
            split.append((a, b, VARIANTS[vi % len(VARIANTS)]))
            vi += 1
    # Re-measure per segment: reusing the parent shot's box means every
    # re-frame in a thirty-second take is aimed at where the subject was at
    # the start of it, which is exactly when the subject has moved.
    print(f"  re-measuring subject for {len(split)} virtual segments…")
    shots, variants = [], []
    for (a, b, v) in split:
        shots.append((round(a, 2), round(b, 2), subject_box(tight_path, a, b, work)))
        variants.append(v)

    geo = []
    for ((t0, t1, box), (vz, vdx)) in zip(shots, variants):
        ch = int(min(usableH, max(usableH * 0.50,
                                  (box["y1"] - box["y0"]) * usableH / (0.86 * vz)))) // 2 * 2
        cw = min(srcW, int(ch * 9 / 16)) // 2 * 2
        ch = int(cw * 16 / 9) // 2 * 2
        cy = int(box["y0"] * usableH - 0.14 * ch)
        cx = int((box["cx"] + vdx) * srcW - cw / 2)
        geo.append((t1, max(0, min(srcW - cw, cx)), max(0, min(usableH - ch, cy)), cw, ch))
    # One crop size for the graph; the per-segment sizes above only decide
    # where each window sits, and the visible size change comes from the zoom.
    cw = min(g[3] for g in geo) // 2 * 2
    ch = int(cw * 16 / 9) // 2 * 2

    def nested(vals, default):
        e = str(default)
        for (t1, v) in reversed(vals):
            e = f"if(lt(t,{t1}),{v},{e})"
        return e

    xs = [(t1, max(0, min(srcW - cw, gx + (gw - cw) // 2))) for (t1, gx, gy, gw, gh) in geo]
    ys = [(t1, max(0, min(usableH - ch, gy + (gh - ch) // 2))) for (t1, gx, gy, gw, gh) in geo]
    zs = [(t1, f"({vz:.2f}+0.05*(t-{t0})/{max(0.4, t1 - t0)})")
          for (t0, t1, _), (vz, _) in zip(shots, variants)]
    xexpr, yexpr, zexpr = (nested(xs, (srcW - cw) // 2), nested(ys, (usableH - ch) // 2),
                           nested(zs, "1.0"))
    to_on = lambda e: re.sub(r"\bt\b", f"on/{fps}", e)

    parts = []
    if label:
        f = os.path.join(work, "_cards", "label.txt")
        os.makedirs(os.path.dirname(f), exist_ok=True)
        open(f, "w", encoding="utf-8").write(label.upper())
        # Magenta fill on a violet rim, as the reference sets it. Held for the
        # opening third rather than the whole clip -- so does the reference.
        hold = min(duration * 0.42, 7.0)
        parts.append(
            f"drawtext=fontfile='{esc(CAPTION_FONT)}':textfile='{esc(f)}'"
            f":fontcolor=0xFF3CC8:fontsize=76:borderw=8:bordercolor=0x6A2CE0"
            f":shadowx=0:shadowy=5:shadowcolor=0x000000B0"
            f":x=(w-tw)/2:y={H//2 - 40}:enable='between(t,0.35,{hold:.2f})'")

    vgraph = (
        f"[0:v]crop={cw}:{ch}:'{xexpr}':'{yexpr}',scale={W}:{H}:flags=lanczos,setsar=1,"
        f"zoompan=z='min(1.7,{to_on(zexpr)})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
        f":d=1:s={W}x{H}:fps={fps},"
        f"eq=contrast=1.07:saturation=1.12:brightness=0.012,unsharp=5:5:0.5"
        + (f",{','.join(parts)}" if parts else "") + "[stage2]"
    )
    return vgraph


def render_bleed(tight, out, vgraph, duration, work):
    """Song-led mix: the track carries it, the room sits underneath."""
    music = None
    mdir = os.path.join(ROOT, "assets", "music")
    if os.path.isdir(mdir):
        for f in sorted(os.listdir(mdir)):
            if f.lower().endswith((".mp3", ".wav", ".m4a", ".aac", ".flac")):
                music = os.path.join(mdir, f)
                break

    inputs, labels, pre = [], [], []
    # Source audio kept low: the crowd and the room still register, but the
    # song is the thing you hear, which is how the reference is mixed.
    pre.append(f"[0:a]volume=0.22[src]"); labels.append("[src]")
    if music:
        inputs += ["-stream_loop", "-1", "-i", music]
        pre.append(f"[1:a]atrim=0:{duration:.2f},asetpts=PTS-STARTPTS,volume=0.95,"
                   f"afade=t=in:st=0:d=0.6,afade=t=out:st={max(0, duration-1.2):.2f}:d=1.2[mus]")
        labels.append("[mus]")

    agraph = (";".join(pre) + ";" + "".join(labels)
              + f"amix=inputs={len(labels)}:duration=first:normalize=0,"
              + "loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    graph = vgraph + ";[stage2]null[v];" + agraph
    open(os.path.join(work, "graph.txt"), "w").write(graph)

    r = run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", tight] + inputs + [
        "-filter_complex", graph, "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-profile:v", "high", "-level", "4.1", "-c:a", "aac", "-b:a", "192k",
        "-ar", "48000", "-movflags", "+faststart", out])
    if r.returncode != 0:
        raise SystemExit("ffmpeg failed:\n" + r.stderr.decode()[-2000:])


if __name__ == "__main__":
    main()
