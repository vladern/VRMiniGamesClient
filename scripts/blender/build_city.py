"""Night city around the rooftops of Cyber Blocks and Cyber Volley: towers with lit windows, signs and antennas.

    python build_city.py [OUT.glb]

Nothing below the edge of a rooftop is made (see `floor_of`): the wet floors are half transparent and show a mirrored
copy of the city under them, so the real one must not be seen through the floor.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402

import hard_surface_kit as k  # noqa: E402  (before bmesh)
import bmesh  # noqa: E402
from hard_surface_kit import box, cyl, part, tube  # noqa: E402
from surface_tiles import facades, to_srgb  # noqa: E402

ROOF_EDGE_M, EYE_M = 9.0, 2.4
TILE_M = (17.0, 34.0)  # what one front of the atlas covers
DARK = (0.5 / 1024, 1 - 1022.5 / 1024)


def floor_of(r: float) -> float:
    return -(r - ROOF_EDGE_M) * EYE_M / ROOF_EDGE_M


def tower(rng, x, y, w, d, z0, z1, turn, front) -> None:
    """Box with one front of the atlas on each side. The windows keep their size: a small tower shows a piece of it."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    corners = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    low = [bm.verts.new((a, b, z0)) for a, b in corners]
    top = [bm.verts.new((a, b, z1)) for a, b in corners]
    col, row = front % 4, front // 4
    for i in range(4):
        j = (i + 1) % 4
        face = bm.faces.new((low[i], low[j], top[j], top[i]))
        wide = min(1.0, (w if i % 2 == 0 else d) / TILE_M[0])
        high = min(1.0, (z1 - z0) / TILE_M[1])
        u0 = (col + rng.uniform(0, 1 - wide)) / 4
        v1 = 1 - row / 2 - 0.004
        for loop, (u, v) in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = (u0 + u * wide / 4, v1 - (1 - v) * high * 0.49)
    face = bm.faces.new(top)
    for loop in face.loops:
        loop[uv].uv = DARK
    ob = k._add(bm, "hull", k.place((x, y, 0), (0, 0, math.degrees(turn))))
    ob["keep_uv"] = True


def dress(rng, x, y, w, d, top, turn, r) -> None:
    """What makes each tower different: neon edges, signs, lamps and antennas."""
    c, s = math.cos(turn), math.sin(turn)

    def at(a, b, z):
        return (x + a * c - b * s, y + a * s + b * c, z)

    deg = math.degrees(turn)
    thick = 0.05 + r * 0.0022  # far tubes are thicker, or they would flicker
    color = rng.choice(["cyan", "magenta", "violet", "cyan", "orange"])
    kind = rng.random()
    if kind < 0.30:  # crown
        for a, b, lx, ly in ((0, -d / 2, w, thick), (0, d / 2, w, thick), (-w / 2, 0, thick, d), (w / 2, 0, thick, d)):
            box((lx, ly, thick * 1.6), at(a, b, top + 0.05), (0, 0, deg), f"glow-{color}")
    elif kind < 0.52:  # edges facing the player
        height = rng.uniform(0.35, 0.8) * min(26, top)
        for a in (-w / 2, w / 2):
            box((thick, thick, height), at(a, -d / 2, top - height / 2), (0, 0, deg), f"glow-{color}")
    if rng.random() < 0.5 and top > 5:  # vertical sign that sticks out of a corner
        h = rng.uniform(3.5, 8)
        z = top - h / 2 - rng.uniform(1, max(1.1, top * 0.45))
        a = w / 2 * rng.choice([-1, 1])
        box((0.9, 0.25, h), at(a, -d / 2 - 0.4, z), (0, 0, deg), "glow-violet" if color != "violet" else "glow-magenta")
        for i in range(int(h / 1.1)):
            box((0.62, 0.1, 0.62), at(a, -d / 2 - 0.58, z + h / 2 - 0.65 - i * 1.1), (0, 0, deg), f"glow-{color}" if i % 3 else "glow-white")
    if rng.random() < 0.2 and w > 6 and top > 4:  # screen
        sw, sh = w * 0.62, w * 0.36
        z = top * rng.uniform(0.45, 0.75)
        for i in range(6):
            tone = ["magenta", "violet", "cyan"][min(2, i // 2)]
            box((sw * rng.uniform(0.55, 1), 0.2, sh / 6 * 0.86), at(0, -d / 2 - 0.15, z + (i - 2.5) * sh / 6), (0, 0, deg), f"glow-{tone}")
    if rng.random() < 0.55:
        h = rng.uniform(2, 8) * (1.5 if top > 30 else 0.8)
        a, b = rng.uniform(-w, w) * 0.25, rng.uniform(-d, d) * 0.25
        tube([at(a, b, top), at(a, b, top + h)], [0.10 + r * 0.001, 0.04], "dark", 4)
        box((0.12 + r * 0.004,) * 3, at(a, b, top + h), mat="glow-red")


def city(rng) -> None:
    for ring, (r0, r1, count, low, high) in enumerate(((30, 38, 26, -4, 6), (46, 60, 36, 4, 25), (66, 94, 50, 12, 54))):
        for i in range(count):
            a = 2 * math.pi * (i + rng.uniform(-0.28, 0.28)) / count
            r = rng.uniform(r0, r1)
            x, y = r * math.sin(a), -r * math.cos(a)
            turn = math.pi + a + (rng.choice([0, 0, 0.3, -0.3]) if ring else rng.uniform(-0.1, 0.1))
            size = 1 + ring * 0.42
            w, d = rng.uniform(4.6, 8.4) * size, rng.uniform(4.6, 7.5) * size
            top = low + (high - low) * rng.random() ** 1.7
            front = int(rng.integers(8))
            base = floor_of(r + d) - 1
            if top > 16 and rng.random() < 0.6:  # a narrower tower on a wider base
                cut = top * rng.uniform(0.5, 0.75)
                tower(rng, x, y, w, d, base, cut, turn, front)
                w, d = w * 0.68, d * 0.68
                tower(rng, x, y, w, d, cut, top, turn, front)
                if rng.random() < 0.5:
                    w, d = w * 0.6, d * 0.6
                    tower(rng, x, y, w, d, top, top + high * 0.12, turn, front)
                    top += high * 0.12
            else:
                tower(rng, x, y, w, d, base, top, turn, front)
            dress(rng, x, y, w, d, top, turn, r)
            if ring == 0:  # close enough to see what is on the roof
                for _ in range(3):
                    px, py = x + rng.uniform(-w, w) * 0.3, y + rng.uniform(-d, d) * 0.3
                    if rng.random() < 0.4:
                        cyl(0.7, 1.5, (px, py, top + 0.75), mat="dark", seg=8)
                    else:
                        box((rng.uniform(0.8, 2.0), rng.uniform(0.8, 1.6), 0.9), (px, py, top + 0.45), (0, 0, math.degrees(turn)), "dark")


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--"]
    out = Path(args[0]) if args else k.MODELS / "shared" / "city.glb"
    k.reset()
    with part("city"):
        city(np.random.default_rng(12))
    maps = facades(1024)
    # The game draws the fronts without lights: the windows go in the color.
    night = np.clip(maps["color"] * 0.55 + maps["emit"] * 0.95, 0, 1)
    night[-3:, :3] = to_srgb(np.array((0.010, 0.011, 0.018), np.float32))
    fronts = k.tile_material("fronts", {"color": night}, shade=False)
    k.finish_tiled(out, {}, {}, {"hull": fronts, "dark": k.flat_material("roofs", (0.012, 0.013, 0.02), rough=0.9)}, quality=84)


main()
