from __future__ import annotations

import base64
import io
import json
import math
import shutil
from pathlib import Path
from typing import Any

import numpy as np
import trimesh
from PIL import Image


def decode_geometry_v3(data: dict[str, Any]) -> tuple[np.ndarray, np.ndarray, np.ndarray | None]:
    verts = np.asarray(data.get("vertices", []), dtype=np.float64).reshape(-1, 3)
    uv_flat = data.get("uvs", [[]])[0] if data.get("uvs") else []
    uv_arr = np.asarray(uv_flat, dtype=np.float64).reshape(-1, 2) if len(uv_flat) > 0 else None
    
    faces_raw = data.get("faces", [])
    tris: list[list[int]] = []
    tri_uvs: list[list[int]] = []
    i = 0
    n = len(faces_raw)

    while i < n:
        ftype = faces_raw[i]
        i += 1
        is_quad = bool(ftype & 1)
        has_mat = bool(ftype & 2)
        has_uv = bool(ftype & 8)
        has_fn = bool(ftype & 16)
        has_vn = bool(ftype & 32)
        has_fc = bool(ftype & 64)
        has_vc = bool(ftype & 128)

        v_count = 4 if is_quad else 3
        v_idx = faces_raw[i : i + v_count]
        i += v_count

        if has_mat:
            i += 1

        uv_idx: list[int] | None = None
        if has_uv:
            uv_idx = faces_raw[i : i + v_count]
            i += v_count * max(1, len(data.get("uvs", [])))

        if has_fn:
            i += 1
        if has_vn:
            i += v_count
        if has_fc:
            i += 1
        if has_vc:
            i += v_count

        if is_quad:
            tris.append([v_idx[0], v_idx[1], v_idx[2]])
            tris.append([v_idx[0], v_idx[2], v_idx[3]])
            if uv_idx is not None and uv_arr is not None:
                tri_uvs.append([uv_idx[0], uv_idx[1], uv_idx[2]])
                tri_uvs.append([uv_idx[0], uv_idx[2], uv_idx[3]])
        else:
            tris.append([v_idx[0], v_idx[1], v_idx[2]])
            if uv_idx is not None and uv_arr is not None:
                tri_uvs.append([uv_idx[0], uv_idx[1], uv_idx[2]])

    if uv_arr is not None and len(tri_uvs) == len(tris) and len(tris) > 0:
        new_verts = verts[np.asarray(tris, dtype=np.int64).reshape(-1)]
        new_uvs = uv_arr[np.asarray(tri_uvs, dtype=np.int64).reshape(-1)]
        new_tris = np.arange(len(new_verts), dtype=np.int64).reshape(-1, 3)
        return new_verts, new_tris, new_uvs

    return verts, np.asarray(tris, dtype=np.int64), None


def material_color(mat: dict[str, Any] | None) -> list[int]:
    if not mat:
        return [200, 210, 230, 255]
    if isinstance(mat.get("colorDiffuse"), list):
        c = mat["colorDiffuse"]
        return [int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), 255]
    if isinstance(mat.get("color"), int):
        val = mat["color"]
        return [(val >> 16) & 255, (val >> 8) & 255, val & 255, 255]
    return [200, 210, 230, 255]


def load_embedded_image(data: dict[str, Any]) -> Image.Image | None:
    images = data.get("images", [])
    for img in images:
        url = img.get("url", "")
        if url.startswith("data:image/") and "," in url:
            payload = url.split(",", 1)[1]
            try:
                decoded = base64.b64decode(payload)
                return Image.open(io.BytesIO(decoded)).convert("RGBA")
            except Exception:
                pass
    return None


def export_geometry_v3(json_path: Path, out_path: Path, default_rgba: list[int], diff_tex: Path | None = None, emissive_tex: Path | None = None) -> dict[str, Any]:
    data = json.loads(json_path.read_text(encoding="utf-8"))
    verts, tris, uvs = decode_geometry_v3(data)
    
    if len(verts) == 0 or len(tris) == 0:
        return {"name": out_path.name, "faces": 0, "bytes": 0}

    mesh = trimesh.Trimesh(vertices=verts, faces=tris, process=False)
    
    mats = data.get("materials") or []
    rgba = material_color(mats[0] if mats else None) if mats else default_rgba
    
    diff_img = Image.open(diff_tex).convert("RGBA") if diff_tex and diff_tex.exists() else None
    emissive_img = Image.open(emissive_tex).convert("RGBA") if emissive_tex and emissive_tex.exists() else None
    
    if uvs is not None and diff_img is not None:
        mesh.visual = trimesh.visual.TextureVisuals(
            uv=uvs, 
            material=trimesh.visual.material.PBRMaterial(
                baseColorTexture=diff_img, 
                emissiveTexture=emissive_img if emissive_img else None, 
                emissiveFactor=[1.0, 1.0, 1.0] if emissive_img else [0.0, 0.0, 0.0], 
                metallicFactor=0.25, 
                roughnessFactor=0.55
            )
        )
    else:
        mesh.visual = trimesh.visual.TextureVisuals(
            material=trimesh.visual.material.PBRMaterial(
                baseColorFactor=rgba, 
                metallicFactor=0.45, 
                roughnessFactor=0.4
            )
        )
        
    out_path.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(str(out_path))
    return {"name": out_path.name, "faces": len(mesh.faces), "bytes": out_path.stat().st_size}


