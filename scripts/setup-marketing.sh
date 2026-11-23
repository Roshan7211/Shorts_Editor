#!/usr/bin/env bash
# One-time setup for the Marketing tab: Kokoro TTS (Apache-2.0) and the
# soundtrack synthesiser. Both run in vendor/marketing-venv; the voice model
# lives in vendor/kokoro. About 450MB in total.
#
# Kokoro needs Python 3.10+, and the system python here is 3.9, so uv is used
# to fetch a private 3.12 when it is available.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VENV="$ROOT/vendor/marketing-venv"
KOKORO="$ROOT/vendor/kokoro"
RELEASE="https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"

if [ ! -x "$VENV/bin/python" ]; then
  if command -v uv >/dev/null 2>&1; then
    uv venv -q -p 3.12 "$VENV"
  else
    python3 -m venv "$VENV"
  fi
fi

if command -v uv >/dev/null 2>&1; then
  uv pip install -q -p "$VENV/bin/python" kokoro-onnx numpy scipy soundfile
else
  "$VENV/bin/pip" install -q kokoro-onnx numpy scipy soundfile
fi

mkdir -p "$KOKORO"
# int8 is a quarter of the size of the fp32 model and indistinguishable for narration.
[ -f "$KOKORO/kokoro-v1.0.int8.onnx" ] || curl -fsSL -o "$KOKORO/kokoro-v1.0.int8.onnx" "$RELEASE/kokoro-v1.0.int8.onnx"
[ -f "$KOKORO/voices-v1.0.bin" ] || curl -fsSL -o "$KOKORO/voices-v1.0.bin" "$RELEASE/voices-v1.0.bin"

# Emoji for the Shorts: Google's Noto Color Emoji (SIL Open Font License 1.1), used instead of the system's,
# whose artwork has no published licence for use in videos.
FONTS="$ROOT/vendor/fonts"
mkdir -p "$FONTS"
[ -f "$FONTS/NotoColorEmoji.ttf" ] || curl -fsSL -o "$FONTS/NotoColorEmoji.ttf" "https://raw.githubusercontent.com/google/fonts/main/ofl/notocoloremoji/NotoColorEmoji-Regular.ttf"
[ -f "$FONTS/NotoColorEmoji-OFL.txt" ] || curl -fsSL -o "$FONTS/NotoColorEmoji-OFL.txt" "https://raw.githubusercontent.com/google/fonts/main/ofl/notocoloremoji/OFL.txt"

# espeak-ng silently drops long data paths, and the venv's copy sits too deep
# to be found. A copy at a shorter path is what makes phonemisation work.
DATA="$("$VENV/bin/python" -c 'import espeakng_loader; print(espeakng_loader.get_data_path())')"
rm -rf "$KOKORO/espeak-ng-data"
cp -R "$DATA" "$KOKORO/espeak-ng-data"

"$VENV/bin/python" -c 'import kokoro_onnx, scipy, soundfile; print("Marketing tab ready: Kokoro voice + soundtrack")'
