"""AI footage on a Modal GPU, driven from this Mac. ASK ROSHAN BEFORE EVERY RUN (memory: ask-before-modal-render).

  M=vendor/modal-venv/bin/modal; F=shorts/kit/cloud/wan.py
  $M run $F::fetch --what t2v|i2v|qwen                        # once per model: weights into the Modal volume (CPU)
  $M run $F::stills --shots <json> [--n 2] [--only s03,s07]   # Qwen-Image-2512 candidates -> output/shorts/<name>/stills
  $M run $F::animate --shots <json> [--only s03]              # Wan 2.2 image-to-video from each "pick" -> .../clips
  $M run $F::main --shots <json> [--only s03]                 # Wan 2.2 text-to-video straight from "prompt" -> .../clips

Shots file: {"name": "...", "width": 480, "height": 832, "shots": [{"id": "s01", "seed": 1,
  "still": "<image prompt>", "pick": "s01-2", "motion": "<what moves>", "prompt": "<text-to-video prompt>"}]}
width/height are the clip size (480x832 draft, 720x1280 full); stills are always made at Qwen's 9:16, 928x1664.

Retries never overwrite: a still re-run numbers on from the highest candidate already on disk (s03-3, s03-4…) with
new seeds, and a re-animated clip is saved as s03-v2.mp4, s03-v3.mp4…

Each GPU job streams its results back one by one and they are saved as they arrive, so a timeout or crash only
loses the item in progress (the 15 Nov version returned everything at the end: 20 stills were ~26.5 of 30 minutes).

Models (all Apache-2.0): Qwen-Image-2512; Wan2.2 T2V/I2V A14B with the lightx2v Wan2.2-Lightning 4-step LoRAs.

Spend guard: every run is costed at its worst case (timeout x per-second rate) and refused if that would take
spend.json past STOP_AT; afterwards the real wall time is logged at the same rates. Modal's workspace budget ($30)
is the second stop.
"""
import io
import json
import re
import time
from pathlib import Path

import modal

# Module level runs inside the container too, where this file is /root/wan.py: nothing here may assume the
# repo's folder layout (parents[3] crashed every container start on 15 Nov). Repo paths come from out_dir().
HERE = Path(__file__).resolve().parent
LEDGER = HERE / "spend.json"
STOP_AT = 25.0  # dollars; the free monthly credit is $30

# Modal list prices, $/second (modal.com/pricing, read 15 Nov 2026).
GPU_RATE = {"A100-80GB": 0.000694, "H100": 0.001097, "L40S": 0.000542, "T4": 0.000164}
CPU_RATE = 0.0000131  # per physical core
RAM_RATE = 0.00000222  # per GiB

GPU, CPU = "A100-80GB", 4
# Measured 15 Nov on the A100: Qwen loads in 40 s and makes a 928x1664 still in ~77 s; Wan I2V loads in ~177 s and
# makes a 720x1280 81-frame clip in ~185 s. An hour fits 40+ stills or ~18 full-size clips.
VIDEO_RAM_GIB, VIDEO_TIMEOUT = 128, 60 * 60  # both Wan experts sit in RAM between GPU turns
STILL_RAM_GIB, STILL_TIMEOUT = 64, 60 * 60  # Qwen-Image fits on the GPU whole
FETCH_CPU, FETCH_RAM_GIB, FETCH_TIMEOUT = 4, 8, 3 * 3600
STILL_W, STILL_H = 928, 1664

W = "/weights"
T2V = f"{W}/wan22-t2v-a14b"
I2V = f"{W}/wan22-i2v-a14b"
QWEN = f"{W}/qwen-image-2512"
LORA_T2V = f"{W}/lightning/Wan2.2-T2V-A14B-4steps-lora-250928"
LORA_I2V = f"{W}/lightning/Wan2.2-I2V-A14B-4steps-lora-rank64-Seko-V1"
SOURCES = {
    "t2v": ("Wan-AI/Wan2.2-T2V-A14B-Diffusers", T2V, "Wan2.2-T2V-A14B-4steps-lora-250928"),
    "i2v": ("Wan-AI/Wan2.2-I2V-A14B-Diffusers", I2V, "Wan2.2-I2V-A14B-4steps-lora-rank64-Seko-V1"),
    "qwen": ("Qwen/Qwen-Image-2512", QWEN, None),
}
# Qwen's own recommended negative prompt (low res, deformed, oversaturated, waxy, over-smooth, "AI look", messy
# composition, garbled text) plus the things the first test invented.
NEGATIVE = ("低分辨率，低画质，肢体畸形，手指畸形，画面过饱和，蜡像感，人脸无细节，过度光滑，画面具有AI感。构图混乱。文字模糊，扭曲。"
            " fence, wire mesh, cage, zoo enclosure, man-made structures, text, watermark, oversharpened, HDR, haze, bloom")

