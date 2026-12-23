"""A-Blast arena: deck, railing, canopy arch and the giant loops of the background, after the game's cover.

    blender -b -P scripts/blender/build_ablast_arena.py -- [OUT.glb]

The player walks inside radius 3.2 (`arenaRadius` in the engine), marked by a neon ring; the deck top is y = 0.
The game repaints the material `neon` with the color of each sector.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hard_surface_kit import (  # noqa: E402
    MODELS, box, cyl, finish_tiled, flat_material, lathe, panel_height, part, prism, reset, tile_material, tube,
)
from surface_tiles import metal  # noqa: E402

PLAYER_R = 3.2
CYAN = (0.0, 0.91, 0.66)


def polar(r: float, deg: float, z: float = 0.0) -> tuple:
    a = math.radians(deg)
    return (r * math.cos(a), r * math.sin(a), z)


def band(r0: float, r1: float, z: float, mat: str, start=0.0, span=360.0, rise=0.012, seg=96) -> None:
    """Flat ring, or part of one, that sticks out `rise` meters."""
    n = max(2, round(seg * span / 360))
    if span >= 360:
        lathe([(r0, z), (r0, z + rise), (r1, z + rise), (r1, z)], mat=mat, seg=n)
        return
    for i in range(n):
        a0, a1 = start + span * i / n, start + span * (i + 1) / n
        mid, r = (a0 + a1) / 2, (r0 + r1) / 2
        box((r1 - r0, 2 * r * math.tan(math.radians(a1 - a0) / 2) + 0.004, rise), polar(r, mid, z + rise / 2), (0, 0, mid), mat)


def deck() -> None:
    # Rings of floor close together, so the shade kept in the vertices is smooth
    cyl(1.02, 0.06, (0, 0, -0.03), mat="plate", seg=48)
    lathe([(1.02, 0), (1.03, -0.03), (1.13, -0.03), (1.14, 0)], mat="dark", seg=96)
    band(1.05, 1.11, -0.028, "glow-cyan")
    lathe([(1.14, 0), (1.6, 0), (2.1, 0), (2.14, 0)], mat="hull", seg=96)
    lathe([(2.14, 0), (2.15, 0.012), (2.6, 0.012), (3.1, 0.012), (PLAYER_R + 0.02, 0.012), (PLAYER_R + 0.03, -0.03),
           (PLAYER_R + 0.17, -0.03), (PLAYER_R + 0.18, 0.012), (3.7, 0.012), (3.9, 0.012)], mat="plate", seg=96)
    band(PLAYER_R + 0.06, PLAYER_R + 0.14, -0.028, "glow-cyan")
    # Outer step where the railing stands
    lathe([(3.9, 0.012), (3.93, 0.07), (4.35, 0.07), (4.75, 0.07), (5.02, 0.07), (5.10, 0.0), (5.12, -0.22), (4.9, -0.34),
           (3.6, -0.75), (2.2, -1.05), (1.5, -1.5), (1.2, -1.55), (0, -1.55)], mat="hull", seg=64)
    for i in range(12):
        a = i * 30 + 15
        box((0.62, 0.16, 0.05), polar(4.28, a, 0.085), (0, 0, a), "plate", 0.012)
        box((0.34, 0.035, 0.012), polar(4.28, a, 0.113), (0, 0, a), "glow-cyan")
        box((1.62, 0.05, 0.02), polar(3.0 - 0.0, a - 15, 0.012), (0, 0, a - 15), "dark", 0.005) if i % 3 else None
    # Raised wedges and light arcs inside the walking ring
    for start in (20, 110, 200, 290):
        band(2.03, 2.08, 0.0, "glow-cyan", start, 50, 0.006)
        band(2.72, 2.95, 0.010, "hull", start - 36, 22, 0.010)
        for k in range(5):
            a = start - 33 + k * 4
            box((0.13, 0.05, 0.012), polar(2.835, a, 0.024), (0, 0, a + 24), "steel", 0.004)
    # Landing lamps under the edge
    for i in range(24):
        a = i * 15 + 7.5
        box((0.05, 0.34, 0.06), polar(5.115, a, -0.11), (0, 0, a), "glow-cyan" if i % 2 else "steel", 0.008)
    for i in range(8):  # ribs of the belly
        a = i * 45
        prism([(1.3, -1.5), (1.3, -1.0), (4.6, -0.28), (4.95, -0.36), (3.6, -0.95)], 0.16, mat="plate", rot=(0, 0, a), bevel=0.02)


def rail() -> None:
    r, count = 4.75, 16
    for i in range(count):
        a = i * 360 / count
        big = i % 2 == 1  # 22.5, 67.5...: the arches land on these
        w = 0.34 if big else 0.18
        # Bracket that leans out and back in, like the cover's
        outline = [(-0.16, 0.05), (0.18, 0.05), (0.26, 0.30), (0.22, 0.62), (0.30, 0.95), (0.30, 1.16), (-0.12, 1.16), (-0.12, 0.92), (0.0, 0.62), (0.02, 0.30)]
        prism([(r + x, z) for x, z in outline], w, mat="hull", rot=(0, 0, a), bevel=0.018)
        if big:
            box((0.10, w + 0.08, 0.30), polar(r + 0.02, a, 0.20), (0, 0, a), "plate", 0.02)
            box((0.44, w + 0.10, 0.13), polar(r + 0.09, a, 1.12), (0, 0, a), "plate", 0.025)
            for s in (1, -1):
                box((0.03, 0.03, 0.42), polar(r - 0.02, a + s * 1.25, 0.60), (0, 4, a), "glow-cyan", 0.006)
        else:
            box((0.025, 0.05, 0.50), polar(r + 0.0, a, 0.60), (0, 4, a), "glow-cyan", 0.006)
        a0, a1 = a + (2.1 if big else 1.1), a + 360 / count - (1.1 if big else 2.1)
        p, q = polar(r, a0), polar(r, a1)
        mid = (a0 + a1) / 2
        length = math.dist(p, q)
        at = r * math.cos(math.radians((a1 - a0) / 2))

        def bar(size, dr, z, mat, bevel=0.0, rot=0.0):
            box((size[0], length * size[2], size[1]), polar(at + dr, mid, z), (0, rot, mid), mat, bevel)

        bar((0.22, 0.13, 1.01), 0.09, 1.08, "hull", 0.03)
        bar((0.10, 0.05, 0.72), 0.07, 1.16, "plate", 0.015)
        bar((0.022, 0.034, 0.97), -0.026, 1.085, "glow-cyan", 0.005)
        bar((0.16, 0.12, 1.01), 0.05, 0.15, "hull", 0.025)
        bar((0.02, 0.022, 0.90), -0.035, 0.16, "glow-cyan", 0.004)
        for s in (-1, 1):  # clamps that hold the hologram
            off = mid + s * math.degrees(length * 0.30 / r)
            for z in (0.235, 0.985):
                box((0.07, 0.16, 0.05), polar(at + 0.05, off, z), (0, 0, off), "steel", 0.01)
        bar((0.006, 0.70, 0.94), 0.05, 0.61, "glass")
        bar((0.010, 0.010, 0.92), 0.05, 0.265, "glow-cyan")
        bar((0.010, 0.010, 0.92), 0.05, 0.955, "glow-cyan")


def arch(at_y: float) -> None:
    """Half ring across the platform. Its feet land on the big brackets of the railing."""
    radius, segs, k = 4.39, 26, 0.488
    for i in range(segs):
        a0, a1 = 180 * i / segs, 180 * (i + 1) / segs
        mid = (a0 + a1) / 2
        length = 2 * radius * math.tan(math.radians(a1 - a0) / 2)
        c, s = math.cos(math.radians(mid)), math.sin(math.radians(mid))
        spin = (0, 90 - mid, 0)

        def beam(dr, y, size, mat, bevel=0.0):
            box((size[2] * length, size[1] * k, size[0] * k), ((radius + dr * k) * c, at_y + y * k, (radius + dr * k) * s), spin, mat, bevel * k)

        beam(0.0, 0, (0.34, 0.56, 0.98), "hull", 0.06)
        beam(0.26, 0, (0.16, 0.30, 0.86), "plate", 0.04)
        beam(-0.20, 0, (0.10, 0.36, 0.70), "steel", 0.03)
        beam(0.02, -0.30, (0.09, 0.05, 0.94), "glow-cyan", 0.01)
        beam(-0.262, 0, (0.03, 0.10, 0.94), "glow-cyan", 0.008)
        beam(0.02, 0.30, (0.09, 0.05, 0.94), "glow-cyan", 0.01)
        if i % 3 == 1:
            beam(0.04, 0, (0.62, 0.82, 0.24), "plate", 0.06)
            beam(0.37, 0, (0.05, 0.30, 0.14), "glow-cyan", 0.01)
    for s in (1, -1):
        box((0.37, 0.46, 0.25), (s * radius, at_y, 1.24), mat="plate", bevel=0.04, taper=(0.8, 0.8))


def loops() -> None:
    """Three giant tracks far ahead; the origin is the center of the platform."""
    for (x, y, z, r, turn, tilt) in ((20, 58, 13, 17, 24, 8), (-6, 84, 4, 30, -14, -20), (40, 92, 22, 22, 60, 14)):
        n = 44
        t, k = math.radians(turn), math.radians(tilt)

        def at(a, dr=0.0, dy=0.0):
            u, v = math.cos(a) * (r + dr), math.sin(a) * (r + dr)
            u, v = u * math.cos(k) - v * math.sin(k), u * math.sin(k) + v * math.cos(k)
            return (x + u * math.cos(t) - dy * math.sin(t), y + u * math.sin(t) + dy * math.cos(t), z + v)

        ring_pts = [at(2 * math.pi * i / n) for i in range(n + 1)]
        for dy in (-1.0, 1.0):
            tube([at(2 * math.pi * i / n, 0, dy) for i in range(n + 1)], 0.42, "hull", 6, caps=False)
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            tube([at(a, 0, -1.2), at(a, 0, 1.2)], 0.22, "plate", 5)
            if i % 4 != 3:
                span = [at(2 * math.pi * (i + f) / n, -0.45, 0) for f in (0.08, 0.5, 0.92)]
                tube(span, 0.16, "glow-cyan", 5)
        assert ring_pts


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--"]
    out = Path(args[0]) if args else MODELS / "ablast" / "arena.glb"
    size = 1024
    reset()
    with part("scenery"):
        deck()
        rail()
        for y in (1.82, -1.82):
            arch(y)
        loops()
    hull = tile_material("hull", metal(size, panel_height(size), (0.20, 0.22, 0.28), painted=True))
    neon, glass = flat_material("neon", CYAN, 1.0), flat_material("glass", (0.05, 0.75, 0.9), 0.25, 0.16)
    # One metal for everything, in lighter and darker tones
    finish_tiled(out, {k: hull for k in ("hull", "plate", "steel", "dark")},
                 {"hull": 2.4, "plate": 1.7, "steel": 1.1, "dark": 1.1}, {"glow-cyan": neon, "glass": glass}, distance=0.7)


main()
