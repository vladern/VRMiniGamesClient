"""Render one image with a running ComfyUI (Flux schnell checkpoint) through its HTTP API.

Usage:
    python scripts/comfy_txt2img.py --url http://127.0.0.1:8188 --prompt "..." --out out.png \
        --width 2048 --height 1024 --seed 7
    Add --init layout.png --denoise 0.7 to keep the composition of an existing image (img2img).
Fails loudly (non-zero exit) on any API error, timeout, or missing output image.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path


def call(url: str, path: str, payload: dict | None = None) -> dict | bytes:
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url + path, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        body = resp.read()
    try:
        return json.loads(body)
    except ValueError:
        return body


def upload(url: str, path: Path) -> str:
    """Send an image to ComfyUI's input folder and return the name it was stored under."""
    sep = "----vrmg"
    body = (f'--{sep}\r\nContent-Disposition: form-data; name="image"; filename="vrmg_{path.name}"\r\n'
            "Content-Type: image/png\r\n\r\n").encode() + path.read_bytes()
    body += f'\r\n--{sep}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n--{sep}--\r\n'.encode()
    req = urllib.request.Request(url + "/upload/image", data=body,
                                 headers={"Content-Type": f"multipart/form-data; boundary={sep}"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read())["name"]


def build_workflow(prompt: str, width: int, height: int, seed: int, steps: int, ckpt: str,
                   init: str | None = None, denoise: float = 1.0) -> dict:
    wf = {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": ckpt}},
        "2": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["1", 1]}},
        "3": {"class_type": "CLIPTextEncode", "inputs": {"text": "", "clip": ["1", 1]}},
        "4": {"class_type": "EmptySD3LatentImage", "inputs": {"width": width, "height": height, "batch_size": 1}},
        "5": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0], "positive": ["2", 0], "negative": ["3", 0], "latent_image": ["4", 0],
                "seed": seed, "steps": steps, "cfg": 1.0, "sampler_name": "euler",
                "scheduler": "simple", "denoise": denoise,
            },
        },
        "6": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
        "7": {"class_type": "SaveImage", "inputs": {"images": ["6", 0], "filename_prefix": "vrmg"}},
    }
    if init:
        wf["8"] = {"class_type": "LoadImage", "inputs": {"image": init}}
        wf["4"] = {"class_type": "VAEEncode", "inputs": {"pixels": ["8", 0], "vae": ["1", 2]}}
    return wf


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--prompt", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--width", type=int, default=1024)
    ap.add_argument("--height", type=int, default=1024)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--steps", type=int, default=4)
    ap.add_argument("--ckpt", default="flux1-schnell-fp8.safetensors")
    ap.add_argument("--init", type=Path, help="start from this PNG instead of noise (its size wins)")
    ap.add_argument("--denoise", type=float, default=1.0, help="how much of --init to repaint, 0..1")
    ap.add_argument("--timeout", type=int, default=600)
    args = ap.parse_args()

    url = args.url.rstrip("/")
    wf = build_workflow(args.prompt, args.width, args.height, args.seed, args.steps, args.ckpt,
                        upload(url, args.init) if args.init else None, args.denoise)
    res = call(url, "/prompt", {"prompt": wf})
    if not isinstance(res, dict) or "prompt_id" not in res:
        raise SystemExit(f"ComfyUI rejected workflow: {res!r}")
    pid = res["prompt_id"]
    t0 = time.time()
    while True:
        hist = call(url, f"/history/{pid}")
        if isinstance(hist, dict) and pid in hist:
            entry = hist[pid]
            status = entry.get("status", {})
            if status.get("status_str") == "error":
                raise SystemExit(f"ComfyUI execution error: {json.dumps(status)[:2000]}")
            images = [img for node in entry.get("outputs", {}).values() for img in node.get("images", [])]
            if not images:
                raise SystemExit("ComfyUI finished without output images")
            img = images[0]
            q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img.get("subfolder", ""), "type": img.get("type", "output")})
            data = call(url, f"/view?{q}")
            if not isinstance(data, bytes) or len(data) < 1000:
                raise SystemExit("Downloaded image is empty")
            Path(args.out).parent.mkdir(parents=True, exist_ok=True)
            Path(args.out).write_bytes(data)
            print(json.dumps({"out": args.out, "seconds": round(time.time() - t0, 2), "bytes": len(data)}))
            return 0
        if time.time() - t0 > args.timeout:
            raise SystemExit(f"Timed out after {args.timeout}s waiting for prompt {pid}")
        time.sleep(2)


if __name__ == "__main__":
    sys.exit(main())
