"""Derive the "Neon Orbit" A-Blast assets from the converted originals + a ComfyUI sky render.

Run with image-to-3D's Python environment (has numpy + Pillow):
    D:\\pinokio\\api\\image-to-3d.git\\app\\env\\Scripts\\python.exe scripts/build_ablast_neon_assets.py \
        --sky-src path/to/comfy_sky.png --drone drone_r.glb drone.glb --drone brute_r.glb brute.glb

What it does (and fails loudly if any step looks wrong):
  1. Sky: makes a 2:1 ComfyUI space render wrap horizontally (mirror cross-fade at the u=0/1 seam),
     writes public/ablast/sky-orbit.jpg.
  2. Drones: finishes image-to-3D drones (rendered from ComfyUI concepts, then welded/simplified/resized
     with `npx @gltf-transform/cli` weld -> simplify --ratio 0.15 --error 0.01 -> resize 1024) into
     public/models/ablast/<name>.glb: JPEG base color plus an emissive map built from the saturated
     bright pixels (eyes, horns, accent rings, thruster flames). Geometry buffers are copied as-is.
"""
from __future__ import annotations

import argparse
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

GLB_MAGIC = 0x46546C67
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942


class AssetError(RuntimeError):
    pass


def read_glb(path: Path) -> tuple[dict, bytes]:
    data = path.read_bytes()
    magic, version, _length = struct.unpack_from("<III", data, 0)
    if magic != GLB_MAGIC or version != 2:
        raise AssetError(f"{path}: not a glTF 2.0 binary")
    json_len, json_type = struct.unpack_from("<II", data, 12)
    if json_type != CHUNK_JSON:
        raise AssetError(f"{path}: first chunk is not JSON")
    gltf = json.loads(data[20 : 20 + json_len])
    off = 20 + json_len
    bin_len, bin_type = struct.unpack_from("<II", data, off)
    if bin_type != CHUNK_BIN:
        raise AssetError(f"{path}: second chunk is not BIN")
    return gltf, data[off + 8 : off + 8 + bin_len]


def write_glb(path: Path, gltf: dict, views: list[bytes]) -> None:
    """Rebuild the single BIN buffer from per-bufferView payloads (4-byte aligned)."""
    blob = bytearray()
    for i, payload in enumerate(views):
        while len(blob) % 4:
            blob.append(0)
        gltf["bufferViews"][i]["byteOffset"] = len(blob)
        gltf["bufferViews"][i]["byteLength"] = len(payload)
        blob.extend(payload)
    while len(blob) % 4:
        blob.append(0)
    gltf["buffers"] = [{"byteLength": len(blob)}]
    js = json.dumps(gltf, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(blob)
    out = struct.pack("<III", GLB_MAGIC, 2, total)
    out += struct.pack("<II", len(js), CHUNK_JSON) + js
    out += struct.pack("<II", len(blob), CHUNK_BIN) + bytes(blob)
    path.write_bytes(out)


def split_views(gltf: dict, binc: bytes) -> list[bytes]:
    views = []
    for bv in gltf["bufferViews"]:
        start = bv.get("byteOffset", 0)
        views.append(binc[start : start + bv["byteLength"]])
    return views


def saturation(rgb: np.ndarray) -> np.ndarray:
    mx = rgb.max(axis=-1)
    mn = rgb.min(axis=-1)
    return np.where(mx > 1e-3, (mx - mn) / np.maximum(mx, 1e-3), 0.0)


def png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def jpeg_bytes(img: Image.Image, quality: int = 85) -> bytes:
    buf = io.BytesIO()
    img.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True)
    return buf.getvalue()


