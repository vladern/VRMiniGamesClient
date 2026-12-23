"""The place of Volt Bow: a balcony on a tower, the torii that holds the barrier, and the shopping street the raiders come along.

    python scripts/blender/build_bow_street.py [OUT.glb]

The player stands at the origin, 3.2 m over the street, and looks to +Y (-Z in the game). The barrier is drawn by the game
between the pillars at y = 6. The numbers here must match the ones in volt-bow.constants.ts.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import box, curve, cyl, lathe, part, prism, ring, tube  # noqa: E402
import roof_parts as roof  # noqa: E402

STREET = -3.2
GATE_Y = 6.0
PORTAL_Y = 28.5
HALF = 3.0


def slab(x0, x1, y0, y1, top, step=0.5) -> None:
    """Flat ground cut in small pieces, so it can keep the shade of what stands on it."""
    import bmesh
    bm = bmesh.new()
    nx, ny = max(1, round((x1 - x0) / step)), max(1, round((y1 - y0) / step))
    v = [[bm.verts.new((x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, top)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]))
    k._add(bm, "rock")


def balcony() -> None:
    box((3.6, 2.7, 0.16), (0, -0.35, -0.08), mat="hull", bevel=0.02)
    roof.grating(0, -0.35, 3.1, 2.2)
    box((3.0, 2.2, 7), (0, -0.55, -3.66), mat="hull", bevel=0.04)
    for z in (-0.9, -2.0):
        box((3.1, 2.3, 0.10), (0, -0.55, z), mat="plate", bevel=0.02)
    box((2.6, 0.03, 0.05), (0, 0.57, -1.2), mat="glow-cyan")
    # Parapet: low, so the ones at the barrier can still be shot
    box((3.6, 0.12, 0.52), (0, 0.94, 0.26), mat="hull", bevel=0.02)
    box((3.7, 0.20, 0.06), (0, 0.94, 0.74), mat="steel", bevel=0.015)
    box((3.4, 0.02, 0.02), (0, 0.835, 0.72), mat="glow-cyan")
    for i in range(9):
        box((0.05, 0.05, 0.24), (-1.6 + i * 0.4, 0.94, 0.62), mat="plate", bevel=0.008)
    for s in (-1, 1):
        for y in (0.94, 0.05, -0.85, -1.62):
            box((0.07, 0.07, 1.0), (s * 1.74, y, 0.5), mat="plate", bevel=0.012)
        box((0.10, 2.6, 0.06), (s * 1.74, -0.36, 1.02), mat="steel", bevel=0.015)
        for z in (0.35, 0.66):
            box((0.03, 2.5, 0.03), (s * 1.74, -0.36, z), mat="plate")
        box((0.02, 2.4, 0.018), (s * 1.69, -0.36, 0.98), mat="glow-magenta")
    # Bowl of plasma where the arrows are charged
    cyl(0.035, 0.12, (0.62, 0.86, 0.80), mat="steel", seg=12)
    lathe([(0, 0.0), (0.06, 0.0), (0.105, 0.05), (0.115, 0.10), (0.10, 0.10), (0.085, 0.055), (0, 0.04)], (0.62, 0.86, 0.85), mat="steel", seg=20)
    ring(0.108, 0.006, (0.62, 0.86, 0.945), mat="glow-orange", seg=24)


def torii() -> None:
    for s in (-1, 1):
        x = s * (HALF + 0.35)
        cyl(0.34, 0.5, (x, GATE_Y, STREET + 0.25), mat="hull", seg=18, chamfer=0.05)
        cyl(0.225, 7.0, (x, GATE_Y, STREET + 3.5), mat="plate", seg=18, r2=0.19)
        for z in (-2.3, -1.2, 0.2, 1.6):
            cyl(0.245, 0.10, (x, GATE_Y, z), mat="steel", seg=18, chamfer=0.02)
            ring(0.235, 0.016, (x, GATE_Y, z + 0.09), mat="glow-orange", seg=22)
        # Emitters of the barrier, on the inner side
        for i in range(5):
            box((0.12, 0.16, 0.30), (x - s * 0.24, GATE_Y, STREET + 0.45 + i * 0.52), mat="hull", bevel=0.02)
            box((0.03, 0.08, 0.20), (x - s * 0.31, GATE_Y, STREET + 0.45 + i * 0.52), mat="glow-cyan")
    box((7.9, 0.26, 0.24), (0, GATE_Y, 3.02), mat="plate", bevel=0.03)
    for s in (-1, 1):  # roof beam, with its tips up
        pts = curve((0, GATE_Y, 4.02), (s * 3.0, GATE_Y, 4.02), (s * 4.75, GATE_Y, 4.42), 8)
        for a, b in zip(pts, pts[1:]):
            tube([a, b], [0.22, 0.22], "hull", 4)
        tube([(p[0], GATE_Y, p[2] + 0.23) for p in pts], 0.09, "steel", 6)
        tube([(p[0], GATE_Y - 0.21, p[2] - 0.06) for p in pts], 0.022, "glow-orange", 6)
        tube([(p[0], GATE_Y + 0.21, p[2] - 0.06) for p in pts], 0.022, "glow-orange", 6)
        box((0.16, 0.14, 0.80), (s * 1.78, GATE_Y, 3.5), mat="steel", bevel=0.02)
    box((3.44, 0.10, 0.70), (0, GATE_Y, 3.5), mat="dark", bevel=0.02)
    for z in (3.17, 3.83):
        box((3.44, 0.14, 0.04), (0, GATE_Y, z), mat="steel", bevel=0.008)


def street() -> None:
    slab(-HALF, HALF, 0.7, PORTAL_Y + 4, STREET)
    box((2 * HALF + 0.8, PORTAL_Y + 2, 1.2), (0, PORTAL_Y / 2 + 1.5, STREET - 0.62), mat="dark", bevel=0.05)
    for s in (-1, 1):
        box((0.36, PORTAL_Y - 0.4, 0.16), (s * (HALF + 0.17), PORTAL_Y / 2 + 0.4, STREET + 0.06), mat="hull", bevel=0.03)
        for a, b in ((0.8, 5.4), (6.6, 12.0), (12.3, 17.6), (17.9, 23.1), (23.4, 28.2)):
            box((0.05, b - a, 0.04), (s * (HALF - 0.03), (a + b) / 2, STREET + 0.12), mat="glow-cyan" if s < 0 else "glow-magenta")
    # Painted arrows and lines, worn by the steps: plates sunk in the ground
    for y in (9.2, 15.2, 21.2):
        for i in range(6):
            box((0.52, 1.5, 0.012), (-2.25 + i * 0.9, y, STREET + 0.004), mat="steel")
    for y in (4.3, 12.2, 18.2, 24.4):
        cyl(0.42, 0.02, (0.9, y, STREET + 0.008), mat="plate", seg=22)
        ring(0.33, 0.012, (0.9, y, STREET + 0.02), mat="steel", seg=22)


def shop(s: int, y: float, wide: float, high: float, color: str, sign: str, rng) -> None:
    """Closed stall beside the street: `s` is its side, and its front looks to the street."""
    x0 = HALF + 0.42
    deep = 2.6
    x = s * (x0 + deep / 2)
    mid = STREET + high / 2
    face = s * x0
    box((deep, wide, high + 4.4), (x, y, mid - 2.2), mat="hull", bevel=0.04)
    box((deep + 0.16, wide + 0.12, 0.12), (x, y, STREET + high), mat="plate", bevel=0.025)
    for i in range(8):  # roller shutter
        box((0.05, wide * 0.66, 0.17), (face - s * 0.02, y, STREET + 0.22 + i * 0.2), mat="steel" if i % 2 else "plate", bevel=0.012)
    box((0.10, wide * 0.74, 0.09), (face - s * 0.04, y, STREET + 1.84), mat="hull", bevel=0.015)
    prism([(-wide * 0.42, 0), (wide * 0.42, 0), (wide * 0.42, 0.05), (-wide * 0.42, 0.05)], 0.62, (face - s * 0.28, y, STREET + 1.98), (0, s * 16, 90), "plate", 0.01)
    box((0.03, wide * 0.84, 0.035), (face - s * 0.58, y, STREET + 1.90), mat=f"glow-{color}")
    if high > 2.9:  # sign over the awning
        z = STREET + 2.0 + (high - 2.0) / 2 + 0.08
        h = min(0.8, high - 2.35)
        box((0.10, wide * 0.72, h), (face - s * 0.05, y, z), mat="dark", bevel=0.015)
        for dz in (-h / 2, h / 2):
            box((0.05, wide * 0.72, 0.035), (face - s * 0.10, y, z + dz), mat=f"glow-{sign}")
        n = 4
        for i in range(n):  # made-up glyphs: bars that look like writing from afar
            cy = y + (i - (n - 1) / 2) * wide * 0.16
            for _ in range(3):
                if rng.random() < 0.5:
                    box((0.03, wide * 0.10, 0.045), (face - s * 0.11, cy, z + rng.uniform(-0.32, 0.32) * h), mat=f"glow-{sign}")
                else:
                    box((0.03, 0.045, h * 0.62), (face - s * 0.11, cy + rng.uniform(-0.04, 0.04) * wide, z), mat=f"glow-{sign}")
    # What is on the roof
    if rng.random() < 0.6:
        box((1.1, 0.9, 0.7), (x + s * 0.4, y + rng.uniform(-0.3, 0.3), STREET + high + 0.4), mat="plate", bevel=0.03)
        cyl(0.32, 0.06, (x + s * 0.4, y, STREET + high + 0.78), mat="dark", seg=16)
    # Sign that sticks out, high enough to leave the street in sight
    at = y - wide / 2 + 0.2
    tall = rng.uniform(1.1, 1.6)
    box((0.62, 0.14, tall), (face - s * 0.12, at, STREET + high + tall / 2 + 0.05), mat="dark", bevel=0.02)
    for i in range(3):
        box((0.36, 0.03, tall / 3 * 0.62), (face - s * 0.12, at - 0.08, STREET + high + 0.08 + tall * (i + 0.5) / 3), mat=f"glow-{color if i % 2 else sign}")


def portal() -> None:
    y = PORTAL_Y
    for s in (-1, 1):
        box((2.6, 3.6, 9.4), (s * 3.75, y + 1.8, STREET + 0.2), mat="hull", bevel=0.06)
        box((0.24, 0.24, 3.5), (s * 2.42, y - 0.05, STREET + 1.75), mat="plate", bevel=0.03)
        box((0.07, 0.05, 3.3), (s * 2.28, y - 0.17, STREET + 1.66), mat="glow-red")
        for i in range(3):
            box((1.3, 0.05, 0.10), (s * 3.75, y - 0.02, STREET + 1.0 + i * 0.5), mat="steel")
    box((10.1, 3.6, 1.5), (0, y + 1.8, STREET + 4.15), mat="hull", bevel=0.06)
    box((5.1, 0.30, 0.26), (0, y - 0.05, STREET + 3.5), mat="plate", bevel=0.03)
    box((4.6, 0.05, 0.07), (0, y - 0.21, STREET + 3.36), mat="glow-red")
    box((4.9, 0.1, 3.6), (0, y + 3.5, STREET + 1.75), mat="dark")
    for i in range(3):  # lights of the tunnel, one inside the other
        d = 0.9 + i * 0.95
        for s in (-1, 1):
            box((0.04, 0.05, 2.9 - i * 0.12), (s * 2.36, y + d, STREET + 1.5), mat="glow-magenta")
        box((4.5, 0.05, 0.04), (0, y + d, STREET + 3.0 - i * 0.05), mat="glow-magenta")
    roof.neon_sign("VOLT", "BOW", 0, y + 0.5, STREET + 6.7, 4.6, 2.5, None)


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--"]
    out = Path(args[0]) if args else k.MODELS / "volt-bow" / "street.glb"
    rng = np.random.default_rng(4)
    k.reset()
    with part("street"):
        balcony()
        torii()
        street()
        portal()
        plan = [(9.0, 3.6, 3.2), (12.9, 3.7, 2.7), (16.9, 3.8, 3.6), (21.0, 3.8, 3.0), (25.2, 3.9, 3.9)]
        for i, (y, wide, high) in enumerate(plan):
            shop(-1, y, wide, high, ("cyan", "violet", "cyan")[i % 3], ("magenta", "amber", "cyan", "violet", "magenta")[i], rng)
            shop(1, y + 0.3, wide, plan[-1 - i][2], ("magenta", "orange", "violet")[i % 3], ("cyan", "magenta", "amber", "cyan", "violet")[i], rng)
    metal = roof.metal_material(512)
    from surface_tiles import wet_roof
    wet = {"color": wet_roof(1024)["color"]}
    k.finish_tiled(out, {**{s: metal for s in ("hull", "plate", "steel", "dark")}, "rock": k.tile_material("ground", wet)},
                   {"hull": 1.6, "plate": 1.2, "steel": 0.9, "dark": 0.9, "rock": 5.0}, distance=0.9)


main()
