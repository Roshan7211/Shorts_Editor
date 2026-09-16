"""Write a soft grayscale subject matte for a photo, using u2netp.

A sibling of segment.py, which cuts characters out of generated stills. The
difference is the direction of the edge error. segment.py erodes, because a
cutout that carries a rim of the old background into a composite looks broken.
Here the matte selects what stays sharp while everything else is blurred, so
eroding would blur the subject's own outline — the exact artefact that makes
fake depth of field obvious. This dilates instead, then feathers wide.

The model runs at a fixed 320x320 internally, so there is nothing to gain from
feeding it the full-resolution photo; the caller passes a reduced copy.

Usage: photo-mask.py <model.onnx> <input.png> <output.png>
Prints: coverage=<0-1> cx=<0-1> cy=<0-1>
"""

import sys
import numpy as np
import onnxruntime
from PIL import Image, ImageFilter

SIZE = 320
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def main(model_path: str, src_path: str, dst_path: str) -> None:
    image = Image.open(src_path).convert("RGB")

    sample = np.asarray(image.resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float32) / 255.0
    sample = (sample - MEAN) / STD
    sample = sample.transpose(2, 0, 1)[None, ...].astype(np.float32)

    session = onnxruntime.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    prediction = session.run(None, {session.get_inputs()[0].name: sample})[0][0][0]

    lo, hi = float(prediction.min()), float(prediction.max())
    prediction = (prediction - lo) / (hi - lo + 1e-8)

    mask = Image.fromarray((prediction * 255).astype(np.uint8)).resize(image.size, Image.LANCZOS)
    # Grow the matte past the subject, then feather across the surplus. The
    # feather radius scales with the image so the falloff looks the same at any
    # size, and a wide falloff is what separates depth of field from a sticker.
    radius = max(1, round(min(image.size) / 220))
    mask = mask.filter(ImageFilter.MaxFilter(radius * 2 + 1))
    mask = mask.filter(ImageFilter.GaussianBlur(radius * 2.5))
    mask.save(dst_path)

    array = np.asarray(mask, dtype=np.float32) / 255.0
    total = float(array.sum())
    height, width = array.shape

    # Centre of mass, so the smart crop frames the subject rather than the
    # frame. Falls back to the middle when the model found nothing salient.
    if total > 1e-3:
        ys, xs = np.mgrid[0:height, 0:width]
        cx = float((array * xs).sum() / total) / max(width - 1, 1)
        cy = float((array * ys).sum() / total) / max(height - 1, 1)
    else:
        cx = cy = 0.5

    print(f"coverage={array.mean():.4f} cx={cx:.4f} cy={cy:.4f}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3])
