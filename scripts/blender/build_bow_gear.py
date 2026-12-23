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
from hard_surface_kit import MODELS, cyl, finish, lathe, oval, part, reset, ring, tube  # noqa: E402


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


def battery() -> dict:
    """Smooth drum with one belt of light: the only orange thing on the floor of the yard."""
    with part("battery"):
        lathe([(0, 0), (0.24, 0), (0.262, 0.008), (0.27, 0.03), (0.27, 0.36), (0.262, 0.372), (0, 0.372)], mat="graphite", seg=36)
        cyl(0.252, 0.13, (0, 0, 0.43), mat="glow-orange", seg=36)
        lathe([(0, 0.488), (0.262, 0.488), (0.27, 0.50), (0.27, 0.80), (0.262, 0.835), (0.235, 0.855), (0, 0.86)], mat="graphite", seg=36)
        cyl(0.085, 0.035, (0, 0, 0.872), mat="copper", seg=28, chamfer=0.008)
    return {}


def gong() -> dict:
    """Beaten copper, 1.1 m across, with one ring of light. It hangs from its top edge and faces the player (+Z in the game)."""
    c = -0.62
    with part("gong"):
        lathe([(0, 0.055), (0.07, 0.052), (0.12, 0.038), (0.15, 0.018), (0.17, 0.010), (0.40, 0.0), (0.49, -0.010), (0.52, -0.022), (0.53, -0.040), (0.52, -0.058), (0.50, -0.058), (0, -0.030)], (0, 0, c), (90, 0, 0), "copper", 56)
        ring(0.33, 0.010, (0, -0.004, c), (90, 0, 0), "glow-amber", 56)
        for s in (-1, 1):
            tube([(s * 0.26, 0.03, c + 0.43), (s * 0.10, 0.03, 0)], 0.008, "dark", 8)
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


BUILDERS = {"bow": (bow, 2048, 3.2, 0.0016), "arrow": (arrow, 256, 3.0, 0.001), "battery": (battery, 512, 1.4, 0.01),
            "gong": (gong, 512, 1.2, 0.008), "lantern": (lantern, 512, 1.6, 0.008)}


def main() -> None:
    names = [a for a in sys.argv[1:] if a in BUILDERS] or list(BUILDERS)
    for name in names:
        build, size, detail, wear = BUILDERS[name]
        reset()
        k.DETAIL_SCALE, k.WEAR_RADIUS = detail, wear
        empties = build()
        finish(MODELS / "volt-bow" / f"{name}.glb", size, empties=empties)


main()
