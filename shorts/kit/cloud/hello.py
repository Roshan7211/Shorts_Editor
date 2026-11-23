"""Smoke test: proves this Mac can start a GPU job on Modal and get an answer back.
Run: vendor/modal-venv/bin/modal run shorts/kit/cloud/hello.py"""
import modal

app = modal.App("shorts-hello")


@app.function(gpu="T4", timeout=120)
def gpu_check() -> str:
    import subprocess
    return subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
                          capture_output=True, text=True).stdout.strip()


@app.local_entrypoint()
def main():
    print("GPU on Modal:", gpu_check.remote())