def finish_drone(src: Path, dst: Path, max_faces: int = 8000) -> dict:
    """Finish a image-to-3D drone (already welded/simplified/resized with gltf-transform):
    JPEG base color + a new emissive map from its saturated bright pixels (eyes, horns, rings, flames)."""
    gltf, binc = read_glb(src)
    views = split_views(gltf, binc)
    faces = 0
    for mesh in gltf["meshes"]:
        for prim in mesh["primitives"]:
            if "indices" not in prim or "TEXCOORD_0" not in prim["attributes"]:
                raise AssetError(f"{src}: primitive without indices or UVs")
            faces += gltf["accessors"][prim["indices"]]["count"] // 3
    if faces == 0 or faces > max_faces:
        raise AssetError(f"{src}: {faces} faces outside 1..{max_faces}")
    if len(gltf.get("materials", [])) != 1:
        raise AssetError(f"{src}: expected exactly 1 material")
    mat = gltf["materials"][0]
    pbr = mat.setdefault("pbrMetallicRoughness", {})
    if "baseColorTexture" not in pbr:
        raise AssetError(f"{src}: drone has no base color texture")
    img_idx = gltf["textures"][pbr["baseColorTexture"]["index"]]["source"]
    view_idx = gltf["images"][img_idx]["bufferView"]
    base = Image.open(io.BytesIO(views[view_idx])).convert("RGB")

    rgb = np.asarray(base, dtype=np.float32) / 255.0
    mask = (saturation(rgb) > 0.55) & (rgb.max(axis=-1) > 0.5)
    lit = int(mask.sum())
    total = mask.size
    if lit < total * 0.003 or lit > total * 0.25:
        raise AssetError(f"{src}: emissive mask covers {lit}/{total} px, outside the 0.3%-25% sanity band")
    emis = Image.fromarray((np.where(mask[..., None], np.clip(rgb * 1.2, 0, 1), 0) * 255).astype(np.uint8), "RGB")

    views[view_idx] = jpeg_bytes(base)
    gltf["images"][img_idx]["mimeType"] = "image/jpeg"
    gltf["bufferViews"].append({"buffer": 0, "byteLength": 0})
    views.append(jpeg_bytes(emis, 80))
    gltf["images"].append({"bufferView": len(gltf["bufferViews"]) - 1, "mimeType": "image/jpeg"})
    tex = dict(gltf["textures"][pbr["baseColorTexture"]["index"]])
    tex["source"] = len(gltf["images"]) - 1
    gltf["textures"].append(tex)
    mat["emissiveTexture"] = {"index": len(gltf["textures"]) - 1}
    mat["emissiveFactor"] = [1.0, 1.0, 1.0]
    pbr["metallicFactor"] = 0.5
    pbr["roughnessFactor"] = 0.42
    pbr.pop("metallicRoughnessTexture", None)
    write_glb(dst, gltf, views)

    g2, b2 = read_glb(dst)
    v2 = split_views(g2, b2)
    for im in g2["images"]:
        Image.open(io.BytesIO(v2[im["bufferView"]])).verify()
    return {"out": str(dst), "faces": faces, "emissive_px": lit, "bytes": dst.stat().st_size}


def build_sky(src: Path, dst: Path, blend_px: int, target_w: int = 4096) -> dict:
    img = Image.open(src).convert("RGB")
    w, h = img.size
    if w != 2 * h:
        # Image models only offer fixed ratios (e.g. 21:9); squeeze mild mismatches to 2:1 equirect.
        if not 1.8 <= w / h <= 2.6:
            raise AssetError(f"{src}: sky must be ~2:1 equirect, got {w}x{h}")
        img = img.resize((target_w, target_w // 2), Image.LANCZOS)
        w, h = img.size
    elif w > target_w:
        img = img.resize((target_w, target_w // 2), Image.LANCZOS)
        w, h = img.size
    arr = np.asarray(img, dtype=np.float32)
    out = arr.copy()
    for k in range(blend_px):
        x = w - blend_px + k
        t = (k + 1) / blend_px
        t = t * t * (3 - 2 * t)
        out[:, x] = (1 - t) * arr[:, x] + t * arr[:, w - 1 - x]
    seam_err = float(np.abs(out[:, -1] - out[:, 0]).mean())
    if seam_err > 6.0:
        raise AssetError(f"sky seam still visible (mean abs diff {seam_err:.2f})")
    dst.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(dst, quality=88, optimize=True, progressive=True)
    return {"out": str(dst), "size": [w, h], "seam_err": round(seam_err, 3), "bytes": dst.stat().st_size}


def main() -> int:
    repo = Path(__file__).resolve().parents[1]
    ap = argparse.ArgumentParser()
    ap.add_argument("--sky-src", type=Path, help="2:1 ComfyUI render to turn into public/ablast/sky-orbit.jpg")
    ap.add_argument("--blend-px", type=int, default=220)
    ap.add_argument("--drone", type=Path, nargs=2, action="append", metavar=("SRC_GLB", "OUT_NAME"),
                    help="Finish a simplified image-to-3D drone into public/models/ablast/OUT_NAME (repeatable)")
    args = ap.parse_args()

    report: dict[str, object] = {}
    if args.sky_src:
        report["sky"] = build_sky(args.sky_src, repo / "public/ablast/sky-orbit.jpg", args.blend_px)
    models = repo / "public/models/ablast"
    if args.drone:
        report["drones"] = [finish_drone(src, models / name.name) for src, name in args.drone]
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except AssetError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
