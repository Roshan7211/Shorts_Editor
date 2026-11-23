"""The channel's narrator: Chatterbox Turbo (Resemble AI, MIT) speaking in one voice for every Short, with
[laugh], [chuckle] and [sigh] where the script asks for them, and when each caption is spoken.

Run with vendor/voice-venv's python (make.ts does, for a script.js whose SPEAKER says engine: 'turbo').
Reads one JSON object on stdin, like voice.py:
  {"model": "vendor/chatterbox-turbo", "ref": ".../narrator.wav", "dir": "/abs/voice",
   "kokoro": {"model": ..., "voices": ..., "espeak": ...},
   "lines": [["One man", "in a giant costume head", "lost his head.", "Literally. [chuckle]"], ...]}
and prints {"lines": [{"duration": 2.4, "captions": [[0.0, 0.52], ...]}]}.

Each line is read whole, as line-N.wav. The model can wander off the words or skip a laugh, so every reading is
heard back: Whisper (base.en, MIT) writes down what was said, which must match the script's words, and every
[tag] must have real sound where it belongs (after the words for a closing tag, a gap between them otherwise).
A reading that fails is read again, sampled differently, up to four times, and the best one kept.
"only": [3, 7] reads just those lines again and keeps the others as "existing" gives them.

It says nothing about when each word is spoken, so the caption times come by way of Kokoro: Kokoro reads the
line (its tags left out) and finds its captions the way voice.py does, and that reading is lined up with the
narrator's by how the two sound (dynamic time warping over their spectra, which only needs the same words, not
the same voice). A tag's laugh is left in the gap between the captions either side of it.
"""
import json
import os
import re
import sys

import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import EspeakConfig, Kokoro
from scipy.signal import resample_poly
from transformers import AutoTokenizer
from faster_whisper import WhisperModel
from difflib import SequenceMatcher

sys.path.insert(0, os.path.dirname(__file__))
from voice import HOP, spectra, warp  # noqa: E402

SR, START, STOP, SILENCE, HEADS, HEAD_DIM = 24000, 6561, 6562, 4299, 16, 64
TAG = re.compile(r'\s*\[(laugh|chuckle|sigh|cough|gasp|groan|sniff|clear throat|shush)\]\s*', re.I)


class Turbo:
    def __init__(self, model):
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = os.cpu_count() or 4
        load = lambda n: ort.InferenceSession(f'{model}/onnx/{n}_quantized.onnx', opts, providers=['CPUExecutionProvider'])
        self.encoder, self.embed, self.lm, self.decoder = load('speech_encoder'), load('embed_tokens'), load('language_model'), load('conditional_decoder')
        self.tok = AutoTokenizer.from_pretrained(model)
        self.voice = None

    def use(self, ref):
        audio, rate = sf.read(ref, dtype='float32')
        audio = audio.mean(axis=1) if audio.ndim > 1 else audio
        if rate != SR:
            audio = resample_poly(audio, SR, rate).astype(np.float32)
        self.voice = self.encoder.run(None, {'audio_values': audio[None, :]})

    def say(self, text, seed=None, penalty=1.2, max_tokens=1500):
        """The model card's loop; greedy unless a seed asks for a sampled reading (temperature 0.8, top 50)."""
        rng = np.random.default_rng(seed) if seed is not None else None
        cond, prompt, spk_emb, spk_feat = self.voice
        ids = self.tok(text, return_tensors='np')['input_ids'].astype(np.int64)
        gen = np.array([[START]], dtype=np.int64)
        for i in range(max_tokens):
            emb = self.embed.run(None, {'input_ids': ids})[0]
            if i == 0:
                emb = np.concatenate((cond, emb), axis=1)
                b, n, _ = emb.shape
                past = {x.name: np.zeros([b, HEADS, 0, HEAD_DIM], dtype=np.float16 if x.type == 'tensor(float16)' else np.float32) for x in self.lm.get_inputs() if 'past_key_values' in x.name}
                mask, pos = np.ones((b, n), dtype=np.int64), np.arange(n, dtype=np.int64)[None, :]
            logits, *present = self.lm.run(None, dict(inputs_embeds=emb, attention_mask=mask, position_ids=pos, **past))
            logits = logits[:, -1, :].copy()
            s = np.take_along_axis(logits, gen, axis=1)
            np.put_along_axis(logits, gen, np.where(s < 0, s * penalty, s / penalty), axis=1)
            if rng is None:
                nxt = int(np.argmax(logits[0]))
            else:
                top = np.argsort(logits[0])[-50:]
                p = np.exp((logits[0, top] - logits[0, top].max()) / 0.8)
                nxt = int(rng.choice(top, p=p / p.sum()))
            ids = np.array([[nxt]], dtype=np.int64)
            gen = np.concatenate((gen, ids), axis=-1)
            if nxt == STOP:
                break
            mask, pos = np.concatenate([mask, np.ones((b, 1), dtype=np.int64)], axis=1), pos[:, -1:] + 1
            for j, k in enumerate(past):
                past[k] = present[j]
        tokens = np.concatenate([prompt, gen[:, 1:-1], np.full((1, 3), SILENCE, dtype=np.int64)], axis=1)
        return self.decoder.run(None, dict(speech_tokens=tokens, speaker_embeddings=spk_emb, speaker_features=spk_feat))[0].squeeze(0)


