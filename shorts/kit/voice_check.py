"""Hears a Short's recorded narration back against its script: python voice_check.py <voice dir> < lines.json
For each line: its length, how many of the script's words were heard (Whisper base.en), whether each [tag]'s
laugh or sigh is really there, and what was heard. Run with vendor/voice-venv's python."""
import json, os, sys
import soundfile as sf
sys.path.insert(0, os.path.dirname(__file__))
from voice_turbo import SR, heard, WhisperModel  # noqa: E402

lines = json.load(sys.stdin)
asr = WhisperModel('base.en', device='cpu', compute_type='int8', download_root=os.path.join(os.path.dirname(__file__), '..', '..', 'vendor', 'whisper'), cpu_threads=2)
for n, captions in enumerate(lines):
    audio, rate = sf.read(os.path.join(sys.argv[1], f'line-{n + 1}.wav'), dtype='float32')
    text = ' '.join(captions)
    score, tags_ok, was = heard(asr, audio, text)
    flag = 'ok' if score >= 0.85 and tags_ok else 'FIX'
    print(f'{n + 1:2} {flag:3} {len(audio) / rate:5.2f}s  words {score:4.0%}  reactions {"-" if "[" not in text else ("yes" if tags_ok else "MISSING")} | {was}')
