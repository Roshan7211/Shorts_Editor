"""Cut the subject out of an image, writing an RGBA PNG.

Runs the u2netp salient-object model directly through onnxruntime rather than
via rembg: on Python 3.9 the rembg dependency graph sends pip into a very long
resolver backtrack, and all we actually need is one 4.5MB model and ~40 lines.

Usage: segment.py <model.onnx> <input.png> <output.png>
"""

import sys
import numpy as np
import onnxruntime
from PIL import Image, ImageFilter

# u2netp expects a fixed 320x320 input, normalised with these constants.
SIZE = 320
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def main(model_path: str, src_path: str, dst_path: str) -> None:
    image = Image.open(src_path).convert("RGB")

    sample = np.asarray(image.resize((SIZE, SIZE), Image.LANCZOS), dtype=np.float32) / 255.0
    sample = (sample - MEAN) / STD
    # NHWC -> NCHW
    sample = sample.transpose(2, 0, 1)[None, ...].astype(np.float32)

    session = onnxruntime.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    prediction = session.run(None, {session.get_inputs()[0].name: sample})[0][0][0]

    # The raw map is unnormalised; rescale to full range before thresholding.
    lo, hi = float(prediction.min()), float(prediction.max())
    prediction = (prediction - lo) / (hi - lo + 1e-8)

    mask = Image.fromarray((prediction * 255).astype(np.uint8)).resize(
        image.size, Image.LANCZOS
    )
    # Pull the matte in by a pixel or two first. The model's edge sits slightly
    # outside the subject, so without this the cutout carries a halo of the
    # original background colour into the composite.
    mask = mask.filter(ImageFilter.MinFilter(5))
    # Then feather, so the composite doesn't show a hard cutout line.
    mask = mask.filter(ImageFilter.GaussianBlur(1.4))

    cutout = image.convert("RGBA")
    cutout.putalpha(mask)
    cutout.save(dst_path)

    coverage = float(np.asarray(mask, dtype=np.float32).mean() / 255.0)
    print(f"coverage={coverage:.3f}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3])
