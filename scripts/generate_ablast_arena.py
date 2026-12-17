"""Generate the low-poly "Neon Orbit" arena for A-Blast (deck, railing, background arches).

Run with image-to-3D's Python environment (has trimesh, numpy):
    D:\\pinokio\\api\\image-to-3d.git\\app\\env\\Scripts\\python.exe scripts/generate_ablast_arena.py

Conventions: Y-up, the player faces -Z, metres. The deck top sits at y = 0 and the player can
move inside radius 3.2 (AblastEngine.arenaRadius), which is marked by a neon ring.
Each model is a multi-material GLB (dark hull metal + emissive neon), no bitmap textures,
and the script raises if any part is empty or a face budget is exceeded.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import trimesh

NEON_CYAN = [0.0, 0.96, 0.83]
HULL = [24, 28, 40, 255]
SEAM = [14, 17, 24, 255]
TRIM = [70, 80, 100, 255]
PLAYER_RADIUS = 3.2


class ArenaError(RuntimeError):
    pass


def mat(name: str, color: list[int], emissive: list[float] | None = None, metal: float = 0.35, rough: float = 0.5,
        alpha: bool = False) -> trimesh.visual.material.PBRMaterial:
    return trimesh.visual.material.PBRMaterial(
        name=name,
        baseColorFactor=color,
        metallicFactor=metal,
        roughnessFactor=rough,
        emissiveFactor=emissive or [0.0, 0.0, 0.0],
        alphaMode="BLEND" if alpha else "OPAQUE",
        doubleSided=alpha,
    )


def annulus(r_in: float, r_out: float, y: float, segments: int = 64, start_deg: float = 0.0,
            span_deg: float = 360.0) -> trimesh.Trimesh:
    """Flat ring (or arc band) in the XZ plane facing +Y."""
    closed = abs(span_deg - 360.0) < 1e-6
    n = segments if closed else segments + 1
    angles = np.radians(start_deg) + np.radians(span_deg) * np.arange(n) / segments
    inner = np.stack([np.cos(angles) * r_in, np.full(n, y), np.sin(angles) * r_in], axis=1)
    outer = np.stack([np.cos(angles) * r_out, np.full(n, y), np.sin(angles) * r_out], axis=1)
    verts = np.vstack([inner, outer])
    faces = []
    for i in range(segments):
        j = (i + 1) % n
        faces.append([i, n + j, n + i])
        faces.append([i, j, n + j])
    return trimesh.Trimesh(vertices=verts, faces=np.array(faces), process=True)


def box_between(p0: np.ndarray, p1: np.ndarray, width: float, height: float) -> trimesh.Trimesh:
    """Box whose long axis runs from p0 to p1 in the XZ plane."""
    d = p1 - p0
    length = float(np.hypot(d[0], d[2]))
    b = trimesh.creation.box(extents=[length, height, width])
    yaw = -math.atan2(d[2], d[0])
    b.apply_transform(trimesh.transformations.rotation_matrix(yaw, [0, 1, 0]))
    b.apply_translation((p0 + p1) / 2)
    return b


def polar(r: float, deg: float, y: float = 0.0) -> np.ndarray:
    a = math.radians(deg)
    return np.array([math.cos(a) * r, y, math.sin(a) * r])


def build_deck() -> dict[str, list[trimesh.Trimesh]]:
    hull = trimesh.creation.cylinder(radius=4.4, height=0.14, sections=32)
    hull.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
    hull.apply_translation([0, -0.07, 0])
    skirt = trimesh.creation.cone(radius=4.4, height=1.4, sections=32)
    skirt.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
    skirt.apply_translation([0, -0.14, 0])

    seams = [box_between(polar(1.25, a, 0.004), polar(4.25, a, 0.004), 0.035, 0.012) for a in range(0, 360, 30)]
    seams.append(annulus(2.24, 2.28, 0.004, 48))

    neon = [
        annulus(1.08, 1.15, 0.008, 48),
        annulus(PLAYER_RADIUS + 0.05, PLAYER_RADIUS + 0.13, 0.008, 64),
        annulus(4.28, 4.36, 0.008, 64),
    ]
    for start in (200.0, 290.0, 20.0, 110.0):
        neon.append(annulus(2.05, 2.11, 0.008, 12, start_deg=start, span_deg=55.0))
    return {"hull": [hull, skirt], "seam": seams, "neon": neon}


def build_rail() -> dict[str, list[trimesh.Trimesh]]:
    r = 4.75
    count = 16
    pillars, rails, neon, glass = [], [], [], []
    for i in range(count):
        deg = i * 360.0 / count
        p = polar(r, deg)
        pillar = trimesh.creation.box(extents=[0.18, 1.15, 0.26])
        pillar.apply_transform(trimesh.transformations.rotation_matrix(-math.radians(deg), [0, 1, 0]))
        pillar.apply_translation([p[0], 0.575, p[2]])
        pillars.append(pillar)
        strip = trimesh.creation.box(extents=[0.03, 0.8, 0.04])
        strip.apply_transform(trimesh.transformations.rotation_matrix(-math.radians(deg), [0, 1, 0]))
        inward = polar(r - 0.14, deg)
        strip.apply_translation([inward[0], 0.55, inward[2]])
        neon.append(strip)

        nxt = (i + 1) * 360.0 / count
        a, b = polar(r, deg + 1.5), polar(r, nxt - 1.5)
        rails.append(box_between(a + [0, 1.08, 0], b + [0, 1.08, 0], 0.14, 0.1))
        rails.append(box_between(a + [0, 0.12, 0], b + [0, 0.12, 0], 0.12, 0.1))
        neon.append(box_between(a + [0, 1.145, 0] - polar(0.05, deg), b + [0, 1.145, 0] - polar(0.05, nxt), 0.035, 0.025))
        glass.append(box_between(a + [0, 0.6, 0], b + [0, 0.6, 0], 0.02, 0.86))
    return {"hull": pillars + rails, "neon": neon, "glass": glass}


def build_arch() -> dict[str, list[trimesh.Trimesh]]:
    """Semicircular arch (radius 9 m) standing in the XY plane, opening downward, front face +Z."""
    radius, segs = 9.0, 28
    hull, neon = [], []
    for i in range(segs):
        a0 = math.pi * i / segs
        a1 = math.pi * (i + 1) / segs
        p0 = np.array([math.cos(a0) * radius, math.sin(a0) * radius, 0.0])
        p1 = np.array([math.cos(a1) * radius, math.sin(a1) * radius, 0.0])
        mid = (p0 + p1) / 2
        length = float(np.linalg.norm(p1 - p0)) + 0.02
        ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        rot = trimesh.transformations.rotation_matrix(ang, [0, 0, 1])
        seg = trimesh.creation.box(extents=[length, 0.55, 0.7])
        seg.apply_transform(rot)
        seg.apply_translation(mid)
        hull.append(seg)
        strip = trimesh.creation.box(extents=[length, 0.12, 0.05])
        strip.apply_transform(rot)
        strip.apply_translation(mid + [0, 0, 0.37])
        neon.append(strip)
        if i % 4 == 0:
            rib = trimesh.creation.box(extents=[0.22, 0.85, 0.95])
            rib.apply_transform(rot)
            rib.apply_translation(p0)
            hull.append(rib)
    return {"hull": hull, "neon": neon}


MATERIALS = {
    "hull": lambda: mat("hull", HULL, metal=0.4, rough=0.45),
    "seam": lambda: mat("seam", SEAM, metal=0.2, rough=0.8),
    "trim": lambda: mat("trim", TRIM),
    "neon": lambda: mat("neon", [0, 245, 212, 255], emissive=NEON_CYAN, metal=0.0, rough=0.3),
    "glass": lambda: mat("glass", [36, 202, 255, 46], emissive=[0.0, 0.12, 0.16], metal=0.0, rough=0.1, alpha=True),
}


def export(groups: dict[str, list[trimesh.Trimesh]], out: Path, max_faces: int) -> dict[str, object]:
    scene = trimesh.Scene()
    total = 0
    for key, parts in groups.items():
        if not parts:
            raise ArenaError(f"{out.name}: material group '{key}' has no parts")
        for p in parts:
            if len(p.faces) == 0:
                raise ArenaError(f"{out.name}: empty part in group '{key}'")
        mesh = trimesh.util.concatenate(parts)
        mesh.visual = trimesh.visual.TextureVisuals(material=MATERIALS[key]())
        scene.add_geometry(mesh, node_name=key, geom_name=key)
        total += len(mesh.faces)
    if total > max_faces:
        raise ArenaError(f"{out.name}: {total} faces exceeds budget {max_faces}")
    out.parent.mkdir(parents=True, exist_ok=True)
    scene.export(str(out))
    check = trimesh.load(str(out), force="scene")
    if set(check.geometry.keys()) != set(groups.keys()):
        raise ArenaError(f"{out.name}: exported geometries {sorted(check.geometry)} != {sorted(groups)}")
    return {"path": out.name, "faces": total, "groups": {k: len(v) for k, v in groups.items()}, "bytes": out.stat().st_size}


def main() -> None:
    out_dir = Path(__file__).resolve().parents[1] / "public/models/ablast"
    report = [
        export(build_deck(), out_dir / "arena-deck.glb", 2400),
        export(build_rail(), out_dir / "arena-rail.glb", 1600),
        export(build_arch(), out_dir / "arena-arch.glb", 1200),
    ]
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
