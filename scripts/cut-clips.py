#!/usr/bin/env python3
"""
Cut vertical Shorts out of a long source using word timings pulled from
YouTube's own ASR track.

Output keeps the source frame rate; resampling 25->30 duplicates frames
and adds judder on pans for no benefit.

Layout is fit-on-blur rather than a centre crop: a 16:9 panel show cut to 9:16
loses 69% of the frame width, which puts whoever is speaking off-screen on any
wide shot. Fitting the full frame over a blurred fill keeps every shot readable
and leaves the lower third free for captions.

Caption styling mirrors server/src/ffmpeg/captions.ts so clips sit alongside
generated Shorts without looking like they came from a different channel.
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FFMPEG = os.path.join(ROOT, "vendor", "bin", "ffmpeg")
FONTS = os.path.join(ROOT, "assets", "fonts")
FONT_FILE = os.path.join(FONTS, "NotoSansDevanagari-Static-Bold.ttf")

W, H = 1080, 1920
CARD_CHARS, CARD_WORDS = 13, 3
# Devanagari stacks matras above and below the baseline, so it needs a smaller
# point size than Bebas at the same optical weight, and more room underneath.
SIZE, SIZE_HIT, MARGIN_V = 104, 112, 620


def ass_time(s):
    s = max(s, 0)
    return f"{int(s//3600)}:{int(s%3600//60):02d}:{int(s%60):02d}.{min(round(s%1*100),99):02d}"


def cards(words, t0, t1):
    """Group words into caption cards by character budget, as captions.ts does."""
    out, group, chars = [], [], 0
    def flush():
        nonlocal group, chars
        if not group:
            return
        text = " ".join(w for _, w in group)
        out.append([group[0][0], group[-1][0] + 0.55, text,
                    text.endswith(("।", ".", "!", "?"))])
        group, chars = [], 0
    for t, w in words:
        if not (t0 <= t <= t1) or w.startswith("["):
            continue
        group.append((t, w))
        chars += len(w) + 1
        if chars >= CARD_CHARS or len(group) >= CARD_WORDS:
            flush()
    flush()
    # A card must clear before the next one draws: word timings overlap freely,
    # and two drawtext layers alive at once render on top of each other.
    for a, b in zip(out, out[1:]):
        a[1] = min(a[1], b[0] - 0.01)
    return [tuple(c) for c in out if c[1] > c[0]]


def drawtext_chain(cues, offset, cards_dir, slug):
    """
    Captions as chained drawtext filters rather than an ASS file.

    libass in the vendored ffmpeg was built without HarfBuzz, so Devanagari
    matras never attach to their base consonant and every vowel sign renders as
    a dotted circle. ffmpeg's own drawtext path *is* HarfBuzz-shaped and renders
    the same string correctly, so captions go through drawtext instead.

    The overshoot-and-settle pop from captions.ts is reproduced with two layers
    per card -- one oversized for 70ms, then the settled one -- because
    drawtext's fontsize is fixed for the life of the filter.
    """
    os.makedirs(cards_dir, exist_ok=True)
    parts = []
    for i, (s0, e0, text, hit) in enumerate(cues):
        s0, e0 = round(s0 - offset, 3), round(e0 - offset, 3)
        if e0 <= s0 or not text.strip():
            continue
        tf = os.path.join(cards_dir, f"{slug}-{i:03d}.txt")
        open(tf, "w", encoding="utf-8").write(text.strip())
        base = SIZE_HIT if hit else SIZE
        colour = "0xF5C542" if hit else "white"
        pop_end = min(s0 + 0.07, e0)
        for size, a, b in ((round(base * 1.14), s0, pop_end), (base, pop_end, e0)):
            if b <= a:
                continue
            parts.append(
                f"drawtext=fontfile='{FONT_FILE}':textfile='{tf}'"
                f":fontcolor={colour}:fontsize={size}"
                f":borderw=7:bordercolor=0x101010"
                f":shadowx=0:shadowy=4:shadowcolor=0x000000A0"
                f":x=(w-tw)/2:y={H - MARGIN_V}-th/2"
                f":enable='between(t,{a},{b})'"
            )
    return ",".join(parts)


def build(src, clip, words, outdir, index):
    start, end = clip["start"], clip["end"]
    dur = round(end - start, 2)
    slug = f"clip-{index:02d}"
    out = os.path.join(outdir, f"{slug}.mp4")
    caps = drawtext_chain(cards(words, start, end), start,
                          os.path.join(outdir, "_cards"), slug)

    # Blurred 9:16 fill behind the fitted 16:9 frame, then burned captions.
    vf = (
        # The show burns its own romanised subtitles and a lower-third name card
        # into the bottom of the frame -- present in 35-78% of frames across
        # these clips. Cropping to the top 780px removes both, so our captions
        # are the only ones on screen.
        f"[0:v]crop=1600:780:160:0,split=2[bg][fg];"
        # Background comes from the cropped region too. Built from the full
        # frame it would still carry their subtitle, legible through the blur.
        f"[bg]scale={W}:{H}:force_original_aspect_ratio=increase,"
        f"crop={W}:{H},gblur=sigma=30,eq=brightness=-0.06:saturation=0.8[bgb];"
        f"[fg]scale={W}:-2:flags=lanczos[fgs];"
        f"[bgb][fgs]overlay=(W-w)/2:560[comp];"
        f"[comp]{caps}[v]"
    )

    cmd = [
        FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
        "-ss", str(start), "-t", str(dur), "-i", src,
        "-filter_complex", vf, "-map", "[v]", "-map", "0:a:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.1",
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart",
        out,
    ]
    print(f"  {slug}  {dur:5.1f}s  {clip['name']}", flush=True)
    subprocess.run(cmd, check=True)
    return out


def main():
    job = sys.argv[1]
    src = os.path.join(job, "source.mp4")
    clips = json.load(open(os.path.join(job, "clips.json")))
    words = json.load(open(os.path.join(job, "words.json")))
    outdir = os.path.join(job, "clips")
    os.makedirs(outdir, exist_ok=True)
    print(f"cutting {len(clips)} clips from {src}")
    for i, c in enumerate(clips, 1):
        build(src, c, words, outdir, i)
    print("done ->", outdir)


if __name__ == "__main__":
    main()
