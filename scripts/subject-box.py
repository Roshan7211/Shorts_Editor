"""Report the salient subject's bounding box in a frame, using u2netp.

A sibling of photo-mask.py, which writes a matte for grading. This one throws
the matte away and keeps only the box, because framing a Short needs to know
where the subject's *head* stops, not how soft its edge is: a crop placed on a
centre of mass alone will happily shave the top of a skull, and a crop placed
on edge energy lands between two people on a two-shot and frames the microphone
between them. Both were real failures before this existed.

Usage: subject-box.py <model.onnx> <frame.png>
Prints: x0=<0-1> y0=<0-1> x1=<0-1> y1=<0-1> cx=<0-1> coverage=<0-1>
"""

import sys
import numpy as np
import onnxruntime
from PIL import Image

SIZE = 320
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
# Above this the pixel counts as subject. Deliberately high: u2netp's tail
# spreads a low response across the whole frame, and a low cut turns the box
# into the frame itself.
CUT = 0.45


def main(model_path: str, src_path: str) -> None:
    image = Image.open(src_path).convert("RGB")

    sample = np.asarray(image.resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float32) / 255.0
    sample = (sample - MEAN) / STD
    sample = sample.transpose(2, 0, 1)[None, ...].astype(np.float32)

    session = onnxruntime.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    pred = session.run(None, {session.get_inputs()[0].name: sample})[0][0][0]
    lo, hi = float(pred.min()), float(pred.max())
    pred = (pred - lo) / (hi - lo + 1e-8)

    mask = pred >= CUT
    if not mask.any():
        print("x0=0.25 y0=0.15 x1=0.75 y1=0.95 cx=0.5 coverage=0")
        return

    ys, xs = np.where(mask)
    h, w = mask.shape

    # Column profile, so cx follows the densest part of the subject rather than
    # the midpoint of its extremes — on a two-shot the extremes straddle both
    # people and their midpoint is the gap between them.
    col = mask.sum(axis=0).astype(np.float32)
    cx = float((col * np.arange(w)).sum() / max(col.sum(), 1)) / max(w - 1, 1)

    # The top of the box is the head, and it is the number the framing cares
    # about most, so take a robust percentile rather than the single highest
    # pixel, which is usually a stray hair or a microphone.
    y0 = float(np.percentile(ys, 1.5)) / max(h - 1, 1)
    y1 = float(np.percentile(ys, 99.5)) / max(h - 1, 1)
    x0 = float(np.percentile(xs, 1.5)) / max(w - 1, 1)
    x1 = float(np.percentile(xs, 98.5)) / max(w - 1, 1)

    print(f"x0={x0:.4f} y0={y0:.4f} x1={x1:.4f} y1={y1:.4f} cx={cx:.4f} "
          f"coverage={mask.mean():.4f}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
