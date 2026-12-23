"""Volt Bow gear: the bow, its arrow, the battery that blows up, the gong that starts a wave and the flying lantern.

    python scripts/blender/build_bow_gear.py [NAME ...]      bow, arrow, battery, gong, lantern

The bow and the arrow shoot to +Y (-Z in the game). The grip of the bow is at the origin, and so is the nock of the arrow.
The bow is in bow_parts.py.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402, F401 - before bmesh: the pip version of Blender needs it
import bmesh  # noqa: E402
import hard_surface_kit as k  # noqa: E402
from bow_parts import bow  # noqa: E402
from mathutils import Vector  # noqa: E402
from hard_surface_kit import MODELS, ball, cyl, finish, lathe, oval, part, prism, reset, ring, tube  # noqa: E402


def arrow() -> dict:
    """0.8 m from the nock, at the origin, to the tip."""
    with part("arrow"):
        tube([(0, 0.01, 0), (0, 0.72, 0)], 0.0042, "wood", 10)
        cyl(0.0060, 0.034, (0, 0.694, 0), (90, 0, 0), "cord", 12, chamfer=0.0015)
        cyl(0.0054, 0.022, (0, 0.166, 0), (90, 0, 0), "cord-teal", 10, chamfer=0.0015)
        lathe([(0, 0.085), (0.0035, 0.07), (0.0110, 0.012), (0.006, 0.0), (0.006, -0.01), (0, -0.01)], (0, 0.715, 0), (-90, 0, 0), "steel", 4, smooth=20)
        cyl(0.0062, 0.020, (0, 0.011, 0), (90, 0, 0), "glow-cyan", 10)
        for i in range(3):
            a = math.radians(90 + i * 120)
            out = Vector((math.cos(a), 0, math.sin(a)))
            # A vane that rises from the front and ends in a short slope
            line = [(0.150, 0.004), (0.100, 0.018), (0.060, 0.024), (0.040, 0.022), (0.034, 0.004)]
            vane(line, out, "glow-magenta" if i == 0 else "bone")
    return {}


def vane(line, out: Vector, mat: str, thick: float = 0.0012) -> None:
    """Thin sheet along the arrow; `line` has its (distance from the nock, height) points."""
    side = out.cross(Vector((0, 1, 0))) * thick / 2
    bm = bmesh.new()
    faces = [[bm.verts.new(out * high + Vector((0, y, 0)) + side * s) for y, high in line] for s in (-1, 1)]
    bm.faces.new(faces[0]), bm.faces.new(faces[1])
    for i in range(len(line)):
        j = (i + 1) % len(line)
        bm.faces.new((faces[0][i], faces[0][j], faces[1][j], faces[1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    k.add_mesh(bm, mat)


def gear(r: float, teeth: int, thick: float, at, mat: str, hub: str = "brass") -> None:
    """Cogwheel that faces the player, with holes painted as dark discs."""
    outline = []
    for i in range(teeth):
        for step, far in ((0.0, 0.84), (0.22, 0.84), (0.32, 1.0), (0.68, 1.0), (0.78, 0.84)):
            a = 2 * math.pi * (i + step) / teeth
            outline.append((math.cos(a) * r * far, math.sin(a) * r * far))
    prism(outline, thick, at, mat=mat, bevel=thick * 0.12)
    x, y, z = at
    front = y - thick / 2
    ring(r * 0.62, r * 0.045, (x, front, z), (90, 0, 0), mat, 28, 6)
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.3
        cyl(r * 0.12, 0.004, (x + math.cos(a) * r * 0.42, front - 0.001, z + math.sin(a) * r * 0.42), (90, 0, 0), "dark", 12)
    cyl(r * 0.20, thick * 0.9, (x, front, z), (90, 0, 0), hub, 16, chamfer=0.004)


def battery() -> dict:
    """Barrel of old staves with three canisters of yellow light in it. In this game, what is yellow blows up."""
    with part("battery"):
        for i in range(14):
            a = 2 * math.pi * i / 14
            c, s = math.cos(a), math.sin(a)
            high = 0.60 + 0.018 * ((i * 5) % 4)
            line = [(0.205, 0.0), (0.238, high * 0.30), (0.242, high * 0.62), (0.215, high)]
            tube([(c * r, s * r, z) for r, z in line], 0.030, "wood", 6)
        lathe([(0, 0.015), (0.225, 0.015), (0.252, 0.30), (0.225, 0.55), (0, 0.55)], mat="wood", seg=28)
        for z, r in ((0.09, 0.262), (0.33, 0.280), (0.53, 0.262)):
            ring(r, 0.013, (0, 0, z), mat="iron", seg=36, sides=6, flat=2.0)
        for i in range(3):
            a = 2 * math.pi * i / 3 + 0.5
            x, y = math.cos(a) * 0.105, math.sin(a) * 0.105
            cyl(0.075, 0.23, (x, y, 0.69), mat="glow-amber", seg=20)
            for z in (0.585, 0.815):
                cyl(0.088, 0.045, (x, y, z), mat="iron", seg=20, chamfer=0.006)
            cyl(0.030, 0.035, (x, y, 0.853), mat="copper", seg=14, chamfer=0.005)
        tube([(0.20, 0.12, 0.60), (0.24, 0.02, 0.76), (0.10, -0.06, 0.875), (-0.02, 0.0, 0.865)], 0.011, "rubber", 7)
        ring(0.196, 0.012, (0, 0, 0.70), mat="cord", seg=30, sides=6)
        ring(0.196, 0.012, (0, 0, 0.722), mat="cord", seg=30, sides=6)
    return {}


def gong() -> dict:
    """Gong of scrap, 1.1 m across: a beaten disc between cogwheels and two white plates of a dead robot. It hangs from its top and faces the player (+Z in the game)."""
    c = -0.62
    with part("gong"):
        lathe([(0, 0.075), (0.09, 0.070), (0.15, 0.052), (0.19, 0.022), (0.21, 0.010), (0.34, 0.0), (0.37, -0.012), (0.37, -0.050), (0, -0.040)], (0, 0, c), (90, 0, 0), "brass", 48)
        gear(0.47, 26, 0.040, (0, 0.045, c), "iron")
        ring(0.275, 0.009, (0, -0.008, c), (90, 0, 0), "glow-amber", 56)
        ring(0.385, 0.018, (0, 0.012, c), (90, 0, 0), "copper", 44)
        gear(0.165, 13, 0.034, (0.36, -0.018, c - 0.32), "iron", "copper")
        gear(0.115, 10, 0.030, (-0.42, -0.015, c - 0.19), "steel", "copper")
        gear(0.080, 9, 0.026, (0.20, -0.030, c - 0.45), "brass", "iron")
        for s in (-1, 1):
            # Torn plates, one on each shoulder
            outline = [(0.05, 0.10), (0.17, 0.02), (0.44, 0.17), (0.47, 0.25), (0.41, 0.27), (0.40, 0.35), (0.31, 0.36), (0.27, 0.31), (0.20, 0.33), (0.10, 0.21)]
            prism([(s * x, z) for x, z in outline][::s], 0.022, (s * 0.06, -0.030, c + 0.12), mat="armor", bevel=0.004)
            for x, z in ((0.16, 0.12), (0.36, 0.24)):
                cyl(0.016, 0.018, (s * (x + 0.06), -0.045, c + 0.12 + z), (90, 0, 0), "iron", 10, chamfer=0.003)
            tube([(s * 0.30, 0.02, c + 0.40), (s * 0.12, 0.02, c + 0.60), (0, 0.02, 0.02)], 0.013, "cord", 8)
            tube([(s * 0.40, 0.0, c - 0.30), (s * 0.44, -0.01, c - 0.52)], 0.006, "cord", 6)
            cyl(0.020, 0.05, (s * 0.44, -0.01, c - 0.54), mat="turquoise" if s > 0 else "leather-red", seg=10, chamfer=0.005)
        ball(0.055, (-0.49, -0.01, c - 0.36), mat="steel", seg=20)
        tube([(-0.49, -0.01, c - 0.31), (-0.44, -0.01, c - 0.24)], 0.008, "iron", 6)
    return {}


def lantern() -> dict:
    """Paper lantern that flies: a soft ball of light held by a copper collar. Its center is at the origin."""
    with part("lantern"):
        oval((0.50, 0.50, 0.56), (0, 0, 0.02), mat="glow-magenta", round_up=0.9, seg=30)
        for turn in (0, 60, 120):
            ring(0.252, 0.004, (0, 0, 0.02), (90, 0, turn), "dark", 40, 5)
        lathe([(0, -0.30), (0.10, -0.30), (0.125, -0.285), (0.13, -0.25), (0.12, -0.225), (0, -0.225)], mat="copper", seg=28)
        cyl(0.045, 0.03, (0, 0, 0.305), mat="copper", seg=20, chamfer=0.006)
    return {}


BUILDERS = {"bow": (bow, 2048, 3.2, 0.0016), "arrow": (arrow, 256, 3.0, 0.001), "battery": (battery, 1024, 1.4, 0.006),
            "gong": (gong, 1024, 1.2, 0.006), "lantern": (lantern, 512, 1.6, 0.008)}


def main() -> None:
    names = [a for a in sys.argv[1:] if a in BUILDERS] or list(BUILDERS)
    for name in names:
        build, size, detail, wear = BUILDERS[name]
        reset()
        k.DETAIL_SCALE, k.WEAR_RADIUS = detail, wear
        empties = build()
        finish(MODELS / "volt-bow" / f"{name}.glb", size, empties=empties)


main()
