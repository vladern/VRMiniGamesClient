"""Generate performance-budgeted low-poly sci-fi GLB models for VR MiniGames.

Run with image-to-3D's Python environment (has trimesh, numpy):
    D:\pinokio\api\image-to-3d.git\app\env\Scripts\python.exe scripts/generate_arcade_models.py
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np
import trimesh


def rot_x(deg: float) -> np.ndarray:
    return trimesh.transformations.rotation_matrix(math.radians(deg), [1, 0, 0])


def rot_y(deg: float) -> np.ndarray:
    return trimesh.transformations.rotation_matrix(math.radians(deg), [0, 1, 0])


def rot_z(deg: float) -> np.ndarray:
    return trimesh.transformations.rotation_matrix(math.radians(deg), [0, 0, 1])


def translate(mesh: trimesh.Trimesh, x: float = 0.0, y: float = 0.0, z: float = 0.0) -> trimesh.Trimesh:
    mesh.apply_translation([x, y, z])
    return mesh


def y_cylinder(radius: float, height: float, sections: int = 12) -> trimesh.Trimesh:
    """Create a cylinder aligned along the Y axis (trimesh defaults to Z)."""
    cyl = trimesh.creation.cylinder(radius=radius, height=height, sections=sections)
    cyl.apply_transform(rot_x(90.0))
    return cyl


def build_torus(
    major_radius: float,
    minor_radius: float,
    major_sections: int = 20,
    minor_sections: int = 8,
) -> trimesh.Trimesh:
    """Build a closed low-poly torus lying in the XZ horizontal plane (Y-up)."""
    theta = np.linspace(0.0, 2.0 * np.pi, major_sections, endpoint=False)
    phi = np.linspace(0.0, 2.0 * np.pi, minor_sections, endpoint=False)
    tg, pg = np.meshgrid(theta, phi, indexing="ij")

    x = (major_radius + minor_radius * np.cos(pg)) * np.cos(tg)
    z = (major_radius + minor_radius * np.cos(pg)) * np.sin(tg)
    y = minor_radius * np.sin(pg)
    verts = np.stack([x, y, z], axis=-1).reshape(-1, 3)

    faces = []
    for i in range(major_sections):
        ni = (i + 1) % major_sections
        for j in range(minor_sections):
            nj = (j + 1) % minor_sections
            v0 = i * minor_sections + j
            v1 = ni * minor_sections + j
            v2 = ni * minor_sections + nj
            v3 = i * minor_sections + nj
            faces.append([v0, v1, v2])
            faces.append([v0, v2, v3])

    return trimesh.Trimesh(vertices=verts, faces=np.array(faces, dtype=np.int64), process=True)


def apply_pbr_and_export(parts: list[trimesh.Trimesh], out_path: Path, base_dir: Path) -> dict[str, object]:
    combined = trimesh.util.concatenate(parts)
    combined.fix_normals()
    material = trimesh.visual.material.PBRMaterial(
        baseColorFactor=[222, 230, 244, 255],
        metallicFactor=0.55,
        roughnessFactor=0.32,
    )
    combined.visual = trimesh.visual.TextureVisuals(material=material)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    combined.export(str(out_path))
    return {
        "path": str(out_path.relative_to(base_dir)),
        "faces": int(len(combined.faces)),
        "vertices": int(len(combined.vertices)),
        "size_bytes": int(out_path.stat().st_size),
    }


def build_cyber_avatar() -> list[trimesh.Trimesh]:
    parts: list[trimesh.Trimesh] = []

    # Faceted VR helmet head
    head = trimesh.creation.icosphere(subdivisions=1, radius=0.22)
    head.apply_scale([0.92, 1.08, 0.98])
    parts.append(translate(head, 0.0, 0.28, 0.0))

    # Front VR visor (+Z)
    visor = trimesh.creation.box(extents=[0.34, 0.10, 0.16])
    parts.append(translate(visor, 0.0, 0.30, 0.16))

    # Headset ear cups (-X / +X)
    for sign in (-1.0, 1.0):
        cup = trimesh.creation.cylinder(radius=0.075, height=0.08, sections=10)
        cup.apply_transform(rot_y(90.0))
        parts.append(translate(cup, sign * 0.22, 0.29, 0.0))

    # Helmet crown crest fin
    crest = trimesh.creation.box(extents=[0.06, 0.10, 0.26])
    parts.append(translate(crest, 0.0, 0.50, -0.02))

    # Floating horizontal halo ring above helmet
    halo = build_torus(major_radius=0.24, minor_radius=0.024, major_sections=20, minor_sections=6)
    parts.append(translate(halo, 0.0, 0.62, 0.0))

    # Neck column + cyber collar
    parts.append(translate(y_cylinder(radius=0.08, height=0.18, sections=10), 0.0, 0.04, 0.0))
    parts.append(translate(trimesh.creation.box(extents=[0.34, 0.09, 0.24]), 0.0, -0.05, 0.0))

    # Chest core + angled armored shoulder pauldrons
    parts.append(translate(trimesh.creation.box(extents=[0.46, 0.22, 0.26]), 0.0, -0.18, 0.0))
    for sign in (-1.0, 1.0):
        pauldron = trimesh.creation.box(extents=[0.24, 0.14, 0.28])
        pauldron.apply_transform(rot_z(-sign * 16.0))
        parts.append(translate(pauldron, sign * 0.28, -0.12, 0.0))

    return parts


def build_cyber_racket() -> list[trimesh.Trimesh]:
    parts: list[trimesh.Trimesh] = []
    w, h = 1.06, 0.72
    rail = 0.075
    depth = 0.14

    # Hollow outer frame rails (open center for clear first-person visibility)
    parts.append(translate(trimesh.creation.box(extents=[w, rail, depth]), 0.0, h / 2 - rail / 2, 0.0))
    parts.append(translate(trimesh.creation.box(extents=[w, rail, depth]), 0.0, -h / 2 + rail / 2, 0.0))
    parts.append(translate(trimesh.creation.box(extents=[rail, h - rail * 2, depth]), -w / 2 + rail / 2, 0.0, 0.0))
    parts.append(translate(trimesh.creation.box(extents=[rail, h - rail * 2, depth]), w / 2 - rail / 2, 0.0, 0.0))

    # 4 corner stabilizer bumpers
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            cap = trimesh.creation.box(extents=[0.13, 0.13, 0.18])
            parts.append(translate(cap, sx * (w / 2 - 0.03), sy * (h / 2 - 0.03), 0.0))

    # 2 side energy emitter pods
    for sx in (-1.0, 1.0):
        pod = y_cylinder(radius=0.055, height=0.22, sections=8)
        parts.append(translate(pod, sx * (w / 2 + 0.03), 0.0, 0.0))

    return parts


def build_plasma_ball() -> list[trimesh.Trimesh]:
    parts: list[trimesh.Trimesh] = []

    # Faceted energy core
    parts.append(trimesh.creation.icosphere(subdivisions=1, radius=0.145))

    # Dual interlocking tilted gyro rings
    ring1 = build_torus(major_radius=0.21, minor_radius=0.022, major_sections=20, minor_sections=6)
    ring1.apply_transform(rot_x(35.0))
    parts.append(ring1)

    ring2 = build_torus(major_radius=0.21, minor_radius=0.022, major_sections=20, minor_sections=6)
    ring2.apply_transform(rot_x(-35.0))
    ring2.apply_transform(rot_z(90.0))
    parts.append(ring2)

    # 4 cardinal emitter nodes on outer radius
    for deg in (0.0, 90.0, 180.0, 270.0):
        rad = math.radians(deg)
        node = trimesh.creation.box(extents=[0.045, 0.045, 0.045])
        parts.append(translate(node, math.cos(rad) * 0.21, 0.0, math.sin(rad) * 0.21))

    return parts


def build_court_pylon() -> list[trimesh.Trimesh]:
    parts: list[trimesh.Trimesh] = []

    # Hexagonal base pedestal
    parts.append(translate(y_cylinder(radius=0.25, height=0.24, sections=6), 0.0, -1.13, 0.0))
    # Core shaft
    parts.append(translate(y_cylinder(radius=0.125, height=2.06, sections=6), 0.0, 0.0, 0.0))
    # 3 emitter collar bands
    for y in (-0.65, 0.0, 0.65):
        parts.append(translate(y_cylinder(radius=0.19, height=0.09, sections=6), 0.0, y, 0.0))
    # Top emitter cap + spire tip
    parts.append(translate(y_cylinder(radius=0.22, height=0.20, sections=6), 0.0, 1.12, 0.0))
    parts.append(translate(y_cylinder(radius=0.09, height=0.16, sections=6), 0.0, 1.28, 0.0))

    return parts


def build_telemetry_monolith() -> list[trimesh.Trimesh]:
    parts: list[trimesh.Trimesh] = []
    w, h = 1.54, 1.74
    rail = 0.075
    depth = 0.14

    # Open rectangular display frame
    parts.append(translate(trimesh.creation.box(extents=[w, rail, depth]), 0.0, h / 2 - rail / 2, 0.0))
    parts.append(translate(trimesh.creation.box(extents=[w, rail, depth]), 0.0, -h / 2 + rail / 2, 0.0))
    parts.append(translate(trimesh.creation.box(extents=[rail, h - rail * 2, depth]), -w / 2 + rail / 2, 0.0, 0.0))
    parts.append(translate(trimesh.creation.box(extents=[rail, h - rail * 2, depth]), w / 2 - rail / 2, 0.0, 0.0))

    # Heavy chamfered base emitter pedestal
    parts.append(translate(trimesh.creation.box(extents=[w + 0.08, 0.15, 0.26]), 0.0, -h / 2 - 0.06, 0.0))

    # Two top cyber antenna fins
    for sx in (-1.0, 1.0):
        fin = trimesh.creation.box(extents=[0.06, 0.24, 0.12])
        parts.append(translate(fin, sx * (w / 2 - 0.10), h / 2 + 0.11, -0.02))

    # Rear structural spine cross-brace (behind Z = -0.08)
    parts.append(translate(trimesh.creation.box(extents=[0.16, h - 0.16, 0.08]), 0.0, 0.0, -0.09))
    parts.append(translate(trimesh.creation.box(extents=[w - 0.16, 0.14, 0.08]), 0.0, 0.0, -0.09))

    return parts


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate low-poly sci-fi GLB assets for VR MiniGames.")
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "public" / "models",
    )
    args = parser.parse_args()
    out_dir: Path = args.out_dir

    builders = [
        (out_dir / "shared" / "cyber-avatar.glb", build_cyber_avatar),
        (out_dir / "pong" / "cyber-racket.glb", build_cyber_racket),
        (out_dir / "pong" / "plasma-ball.glb", build_plasma_ball),
        (out_dir / "pong" / "court-pylon.glb", build_court_pylon),
        (out_dir / "tetris" / "telemetry-monolith.glb", build_telemetry_monolith),
    ]

    results = [apply_pbr_and_export(fn(), path, out_dir) for path, fn in builders]
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