def export_object_scene(json_path: Path, out_path: Path, default_rgba: list[int], diff_tex: Path | None = None) -> dict[str, Any]:
    data = json.loads(json_path.read_text(encoding="utf-8"))
    geoms_by_uuid = {g["uuid"]: g for g in data.get("geometries", [])}
    mats_by_uuid = {m["uuid"]: m for m in data.get("materials", [])}
    parts: list[trimesh.Trimesh] = []

    def walk(node: dict[str, Any], parent_mat: np.ndarray) -> None:
        local = np.eye(4, dtype=np.float64)
        if isinstance(node.get("matrix"), list) and len(node["matrix"]) == 16:
            local = np.asarray(node["matrix"], dtype=np.float64).reshape(4, 4).T
        world = parent_mat @ local

        lname = str(node.get("name", "")).lower()
        if lname.startswith("fire") or "muzzle" in lname or "flash" in lname:
            return

        guuid = node.get("geometry")
        if guuid and guuid in geoms_by_uuid:
            g = geoms_by_uuid[guuid]
            gdata = g.get("data", {})
            if "vertices" in gdata and "faces" in gdata:
                verts, tris, uvs = decode_geometry_v3(gdata)
                if len(verts) > 0 and len(tris) > 0:
                    m = trimesh.Trimesh(vertices=verts, faces=tris, process=False)
                    m.apply_transform(world)
                    
                    mat_info = mats_by_uuid.get(node.get("material", ""))
                    rgba = material_color(mat_info) if mat_info else default_rgba
                    
                    skip = False
                    name = node.get("name", "")
                    if mat_info and isinstance(mat_info, dict):
                        if "transparent" in mat_info and mat_info["transparent"]:
                            pass  # Do not skip transparent materials anymore
                        elif any(x.lower() in name for x in ["muzzle", "flash"]):
                            skip = True
                    
                    if skip:
                        return

                    diff_img = None
                    if diff_tex is None:
                        diff_img = load_embedded_image(data)
                    else:
                        diff_img = Image.open(diff_tex).convert("RGBA") if diff_tex and diff_tex.exists() else None
                    
                    if uvs is not None and diff_img is not None:
                        m.visual = trimesh.visual.TextureVisuals(
                            uv=uvs, 
                            material=trimesh.visual.material.PBRMaterial(
                                baseColorTexture=diff_img, 
                                emissiveTexture=diff_img if "bullet" in out_path.name else None, 
                                emissiveFactor=[1.0, 1.0, 1.0] if "bullet" in out_path.name else [0.0, 0.0, 0.0], 
                                alphaMode="BLEND" if "bullet" in out_path.name else "OPAQUE", 
                                metallicFactor=0.25, 
                                roughnessFactor=0.45
                            )
                        )
                    else:
                        m.visual = trimesh.visual.ColorVisuals(mesh=m, face_colors=np.tile(rgba, (len(m.faces), 1)))
                    
                    parts.append(m)

        for child in node.get("children", []):
            walk(child, world)

    if "object" in data:
        walk(data["object"], np.eye(4, dtype=np.float64))

    combined = trimesh.util.concatenate(parts) if parts else trimesh.creation.box(extents=[0.2, 0.2, 0.2])
    out_path.parent.mkdir(parents=True, exist_ok=True)
    combined.export(str(out_path))
    return {"name": out_path.name, "faces": len(combined.faces), "bytes": out_path.stat().st_size}


def main() -> None:
    repo = Path(r"C:\Users\vladernn\.gemini\antigravity\brain\31d13d32-86ec-48d9-af89-6a31e86a2235\scratch\a-blast")
    client_root = Path(__file__).resolve().parent.parent
    models_out = client_root / "public" / "models" / "ablast"
    assets_out = client_root / "public" / "ablast"
    (assets_out / "sounds").mkdir(parents=True, exist_ok=True)

    results = [
        export_geometry_v3(repo / "assets/models/enemy0.json", models_out / "enemy0.glb", [255, 185, 17, 255], repo / "assets/images/enemy_diff.jpg", repo / "assets/images/enemy_emissive0.jpg"),
        export_geometry_v3(repo / "assets/models/enemy1.json", models_out / "enemy1.glb", [255, 46, 151, 255], repo / "assets/images/enemy_diff.jpg", repo / "assets/images/enemy_emissive1.jpg"),
        export_geometry_v3(repo / "assets/models/enemy2.json", models_out / "enemy2.glb", [123, 97, 255, 255], repo / "assets/images/enemy_diff.jpg", repo / "assets/images/enemy_emissive2.jpg"),
        export_geometry_v3(repo / "assets/models/enemy3.json", models_out / "enemy3.glb", [255, 84, 0, 255], repo / "assets/images/enemy_diff.jpg", repo / "assets/images/enemy_emissive3.jpg"),
        export_geometry_v3(repo / "assets/models/ring.json", models_out / "ring.glb", [32, 48, 72, 255]),
        export_object_scene(repo / "assets/models/border.json", models_out / "border.glb", [36, 202, 255, 255], repo / "assets/images/set_diff.jpg"),
        export_object_scene(repo / "assets/models/gun.json", models_out / "gun.glb", [36, 202, 255, 255], repo / "assets/images/gun_diff.jpg"),
        export_object_scene(repo / "assets/models/player-bullet.json", models_out / "player-bullet.glb", [36, 202, 255, 255]),
        export_object_scene(repo / "assets/models/enemy-bullet.json", models_out / "enemy-bullet.glb", [255, 77, 109, 255]),
    ]

    shutil.copy2(repo / "assets/images/sky.jpg", assets_out / "sky.jpg")
    for ogg in (repo / "assets/sounds").glob("*.ogg"):
        shutil.copy2(ogg, assets_out / "sounds" / ogg.name)

    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
