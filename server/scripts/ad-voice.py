"""Voiceover lines for the Marketing tab, with Kokoro (Apache-2.0).

Reads one JSON object on stdin:
  {"model": ..., "voices": ..., "espeak": ..., "voice": "af_heart",
   "speed": 1.0, "lines": [{"text": "...", "out": "/abs/line-1.wav", "maxSeconds": 4.5}]}

Writes each line as a 24kHz WAV and prints {"durations": [...]} on stdout.
The model is loaded once for every line, which is most of the cost.

A line that runs past its `maxSeconds` is re-read up to 15% faster rather than
cut: a scene can grow, but a voice that is obviously sped up sounds cheap.
"""
import json
import sys

import soundfile as sf
from kokoro_onnx import EspeakConfig, Kokoro


def main():
    req = json.load(sys.stdin)
    kokoro = Kokoro(req['model'], req['voices'], espeak_config=EspeakConfig(data_path=req['espeak']))
    base = float(req.get('speed', 1.0))
    durations = []
    for line in req['lines']:
        text = line['text'].strip()
        limit = line.get('maxSeconds')
        for speed in (base, base * 1.08, base * 1.15):
            samples, rate = kokoro.create(text, voice=req['voice'], speed=speed, lang=req.get('lang', 'en-us'))
            seconds = len(samples) / rate
            if not limit or seconds <= limit:
                break
        sf.write(line['out'], samples, rate)
        durations.append(round(seconds, 3))
    json.dump({'durations': durations}, sys.stdout)


if __name__ == '__main__':
    main()