app = modal.App("shorts-wan")
vol = modal.Volume.from_name("wan-weights", create_if_missing=True)
image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg")
    .pip_install(
        # diffusers 0.43 needs huggingface_hub >= 1.32, which needs transformers 5; hub 1.x+ downloads via hf-xet,
        # so the old hf_transfer extra is gone.
        "torch==2.8.0", "diffusers==0.43.0", "transformers==5.23.0", "huggingface_hub==2.4.0",
        "accelerate==1.15.0", "peft==0.21.3", "ftfy", "sentencepiece", "safetensors", "imageio", "imageio-ffmpeg",
        "pillow",
    )
)


# ---------- on the Mac: spend ledger, checks, file names ----------

def rate(gpu: str | None, cpu: int, ram_gib: int) -> float:
    return (GPU_RATE[gpu] if gpu else 0) + cpu * CPU_RATE + ram_gib * RAM_RATE


def spent() -> float:
    return sum(e["cost"] for e in json.loads(LEDGER.read_text())) if LEDGER.exists() else 0.0


def guard(what: str, worst: float):
    so_far = spent()
    print(f"Spend so far ${so_far:.2f}; this run at worst ${worst:.2f}; stop at ${STOP_AT:.2f}")
    if so_far + worst > STOP_AT:
        raise SystemExit(f"Refused: {what} could take spend past ${STOP_AT:.2f}.")


def log(what: str, seconds: float, per_second: float):
    entries = json.loads(LEDGER.read_text()) if LEDGER.exists() else []
    entries.append({"what": what, "at": time.strftime("%Y-%m-%d %H:%M"), "seconds": round(seconds), "cost": round(seconds * per_second, 3)})
    LEDGER.write_text(json.dumps(entries, indent=2) + "\n")
    print(f"Logged ${seconds * per_second:.2f} for {what}; total ${spent():.2f}")


def out_dir(name: str, kind: str) -> Path:
    d = HERE.parents[2] / "output" / "shorts" / name / kind  # shorts/kit/cloud -> repo root
    d.mkdir(parents=True, exist_ok=True)
    return d


def load_spec(path: str, only: str, needs: tuple[str, ...]) -> tuple[dict, list[dict]]:
    """Reads the shots file and checks it on the Mac, before any GPU time is paid for."""
    spec = json.loads(Path(path).read_text())
    for key in ("name", "shots"):
        if key not in spec:
            raise SystemExit(f"Shots file has no \"{key}\".")
    w, h = spec.get("width", 480), spec.get("height", 832)
    if w % 16 or h % 16:
        raise SystemExit(f"Clip size {w}x{h}: both sides must divide by 16.")
    ids = [s.get("id") for s in spec["shots"]]
    if len(set(ids)) != len(ids) or None in ids:
        raise SystemExit(f"Shot ids must be present and unique: {ids}")
    wanted = {x.strip() for x in only.split(",") if x.strip()}
    if wanted - set(ids):
        raise SystemExit(f"--only names unknown shots: {sorted(wanted - set(ids))}")
    shots = [s for s in spec["shots"] if not wanted or s["id"] in wanted]
    for s in shots:
        missing = [k for k in needs if not s.get(k)]
        if missing:
            raise SystemExit(f"Shot {s['id']} is missing {missing}.")
    return spec, shots


def next_candidate(folder: Path, shot_id: str) -> int:
    """Highest candidate number already saved for this shot (s03-1.png, s03-2.png… -> 2)."""
    nums = [int(m.group(1)) for p in folder.glob(f"{shot_id}-*.png") if (m := re.fullmatch(rf"{re.escape(shot_id)}-(\d+)\.png", p.name))]
    return max(nums, default=0)


def clip_path(folder: Path, shot_id: str) -> Path:
    """s03.mp4 the first time, then s03-v2.mp4, s03-v3.mp4… so a retake never overwrites."""
    p, v = folder / f"{shot_id}.mp4", 2
    while p.exists():
        p, v = folder / f"{shot_id}-v{v}.mp4", v + 1
    return p


# ---------- on Modal: the GPU work (each yields results one at a time) ----------