def trim(audio, floor=0.012):
    """Off with the silence at either end, keeping 60 ms of air."""
    loud = np.flatnonzero(np.abs(audio) > floor * np.abs(audio).max())
    if not len(loud):
        return audio
    pad = int(0.06 * SR)
    return audio[max(0, loud[0] - pad):loud[-1] + pad]


NUMBERS = set('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million'.split())


def words_of(text):
    """The words to compare, numbers left out: the script spells them, Whisper writes digits."""
    words = re.sub(r"[^a-z0-9' ]", ' ', TAG.sub(' ', text).lower().replace('-', ' ')).split()
    return [w for w in words if w not in NUMBERS and not w.isdigit()]


def heard(asr, audio, text):
    """How well a reading says the script (0..1), whether each tag was performed, and what was heard."""
    a16 = resample_poly(audio, 16000, SR).astype(np.float32)
    segs, _ = asr.transcribe(a16, beam_size=5, word_timestamps=True)
    got = [w for s in segs for w in s.words]
    said = [w for w in (re.sub(r"[^a-z0-9']", '', x.word.lower()) for x in got) if w and not w.isdigit() and w not in NUMBERS]
    want = words_of(text)
    score = SequenceMatcher(None, want, said).ratio() if want else 1.0
    # Each tag sits after some number of the script's words; it was performed if there is sound there that is not words.
    env = np.sqrt(np.convolve(audio ** 2, np.ones(480) / 480, 'same'))
    loud = env > 0.03 * np.abs(audio).max()
    tags_ok = True
    for m in TAG.finditer(text):
        # Where the tag falls, counted in the words Whisper writes (numbers included, as it hears them).
        before = len(re.sub(r"[^a-z0-9' ]", ' ', TAG.sub(' ', text[:m.start()]).lower().replace('-', ' ')).split())
        before = min(before, len(got))
        if before >= len(got):
            start, end = (got[-1].end if got else 0), len(audio) / SR
        else:
            start, end = (got[before - 1].end if before else 0), got[before].start
        sound = loud[int(start * SR):int(end * SR)].sum() / SR
        tags_ok &= sound >= 0.45
    return score, tags_ok, ' '.join(w.word.strip() for w in got)


def expected(text):
    """Roughly how long a narrator takes over these words, with a beat for each laugh or sigh."""
    words = len(TAG.sub(' ', text).split())
    return words / 3.0 + 0.9 * len(TAG.findall(text)) + 0.3


def main():
    req = json.load(sys.stdin)
    asr = WhisperModel('base.en', device='cpu', compute_type='int8', download_root=req['whisper'], cpu_threads=os.cpu_count() or 2)
    only = set(req.get('only') or [])
    existing = req.get('existing') or []
    turbo = Turbo(req['model'])
    turbo.use(req['ref'])
    k = req['kokoro']
    kokoro = Kokoro(k['model'], k['voices'], espeak_config=EspeakConfig(data_path=k['espeak']))
    guide = lambda text: kokoro.create(TAG.sub(' ', text).strip(), voice=k.get('voice', 'bm_george'), speed=1.1, lang='en-gb')[0]
    os.makedirs(req['dir'], exist_ok=True)
    out = []
    for n, captions in enumerate(req['lines']):
        if only and (n + 1) not in only and n < len(existing):
            out.append(existing[n])
            continue
        text = ' '.join(captions)
        want = expected(text)
        best, best_mark = None, -1
        for attempt in range(4):
            audio = trim(turbo.say(text, seed=None if attempt == 0 else 1000 * n + attempt))
            seconds = len(audio) / SR
            score, tags_ok, was = heard(asr, audio, text)
            ok = 0.6 * want <= seconds <= 1.6 * want + 0.5 and score >= 0.85 and tags_ok
            mark = score + (0.5 if tags_ok else 0) - abs(seconds - want) / max(want, 1) * 0.3
            print(f'  line {n + 1}: {seconds:.2f}s, words {score:.0%}, reactions {"yes" if tags_ok else "MISSING"}{"" if ok else " -> reading again"} | heard: {was}', file=sys.stderr)
            if mark > best_mark:
                best, best_mark = audio, mark
            if ok:
                break
        audio = best
        seconds = len(audio) / SR
        sf.write(os.path.join(req['dir'], f'line-{n + 1}.wav'), audio, SR)
        # Kokoro's reading, where each caption ends in it, and then where that falls in the narrator's.
        line = guide(text)
        parts = [guide(c) for c in captions]
        ends = np.cumsum([len(p) for p in parts]) / SR
        inside = warp(spectra(np.concatenate(parts), SR), spectra(line, SR))
        cut = [float(inside[min(len(inside) - 1, int(e / HOP))]) * HOP for e in ends[:-1]]
        onto = warp(spectra(line, SR), spectra(audio, SR))
        at = [0.0] + [float(onto[min(len(onto) - 1, int(c / HOP))]) * HOP + 0.0125 for c in cut] + [seconds]
        at = np.maximum.accumulate(at)
        out.append({'duration': round(seconds, 3), 'captions': [[round(float(a), 3), round(float(b), 3)] for a, b in zip(at, at[1:])]})
    json.dump({'lines': out}, sys.stdout)


if __name__ == '__main__':
    main()