@app.function(image=image, volumes={W: vol}, cpu=FETCH_CPU, memory=FETCH_RAM_GIB * 1024, timeout=FETCH_TIMEOUT)
def download(what: str):
    from huggingface_hub import hf_hub_download, snapshot_download

    repo, dest, lora = SOURCES[what]
    snapshot_download(repo, local_dir=dest, ignore_patterns=["assets/*", "*.md", "*.jpg", "*.png", "*.mp4"])
    if lora:
        for f in ("high_noise_model.safetensors", "low_noise_model.safetensors"):
            hf_hub_download("lightx2v/Wan2.2-Lightning", f"{lora}/{f}", local_dir=f"{W}/lightning")
    vol.commit()
    return sorted(str(p.relative_to(W)) for p in Path(dest).rglob("*") if p.is_file())


def lightning(pipe, folder: str):
    pipe.load_lora_weights(folder, weight_name="high_noise_model.safetensors", adapter_name="light")
    pipe.load_lora_weights(folder, weight_name="low_noise_model.safetensors", adapter_name="light_2", load_into_transformer_2=True)
    pipe.set_adapters(["light", "light_2"], adapter_weights=[1.0, 1.0])
    pipe.enable_model_cpu_offload()


def to_mp4(frames) -> bytes:
    import tempfile

    from diffusers.utils import export_to_video

    with tempfile.NamedTemporaryFile(suffix=".mp4") as f:
        export_to_video(frames, f.name, fps=16, quality=9)
        return Path(f.name).read_bytes()


@app.function(image=image, gpu=GPU, cpu=CPU, memory=VIDEO_RAM_GIB * 1024, volumes={W: vol}, timeout=VIDEO_TIMEOUT)
def render(shots: list[dict], width: int, height: int, frames: int):
    import torch
    from diffusers import WanPipeline

    t0 = time.time()
    pipe = WanPipeline.from_pretrained(T2V, torch_dtype=torch.bfloat16)
    lightning(pipe, LORA_T2V)
    print(f"loaded in {time.time() - t0:.0f}s")
    for shot in shots:
        t = time.time()
        video = pipe(
            prompt=shot["prompt"], height=height, width=width, num_frames=frames,
            num_inference_steps=4, guidance_scale=1.0, guidance_scale_2=1.0,
            generator=torch.Generator("cpu").manual_seed(shot.get("seed", 0)),
        ).frames[0]
        print(f"{shot['id']}: {time.time() - t:.0f}s")
        yield {"id": shot["id"], "seconds": round(time.time() - t), "mp4": to_mp4(video)}


@app.function(image=image, gpu=GPU, cpu=CPU, memory=STILL_RAM_GIB * 1024, volumes={W: vol}, timeout=STILL_TIMEOUT)
def make_stills(jobs: list[dict], steps: int):
    """jobs: [{"name": "s03-3", "prompt": ..., "seed": ...}] — names and seeds are decided on the Mac."""
    import torch
    from diffusers import DiffusionPipeline

    t0 = time.time()
    pipe = DiffusionPipeline.from_pretrained(QWEN, torch_dtype=torch.bfloat16).to("cuda")
    print(f"loaded in {time.time() - t0:.0f}s")
    for job in jobs:
        t = time.time()
        img = pipe(
            prompt=job["prompt"], negative_prompt=NEGATIVE, width=STILL_W, height=STILL_H,
            num_inference_steps=steps, true_cfg_scale=4.0, generator=torch.Generator("cuda").manual_seed(job["seed"]),
        ).images[0]
        buf = io.BytesIO()
        img.save(buf, "PNG")
        print(f"{job['name']}: {time.time() - t:.0f}s")
        yield {"name": job["name"], "seed": job["seed"], "seconds": round(time.time() - t), "png": buf.getvalue()}


@app.function(image=image, gpu=GPU, cpu=CPU, memory=VIDEO_RAM_GIB * 1024, volumes={W: vol}, timeout=VIDEO_TIMEOUT)
def animate_clips(shots: list[dict], width: int, height: int, frames: int):
    import torch
    from diffusers import WanImageToVideoPipeline
    from PIL import Image

    t0 = time.time()
    pipe = WanImageToVideoPipeline.from_pretrained(I2V, torch_dtype=torch.bfloat16)
    lightning(pipe, LORA_I2V)
    print(f"loaded in {time.time() - t0:.0f}s")
    for shot in shots:
        t = time.time()
        img = Image.open(io.BytesIO(shot["png"])).convert("RGB")
        # Centre-crop to the clip's shape, then resize (Qwen's 9:16 is 928x1664, a hair taller than 720x1280).
        scale = max(width / img.width, height / img.height)
        img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
        left, top = (img.width - width) // 2, (img.height - height) // 2
        img = img.crop((left, top, left + width, top + height))
        video = pipe(
            image=img, prompt=shot["motion"], height=height, width=width, num_frames=frames,
            num_inference_steps=4, guidance_scale=1.0, guidance_scale_2=1.0,
            generator=torch.Generator("cpu").manual_seed(shot.get("seed", 0)),
        ).frames[0]
        print(f"{shot['id']}: {time.time() - t:.0f}s")
        yield {"id": shot["id"], "seconds": round(time.time() - t), "mp4": to_mp4(video)}


# ---------- entry points (run on the Mac) ----------

@app.local_entrypoint()
def fetch(what: str = "t2v"):
    if what not in SOURCES:
        raise SystemExit(f"--what must be one of {sorted(SOURCES)}")
    per_s = rate(None, FETCH_CPU, FETCH_RAM_GIB)
    guard(f"fetch {what}", FETCH_TIMEOUT * per_s)
    t = time.time()
    try:
        print(f"{len(download.remote(what))} files for {what}")
    finally:
        log(f"fetch {what}", time.time() - t, per_s)


@app.local_entrypoint()
def main(shots: str, only: str = "", frames: int = 81):
    spec, todo = load_spec(shots, only, ("prompt",))
    per_s = rate(GPU, CPU, VIDEO_RAM_GIB)
    guard(f"render {spec['name']}", VIDEO_TIMEOUT * per_s)
    dest, t, done = out_dir(spec["name"], "clips"), time.time(), 0
    try:
        for clip in render.remote_gen(todo, spec.get("width", 480), spec.get("height", 832), frames):
            p = clip_path(dest, clip["id"])
            p.write_bytes(clip["mp4"])
            done += 1
            print(f"saved {p.name} ({clip['seconds']}s on the GPU) [{done}/{len(todo)}]")
    finally:
        log(f"render {spec['name']} {done}/{len(todo)}", time.time() - t, per_s)


@app.local_entrypoint()
def stills(shots: str, n: int = 2, steps: int = 50, only: str = ""):
    spec, todo = load_spec(shots, only, ("still",))
    dest = out_dir(spec["name"], "stills")
    jobs = []
    for s in todo:
        start = next_candidate(dest, s["id"])  # a re-run numbers on and uses fresh seeds
        jobs += [{"name": f"{s['id']}-{start + k + 1}", "prompt": s["still"], "seed": s.get("seed", 0) * 100 + start + k} for k in range(n)]
    per_s = rate(GPU, CPU, STILL_RAM_GIB)
    guard(f"stills {spec['name']}", STILL_TIMEOUT * per_s)
    t, done = time.time(), 0
    try:
        for still in make_stills.remote_gen(jobs, steps):
            (dest / f"{still['name']}.png").write_bytes(still["png"])
            done += 1
            print(f"saved {still['name']}.png (seed {still['seed']}, {still['seconds']}s) [{done}/{len(jobs)}]")
    finally:
        log(f"stills {spec['name']} {done}/{len(jobs)}", time.time() - t, per_s)


@app.local_entrypoint()
def animate(shots: str, only: str = "", frames: int = 81):
    spec, todo = load_spec(shots, only, ("pick", "motion"))
    src, dest = out_dir(spec["name"], "stills"), out_dir(spec["name"], "clips")
    for s in todo:
        f = src / f"{s['pick']}.png"
        if not f.exists():
            raise SystemExit(f"Shot {s['id']}: picked still {f.name} is not in {src}.")  # before any GPU time
        s["png"] = f.read_bytes()
        # A retake needs a new seed, or Wan makes the identical clip again (caught 15 Nov before the first retake).
        take = len(list(dest.glob(f"{s['id']}.mp4")) + list(dest.glob(f"{s['id']}-v*.mp4")))
        s["seed"] = s.get("seed", 0) + 1000 * take
        if take:
            print(f"{s['id']}: retake {take + 1}, seed {s['seed']}")
    per_s = rate(GPU, CPU, VIDEO_RAM_GIB)
    guard(f"animate {spec['name']}", VIDEO_TIMEOUT * per_s)
    t, done = time.time(), 0
    try:
        for clip in animate_clips.remote_gen(todo, spec.get("width", 480), spec.get("height", 832), frames):
            p = clip_path(dest, clip["id"])
            p.write_bytes(clip["mp4"])
            done += 1
            print(f"saved {p.name} ({clip['seconds']}s on the GPU) [{done}/{len(todo)}]")
    finally:
        log(f"animate {spec['name']} {done}/{len(todo)}", time.time() - t, per_s)
