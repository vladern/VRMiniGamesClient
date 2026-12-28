"""Volt Bow stage: the overgrown yard of a ruin at sunset with three ways to the gate, and its moving parts.

    python scripts/blender/build_bow_yard.py [SAMPLES] [SHRINK]

The light is worked out here with Cycles and kept in the textures (and in the corners of the plants), so on the headset
every pixel costs one texture read. What is over 45 m away is a picture: see build_bow_backdrop.py.
Blender axes: x = game x, y = -game z, z = game y. The blocks match src/components/pages/play/volt-bow/domain/yard-solids.constants.ts.
yard.glb: near, corner, floor and wide. yard-parts.glb: deck_a, deck_b, block, rope, door_l, door_r, target_bridge, target_block.
yard-plants.glb: plants, with the light in its color and what the wind moves in its alpha. Pack it afterwards, once, with
    npx @gltf-transform/cli@4 quantize yard-plants.glb yard-plants.glb --quantize-position 14 --quantize-color 8
and then make both lighter with scripts/models/lighten.mjs (--leaves for the plants, --far for the yard).
Every other mesh has the lit color on its first UV set and straight UVs in meters on the second one, for the fine grain.
"""
import math
import random
import sys
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector, noise
from shapely import LineString, Point, unary_union

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ruins_kit as k  # noqa: E402
from ruins_kit import Bush, bar, block, disc, evening, groups, keep, lamp, materials, rock, rope, slope, turned, wound  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "public" / "models" / "volt-bow"
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 64
SHRINK = int(sys.argv[2]) if len(sys.argv) > 2 else 1
YARD, CANAL, DECK, UNDER = -4.0, -6.2, -2.58, -10.0
EYES = [Vector((x, y, z)) for x in (-1.6, 1.6) for y in (-2.0, 0.7) for z in (0.8, 2.1)]
WAYS = [[(-11.4, 14.5), (-10.4, 10.5), (-8.4, 7.9), (-5, 6.9), (0.2, 6.5), (4.5, 7.8), (8.15, 10.5)], [(1.5, 12.9), (4, 11.2), (8.15, 10.5)], [(-7.2, 14.9), (-7.1, 10.5), (-6.2, 8.4), (-3, 6.8)]]
PATHS = unary_union([LineString(way) for way in WAYS])
rnd = random.Random(21)


# ---------------------------------------------------------------- the yard

def off_path(x: float, y: float) -> float:
    """Meters to the middle of the closest way."""
    return PATHS.distance(Point(x, y))


def in_yard(x: float, y: float) -> bool:
    return -14 <= x <= 8.2 and 1.05 <= y <= 19 and not (-8.6 < x < -5.9 and y > 14.8)


def hump(x: float, y: float) -> float:
    """Height of the earth over the flat ground of the game: nothing on the ways."""
    return min(1, max(0, (off_path(x, y) - 1.0) / 1.2)) * (0.05 + 0.09 * noise.fractal(Vector((x, y, 0)) * 0.5, 1, 2, 3))


def floor() -> None:
    step = 0.36
    bm = bmesh.new()
    path = bm.verts.layers.float.new("path")
    made = {}

    def corner(i, j):
        x, y = min(8.2, -14 + i * step), min(19, 1.05 + j * step)
        # The edge of the way out of the canal is straight
        x = -8.6 if y > 14.6 and abs(x + 8.6) < step / 2 else -5.9 if y > 14.6 and abs(x + 5.9) < step / 2 else x
        y = 14.8 if -8.7 < x < -5.8 and abs(y - 14.8) < step / 2 else y
        if (i, j) not in made:
            v = made[i, j] = bm.verts.new((x, y, YARD + hump(x, y)))
            v[path] = 1 - min(1, max(0, (off_path(x, y) - 0.85) / 0.9))
        return made[i, j]

    for i in range(math.ceil(22.2 / step)):
        for j in range(math.ceil(17.95 / step)):
            if in_yard(-14 + (i + 0.5) * step, 1.05 + (j + 0.5) * step):
                bm.faces.new((corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)))
    # Its faces already look up
    keep(bm, "ground", "floor", 180, recalc=False)
    for x in ((-9.4, -8.6), (-5.9, -5.1)):
        block(x, (14.75, 19), (-7, YARD + 0.01), "wall", "wide", 0.04)
    # Loose stones and pieces of slab out of the ways
    for _ in range(150):
        x, y = rnd.uniform(-13.6, 7.8), rnd.uniform(1.8, 18.6)
        if in_yard(x, y) and off_path(x, y) > 1.5:
            size = rnd.uniform(0.05, 0.12) if rnd.random() < 0.75 else rnd.uniform(0.15, 0.30)
            rock((x, y, YARD + hump(x, y) + size * 0.1), size, "wall", "floor")


def corner() -> None:
    """The corner of the player, the wall to the gate, the gate and its tower."""
    block((-2.1, 2.1), (-2.6, 1.05), (UNDER, 0), "wall", "near", 0.05, 0.5)
    block((-2.1, 2.1), (0.78, 1.05), (0, 0.6), "wall", "near", 0.03, 0.16)
    for x in ((-2.1, -1.8), (1.8, 2.1)):
        block(x, (-2.6, 0.78), (0, 0.6), "wall", "near", 0.03, 0.16)
    block((2.1, 8.4), (-0.9, 0.75), (UNDER, -0.75), "wall", "corner")
    for y in ((-1.5, 8.4), (12.6, 14.8)):
        block((8.2, 10.4), y, (UNDER, -0.75), "wall", "corner")
        block((8.2, 8.45), y, (-0.75, 0.05), "wall", "corner", 0.10, 0.3)
    block((8.05, 10.4), (8.3, 12.7), (-0.95, 0.35), "wall", "corner", 0.13, 0.4)
    block((9.0, 9.4), (8.4, 12.6), (YARD, -0.95), "dark", "corner", 0)
    block((7.7, 11.2), (14.6, 18.6), (UNDER, 2.4), "wall", "corner", 0.12)
    block((7.45, 11.45), (14.35, 18.85), (2.4, 2.9), "wall", "corner", 0.16, 0.4)
    block((8.12, 8.9), (8.3, 12.7), (YARD - 0.3, YARD + 0.015), "way", "corner", 0.02)
    # Frame of the doors, and the iron bar where its lights hang
    for y in (8.36, 12.64):
        block((8.42, 8.66), (y - 0.13, y + 0.13), (YARD, -0.9), "rust", "corner", 0.01, 0.8)
    bar([(8.0, 8.45, -0.60), (7.96, 10.5, -0.58), (8.0, 12.55, -0.60)], 0.022, "rust", "corner", 6)
    for y in (8.5, 10.5, 12.5):
        bar([(8.12, y, -0.52), (7.97, y, -0.59)], 0.018, "rust", "corner", 5)
    rope((8.0, 12.9, 0.1), (8.0, 8.1, 0.12), 0.30, group="corner", r=0.03, n=14)
    rope((8.03, 12.8, 0.06), (8.03, 8.2, 0.10), 0.20, group="corner", r=0.022, n=14)
    brazier()
    post()


def brazier() -> None:
    """Fire for the arrows: half a drum of iron with logs, tied to the parapet."""
    x, y = 0.62, 0.92
    turned([(0, 0.0), (0.085, 0.0), (0.150, 0.045), (0.172, 0.105), (0.160, 0.107), (0.130, 0.06), (0, 0.045)], (x, y, 0.70), "iron", "near", seg=22)
    # Plates of scrap around the rim, each at its own angle, sewn with rope
    for i in range(9):
        a = i * 2 * math.pi / 9 + 0.2
        c, s = math.cos(a), math.sin(a)
        high = 0.125 + 0.02 * ((i * 4) % 3)
        bm = bmesh.new()
        corners = []
        for far, z, wide in ((0.112, 0.02, 0.042), (0.163, 0.06, 0.058), (0.192, high, 0.064)):
            for thick in (0, 0.009):
                for side in (-1, 1):
                    r = far + thick
                    corners.append(bm.verts.new((x + c * r - s * side * wide, y + s * r + c * side * wide, 0.70 + z + 0.006 * side * (i % 3 - 1))))
        for row in (0, 4):
            q = corners[row:row + 8]
            for face in ((0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)):
                bm.faces.new([q[n] for n in face])
        bm.faces.new([corners[n] for n in (8, 9, 11, 10)]), bm.faces.new([corners[n] for n in (0, 1, 3, 2)])
        keep(bm, ("rust", "iron", "rust2")[i % 3], "near", 30)
    wound((x, y, 0.752), 0.176, 3, "near", thick=0.007)
    for a in range(4):
        c, s = math.cos(a * 1.57 + 0.4), math.sin(a * 1.57 + 0.4)
        bar([(x + c * 0.18, y + s * 0.10, 0.585), (x + c * 0.135, y + s * 0.09, 0.66), (x + c * 0.15, y + s * 0.13, 0.76)], 0.011, "rust", "near", 5)
    for i in range(9):
        a = i * 0.7 + 0.3 + 0.2 * math.sin(i * 5)
        c, s = math.cos(a), math.sin(a)
        far = 0.150 + 0.035 * ((i * 7) % 3)
        bar([(x + c * far, y + s * far, 0.80 + 0.012 * (i % 3)), (x + c * 0.06, y + s * 0.06, 0.806 + 0.013 * (i % 4)), (x - c * 0.05, y - s * 0.05, 0.835 + 0.012 * (i % 3))], [0.019, 0.021, 0.013], "bark" if i % 3 else "coal", "near", 7, 0.5)
    turned([(0, 0.025), (0.07, 0.018), (0.135, 0)], (x, y, 0.757), "embers", "near", seg=14)
    for i in range(26):
        a, far = i * 2.4, 0.024 * math.sqrt(i)
        rock((x + math.cos(a) * far, y + math.sin(a) * far, 0.772 - far * 0.09), 0.019, "coal", "near")


def post() -> None:
    """The post of the gong, with its arm to the player."""
    bar([(-3.2, 7.87, YARD - 0.1), (-3.17, 7.86, -2), (-3.21, 7.86, 0.4), (-3.2, 7.85, 2.95)], [0.10, 0.085, 0.075, 0.065], "wood_z", "near", 9, 0.35)
    bar([(-3.2, 8.02, 2.52), (-3.2, 7.7, 2.56), (-3.2, 7.42, 2.60)], [0.05, 0.055, 0.045], "wood_y", "near", 8, 0.3)
    bar([(-3.62, 7.80, 2.66), (-3.2, 7.79, 2.70), (-2.80, 7.80, 2.63)], [0.045, 0.055, 0.045], "wood_x", "near", 8, 0.3)
    for z, r, turns in ((2.50, 0.075, 5), (0.42, 0.085, 4), (-1.5, 0.095, 5), (-3.7, 0.11, 7)):
        wound((-3.2, 7.858, z), r, turns, "near", thick=0.013)
    for i in range(7):
        a = i * 0.9
        bar([(-3.2 + math.cos(a) * 0.42, 7.87 + math.sin(a) * 0.42, YARD - 0.05), (-3.2 + math.cos(a) * 0.10, 7.87 + math.sin(a) * 0.10, YARD + 0.62)], [0.04, 0.03], "wood_z", "near", 6, 0.4)


def wide() -> None:
    """The pit, the terraces, the ways down and what stands on them."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((x, y, CANAL)) for x, y in ((-14, 14.6), (22, 14.6), (22, 25), (-14, 25))])
    keep(bm, "earth", "wide", recalc=False)
    # Side of the yard over the pit is never seen; the other shore is.
    block((-6, 22), (25, 32), (UNDER, -2.6), "wall", "wide", 0.16, 0.8)
    block((-24, -6), (25, 40), (UNDER, -0.4), "wall", "wide", 0.18, 0.9)
    block((-24, -14), (1, 25), (UNDER, -2.1), "wall", "wide", 0.16, 0.8)
    block((-6, -3), (32, 40), (UNDER, -0.4), "wall", "wide", 0.16, 0.8)
    block((-3, 3), (31.5, 44), (UNDER, -1), "wall", "wide", 0.10, 0.8)
    block((3, 20), (32, 44), (UNDER, 0.4), "wall", "wide", 0.18, 0.8)
    block((-13.6, -10.5), (3, 6.5), (YARD - 0.2, YARD + 0.8), "wall", "wide", 0.13, 0.4)
    slope((-10.6, 25.6, -0.38), (-11.4, 14.4, YARD), 2.6, group="wide", thick=0.45)
    slope((0.2, 31.6, -0.98), (0.2, 25, DECK), 2.6, group="wide")
    slope((0.2, 17.7, DECK), (1.6, 12.6, YARD), 2.5, group="wide", thick=0.4)
    slope((-7.25, 21.4, CANAL), (-7.25, 14.8, YARD), 2.7, group="wide", thick=0.6)
    block((-1.4, 1.8), (17.6, 19), (YARD - 0.1, -2.6), "wall", "wide", 0.05, 0.4)
    for x in ((2.3, 3.0), (-2.6, -1.9)):
        block(x, (18.2, 18.9), (YARD - 0.1, 0.6), "wall", "wide", 0.09, 0.35)
        wound(((x[0] + x[1]) / 2, 18.55, -0.12), 0.46, 4, "wide", thick=0.028)
    # Pillar and beam of the hanging block
    block((-13.2, -12), (9.6, 10.8), (YARD - 0.1, 2.6), "wall", "wide", 0.12, 0.4)
    block((-12.9, -7.1), (10.03, 10.37), (2.02, 2.38), "wood_x", "wide", 0.035, 0.7)
    for x in (-12.6, -8.4, -7.5):
        wound((x - 0.10, 10.2, 2.2), 0.235, 4, "wide", thick=0.022, turn=(0, 90, 0))
    # Posts and ropes of the bridge
    for x in (-1.2, 1.6):
        for y in (18.95, 25.05):
            bar([(x, y, DECK - 0.8), (x + 0.03, y, DECK + 0.4), (x, y, DECK + 1.25)], [0.085, 0.075, 0.065], "wood_z", "wide", 8, 0.4)
            wound((x, y, DECK + 0.92), 0.075, 4, "wide", thick=0.014)
        for high, sag in ((1.0, 0.34), (0.52, 0.26)):
            rope((x, 18.95, DECK + high), (x, 25.05, DECK + high), sag, group="wide", n=12)
        for i in range(1, 9):
            t = i / 9
            y, dip = 18.95 + 6.1 * t, 4 * t * (1 - t)
            bar([(x, y, DECK + 1.0 - 0.34 * dip), (x, y + 0.03, DECK - 0.02)], 0.011, "rope", "wide", 4)
        rope((x, 25.05, DECK + 1.05), (x * 1.4, 31.4, -0.1), 0.35, group="wide", n=8)
    # Ropes with rags over the yard
    rope((7.62, 15.2, 1.75), (2.65, 18.5, 0.62), 0.55, group="wide", r=0.02, n=14)
    rope((-2.25, 18.5, 0.62), (-10.9, 25.3, 1.2), 0.9, group="wide", r=0.02, n=14)
    bar([(-10.9, 25.6, -0.6), (-10.95, 25.5, 1.4)], [0.08, 0.06], "wood_z", "wide", 7, 0.4)
    # Roots and fallen stones
    for x, y, long in ((6.4, 26, 3.2), (9.0, 25.4, 2.6), (-15, 24.8, 3.0), (4.6, 32, 2.4), (12.5, 25.1, 3.4), (-3.4, 32, 2)):
        z = -2.6 if x > -6 and y < 30 else 0.4 if x > 3 else -0.4 if y > 30 else -2.1
        for _ in range(3):
            a = rnd.uniform(-0.6, 0.6)
            bar([(x + a, y + 1.0, z + 0.1), (x + a * 1.5, y + 0.1, z + 0.12), (x + a * 2.2, y - 0.25, z - long * 0.45), (x + a * 3, y - 0.2, z - long)], [0.13, 0.10, 0.06, 0.02], "bark", "wide", 6, 0.6)
    for _ in range(46):
        x, y = rnd.uniform(-22, 18), rnd.uniform(25.4, 40)
        z = -0.4 if x < -6 or (x < -3 and y > 32) else 0.4 if x > 3 and y > 32 else -2.6 if y < 31 and abs(x - 0.2) > 2 else None
        if z is not None and abs(x + 10.6) > 2:
            rock((x, y, z), rnd.uniform(0.2, 0.7), "wall", "wide")


def parts() -> None:
    mid = (19 + 25) / 2
    for name, a, b in (("deck_b", 19.03, mid - 0.02), ("deck_a", mid + 0.02, 24.97)):
        n = 10
        for i in range(n):
            y = a + (b - a) * (i + 0.5) / n
            wide, high = rnd.uniform(0.10, 0.135), rnd.uniform(-0.012, 0.012)
            block((-1.08 + rnd.uniform(-0.07, 0.07), 1.48 + rnd.uniform(-0.07, 0.07)), (y - wide, y + wide), (DECK - 0.07 + high, DECK + high), "wood_x", name, 0)
        for x in (-0.9, 1.3):
            bar([(x, a, DECK - 0.09), (x, b, DECK - 0.09)], 0.035, "rope", name, 5)
    block((-9.25, -7.55), (9.35, 11.05), (-0.9, 0.6), "wall", "block", 0.10, 0.34)
    for x in (-8.85, -7.95):
        bar([(x, 9.32, 0.62), (x, 9.31, -0.92), (x, 11.08, -0.92), (x, 11.08, 0.62), (x, 9.32, 0.62)], 0.032, "rope", "block", 5)
    for x, y in ((-8.85, 9.5), (-7.95, 9.5), (-8.85, 10.9), (-7.95, 10.9)):
        bar([(x, y, 0.60), (-8.4, 10.2, 1.05)], 0.028, "rope", "block", 5)
    bar([(-8.4, 10.2, 0.6), (-8.4, 10.2, 2.1)], 0.036, "rope", "rope", 6)
    for name, y in (("door_l", (10.51, 12.58)), ("door_r", (8.42, 10.49))):
        door(name, y)
    for name, at in (("target_bridge", Vector((2.65, 18.1, 0.05))), ("target_block", Vector((-11.7, 9.55, 1.4)))):
        target(name, at)


def door(name: str, y) -> None:
    """A leaf of plates of iron, with bars across and a big handle."""
    block((8.6, 8.85), y, (YARD, -0.95), "rust", name, 0.012, 0.6)
    a, b = y
    for z0, z1 in ((YARD + 0.10, YARD + 0.32), (YARD + 1.28, YARD + 1.54), (YARD + 2.66, YARD + 2.90)):
        block((8.545, 8.615), (a + 0.04, b - 0.04), (z0, z1), "rust2", name, 0.008, 0.9)
    for w in (a + 0.04, b - 0.18):
        block((8.55, 8.615), (w, w + 0.14), (YARD + 0.06, -1.0), "rust2", name, 0.008, 0.9)
    lo, hi = Vector((8.575, a + 0.2, YARD + 0.36)), Vector((8.575, b - 0.2, YARD + 1.26))
    bar([lo, hi] if name == "door_r" else [(lo.x, hi.y, lo.z), (hi.x, lo.y, hi.z)], 0.035, "rust2", name, 4)
    inner = b - 0.30 if name == "door_r" else a + 0.30
    bar([(8.58, inner, YARD + 1.05), (8.43, inner, YARD + 1.12), (8.43, inner, YARD + 1.72), (8.58, inner, YARD + 1.79)], 0.032, "rust2", name, 7)
    for z in (YARD + 0.21, YARD + 1.41, YARD + 2.78):
        for i in range(5):
            disc(0.022, 0.03, (8.54, a + 0.12 + (b - a - 0.24) * i / 4, z), "rust", name, (0, 90, 0), 0.006, 6)


def target(name: str, at: Vector) -> None:
    """Round plate of scrap with a ring of light and splinters of crystal around."""
    way = (Vector((0, 0, 1.5)) - at).normalized()
    turn = [math.degrees(a) for a in way.to_track_quat("Z", "Y").to_euler()]
    frame = Matrix.LocRotScale(at, way.to_track_quat("Z", "Y"), None)
    disc(0.47, 0.09, at, "rust2", name, turn, seg=22)
    turned([(0.44, 0.0), (0.44, 0.07), (0.52, 0.07), (0.52, -0.03), (0.44, -0.03)], at, "iron", name, turn, 22)
    for r0, r1, mat in ((0.33, 0.40, "ring"), (0.17, 0.21, "ring2"), (0, 0.09, "ring")):
        turned([(r0, 0.045), (r0, 0.062), (r1, 0.062), (r1, 0.045)], at, mat, name, turn, 28)
    for i in range(6):
        a = math.radians(30 + 60 * i)
        long = 0.24 if i % 2 else 0.17
        out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        bm = bmesh.new()
        foot, tip = out * 0.47 + Vector((0, 0, 0.03)), out * (0.52 + long) + Vector((0, 0, 0.05))
        belt = [bm.verts.new(frame @ (foot.lerp(tip, 0.35) + o)) for o in (side * 0.045, Vector((0, 0, 0.045)), side * -0.045, Vector((0, 0, -0.045)))]
        ends = [bm.verts.new(frame @ p) for p in (foot, tip)]
        for j in range(4):
            for end in ends:
                bm.faces.new((belt[j], belt[(j + 1) % 4], end))
        keep(bm, "ring2" if i % 2 else "ring", name, 10)


# ---------------------------------------------------------------- plants

RED, OCHRE, TEAL, PURPLE, BONE = (0.235, 0.050, 0.030), (0.330, 0.165, 0.060), (0.035, 0.150, 0.150), (0.130, 0.045, 0.130), (0.36, 0.29, 0.20)


def curtain(b: Bush, a, c, out, long: float, leaves: int, size: float, spread: float = 0.05, over: float = 0.3) -> None:
    """Ivy that comes over an edge, from `a` to `c`, and hangs in strands of different length."""
    a, c, out = Vector(a), Vector(c), Vector(out)
    seed = rnd.uniform(0, 99)
    for _ in range(leaves):
        s = rnd.random()
        rich = 0.5 + 0.9 * noise.noise(Vector((s * (c - a).length * 0.9, seed, 0)))
        t = rnd.random() ** 1.25
        if rich < 0.12:
            continue
        if rnd.random() < over / (over + long):
            p, normal = a.lerp(c, s) - out * rnd.uniform(0, over) + Vector((0, 0, 0.015)), Vector((0, 0, 1)) + out * 0.3
        else:
            p, normal = a.lerp(c, s) + out * rnd.uniform(0.0, spread) - Vector((0, 0, long * rich * t)), out
        b.ivy(p, normal.normalized(), size * rnd.uniform(0.6, 1.25), 0.05 + 0.15 * t)


def plants() -> bpy.types.Object:
    b = Bush()
    # The lawn: high far from the ways, a short stubble on their edges
    for _ in range(9000):
        x, y = rnd.uniform(-13.9, 8.1), rnd.uniform(1.15, 18.8)
        away = off_path(x, y)
        rich = noise.noise(Vector((x, y, 3)) * 0.42)
        if not in_yard(x, y) or away < 0.95 or rich < -0.28 + 0.5 * max(0, 1.5 - away) or (-13.7 < x < -10.4 and 2.9 < y < 6.6):
            continue
        high = 0.10 + 0.05 * rnd.random() if away < 1.35 else rnd.uniform(0.18, 0.34) * (1 + 0.8 * max(0, rich))
        b.tuft((x, y, YARD + hump(x, y) - 0.01), high * (1 + y * 0.012), 6 if y < 8 else 5 if y < 13 else 4, 0.35 + 0.7 * noise.noise(Vector((x, y, 9)) * 0.25))
    for x, y, size in ((-2.6, 8.9, 0.75), (-4.1, 8.8, 0.6), (-1.4, 9.4, 0.7), (0.4, 9.2, 0.65), (-3.3, 11.6, 0.8), (-0.8, 12.4, 0.7), (6.6, 13.4, 0.8), (7.2, 14.2, 0.7), (5.2, 14.4, 0.6), (3.4, 14.9, 0.7), (-3.6, 14.6, 0.8), (-4.8, 16.2, 0.8),
                       (-2.3, 16.8, 0.7), (4.6, 17.4, 0.8), (6.8, 17.6, 0.7), (-10.0, 5.6, 0.7), (-9.6, 3.4, 0.8), (-7.3, 4.2, 0.7), (-5.2, 3.6, 0.8), (-3.4, 2.6, 0.75), (-1.0, 3.2, 0.7), (1.8, 2.6, 0.75), (3.6, 3.6, 0.7), (5.6, 3.0, 0.8),
                       (7.3, 4.6, 0.75), (7.5, 6.6, 0.6), (-13.2, 8.0, 0.8), (-13.4, 12.4, 0.8), (-12.9, 16.6, 0.8), (7.4, 2.0, 0.7), (-13.0, 2.0, 0.8), (3.9, 4.9, 0.5), (-6.4, 5.2, 0.55)):
        b.fern((x, y, YARD + hump(x, y)), size)
    for _ in range(420):
        x, y = rnd.uniform(-13, 8), rnd.uniform(1.5, 16)
        if in_yard(x, y) and off_path(x, y) > 1.4 and noise.noise(Vector((x, y, 0)) * 0.55) > 0.12:
            b.flower((x, y, YARD + hump(x, y)), rnd.uniform(0.18, 0.38), rnd.choice(((0.75, 0.70, 0.58), (0.80, 0.52, 0.05), (0.42, 0.16, 0.42), (0.75, 0.70, 0.58))))
    ivy(b), rags(b), terraces(b)
    return b.build("plants")


def ivy(b: Bush) -> None:
    left, front = (-1, 0, 0), (0, -1, 0)
    # The parapet and the wall next to the player: small leaves, because they are seen from close by
    curtain(b, (-2.1, 1.07, 0.60), (-0.7, 1.07, 0.60), (0, 1, 0), 0.55, 620, 0.062, 0.05, 0.26)
    curtain(b, (1.15, 1.07, 0.60), (2.1, 1.07, 0.60), (0, 1, 0), 0.55, 420, 0.062, 0.05, 0.26)
    curtain(b, (-1.80, -2.0, 0.60), (-1.80, 0.6, 0.60), (1, 0, 0), 0.45, 700, 0.062, 0.05, 0.26)
    curtain(b, (1.80, 0.7, 0.60), (1.80, -1.2, 0.60), left, 0.4, 420, 0.062, 0.05, 0.26)
    # The gate and its wall
    curtain(b, (8.18, -1.2, 0.05), (8.18, 8.2, 0.05), left, 3.1, 2600, 0.13, 0.12, 0.3)
    curtain(b, (8.02, 12.7, 0.35), (8.02, 11.3, 0.35), left, 1.3, 420, 0.13, 0.10, 0.7)
    curtain(b, (8.02, 9.2, 0.35), (8.02, 8.2, 0.35), left, 1.3, 330, 0.13, 0.10, 0.7)
    curtain(b, (8.18, 14.8, 0.05), (8.18, 12.8, 0.05), left, 3.6, 700, 0.15, 0.12, 0.3)
    curtain(b, (7.44, 18.8, 2.9), (7.44, 14.4, 2.9), left, 4.6, 1500, 0.17, 0.14, 0.7)
    curtain(b, (7.5, 14.33, 2.9), (11.4, 14.33, 2.9), front, 3.4, 420, 0.20, 0.14, 0.7)
    # Pillars, and the shores of the pit
    curtain(b, (-13.2, 9.58, 2.6), (-12.0, 9.58, 2.6), front, 3.6, 420, 0.15, 0.10, 0.6)
    curtain(b, (-11.98, 9.6, 2.6), (-11.98, 10.8, 2.6), (1, 0, 0), 2.6, 160, 0.17, 0.10, 0.6)
    curtain(b, (2.3, 18.18, 0.6), (3.0, 18.18, 0.6), front, 1.6, 60, 0.16, 0.08, 0.4)
    curtain(b, (-2.6, 18.18, 0.6), (-1.9, 18.18, 0.6), front, 2.6, 110, 0.16, 0.08, 0.4)
    curtain(b, (2.0, 24.95, -2.6), (20, 24.95, -2.6), front, 2.2, 620, 0.28, 0.15, 0.9)
    curtain(b, (-5.9, 24.95, -2.6), (-1.4, 24.95, -2.6), front, 2.0, 170, 0.28, 0.15, 0.9)
    curtain(b, (-24, 24.95, -0.4), (-12.4, 24.95, -0.4), front, 2.6, 420, 0.28, 0.15, 0.9)
    curtain(b, (-9.1, 24.95, -0.4), (-6, 24.95, -0.4), front, 3.6, 260, 0.28, 0.15, 0.9)
    curtain(b, (-13.95, 1.5, -2.1), (-13.95, 24.5, -2.1), (1, 0, 0), 1.7, 700, 0.24, 0.12, 0.8)
    curtain(b, (3.2, 31.95, 0.4), (19, 31.95, 0.4), front, 2.4, 380, 0.34, 0.15, 1.0)
    curtain(b, (-6, 31.95, -0.4), (-3, 31.95, -0.4), front, 1.8, 80, 0.34, 0.15, 1.0)


def rags(b: Bush) -> None:
    # Under the gong
    b.cloth((-3.52, 7.74, 1.06), (-2.88, 7.74, 1.06), 1.05, [RED, TEAL, BONE, TEAL, RED, OCHRE, TEAL, RED], 0.25, 0.03, 8, 8)
    # On the beam of the block
    b.cloth((-11.6, 10.0, 2.05), (-10.75, 10.0, 2.05), 1.15, [OCHRE, OCHRE, RED], 0.45, 0.05)
    b.cloth((-10.45, 10.0, 2.05), (-9.75, 10.0, 2.05), 0.95, [RED], 0.5, 0.05)
    # Along the ropes
    for a, c, sag, spots in (((7.62, 15.2, 1.75), (2.65, 18.5, 0.62), 0.55, ((0.2, PURPLE), (0.42, OCHRE), (0.63, RED), (0.82, BONE))), ((-2.25, 18.5, 0.62), (-10.9, 25.3, 1.2), 0.9, ((0.18, RED), (0.36, BONE), (0.55, OCHRE), (0.75, TEAL)))):
        a, c = Vector(a), Vector(c)
        for t, color in spots:
            ends = [a.lerp(c, u) - Vector((0, 0, sag * 4 * u * (1 - u))) for u in (t - 0.045, t + 0.045)]
            b.cloth(*ends, rnd.uniform(0.6, 0.95), [color], 0.45, 0.05, 5, 5)
    b.cloth((1.62, 21.0, DECK + 0.72), (1.62, 21.6, DECK + 0.70), 0.6, [RED], 0.45, 0.04, 4, 4)


def terraces(b: Bush) -> None:
    """Grass, bushes and trees beyond the pit."""
    def level(x, y):
        return -2.1 if x < -14 and y < 25 else -0.4 if x < -6 or (x < -3 and y > 32) else -2.6 if y < 32 else 0.4 if x > 3 else -1

    for _ in range(620):
        x, y = rnd.uniform(-23.5, 20), rnd.uniform(1.5, 41)
        if (x > -14.4 and y < 25.4) or abs(x + 10.6) < 1.5 or abs(x - 0.2) < 1.5 or noise.noise(Vector((x, y, 5)) * 0.3) < -0.15:
            continue
        b.tuft((x, y, level(x, y) - 0.02), rnd.uniform(0.35, 0.7), 5, 0.5)
    for x, y, r, leaves in ((-15.6, 23, 1.2, 260), (-17, 12, 1.3, 260), (-16, 6, 1.1, 220), (-20, 27.5, 1.6, 300), (-14.6, 28.6, 1.2, 220), (-7.6, 27, 0.9, 200), (-4.4, 28, 1.0, 200), (4.6, 27.4, 1.1, 220), (8.5, 28.6, 1.4, 260), (13, 27, 1.3, 240), (17, 29, 1.8, 300),
                           (5.6, 33.4, 1.2, 220), (11, 34, 1.5, 260), (-5, 34, 1.1, 200), (4.2, 25.8, 0.6, 130)):
        b.crown((x, y, level(x, y) + r * 0.35), (r, r, r * 0.7), leaves, 0.20)
    for x, y, high in ((-17.5, 31, 7.5), (-12.6, 36, 6), (-21, 19, 6.5), (7.2, 36, 7), (14.5, 33.5, 8), (-4.6, 38, 5.5), (18, 27, 6)):
        z, top = level(x, y), Vector((x + rnd.uniform(-0.5, 0.5), y, level(x, y) + high * 0.55))
        bar([(x, y, z - 0.2), (x + 0.2, y, z + high * 0.3), top], [high * 0.035, high * 0.026, high * 0.018], "bark", "wide", 7, 0.5)
        for i in range(6):
            a = i * 2.4 + x
            tip = top + Vector((math.cos(a) * high * 0.24, math.sin(a) * high * 0.24, high * rnd.uniform(-0.05, 0.34)))
            bar([top - Vector((0, 0, high * 0.1)), top.lerp(tip, 0.6), tip], [high * 0.014, high * 0.009, high * 0.004], "bark", "wide", 5)
            b.crown(tip, (high * 0.19, high * 0.19, high * 0.11), 170, 0.24)


# ---------------------------------------------------------------- bake, export

def join(name: str) -> bpy.types.Object:
    obs = groups[name]
    bpy.ops.object.select_all(action="DESELECT")
    for ob in obs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    obs[0].name = obs[0].data.name = name
    return obs[0]


def drop_unseen(ob: bpy.types.Object) -> None:
    """Takes away the faces that show their back to every place where the player's eyes can be."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    gone = [f for f in bm.faces if all((eye - f.calc_center_median()).dot(f.normal) < 0 for eye in EYES)]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    # What is under the floors
    for z, name in ((-6.25, ("near", "corner", "floor", "wide")),):
        if ob.name in name:
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, -1), clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()


def unwrap(obs: list, margin: float) -> None:
    for ob in obs:
        ob.data.uv_layers.new(name="lit")
        meters = ob.data.uv_layers.new(name="meters")
        for poly in ob.data.polygons:
            axis = max(range(3), key=lambda i: abs(poly.normal[i]))
            u, v = ((1, 2), (0, 2), (0, 1))[axis]
            for li in poly.loop_indices:
                co = ob.data.vertices[ob.data.loops[li].vertex_index].co
                meters.data[li].uv = (co[u], co[v])
        ob.data.uv_layers.active_index = 0
        ob.data.uv_layers["lit"].active_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for ob in obs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=margin, area_weight=0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(obs: list, name: str, size: int) -> bpy.types.Material:
    """Color and light apart: the light is soft and can be cleaned of its noise without touching the grain."""
    scene = bpy.context.scene
    passes = {}
    for kind, samples in (("color", 4), ("light", SAMPLES), ("emit", 2)):
        image = bpy.data.images.new(f"{name}-{kind}", size, size, alpha=False, float_buffer=True)
        image.colorspace_settings.name = "Non-Color"
        for mat in {slot.material for ob in obs for slot in ob.material_slots}:
            nodes = mat.node_tree.nodes
            target = nodes.get("bake") or nodes.new("ShaderNodeTexImage")
            target.name, target.image = "bake", image
            nodes.active = target
        scene.cycles.samples = samples
        scene.render.bake.margin = 8
        filters = {"color": {"COLOR"}, "light": {"DIRECT", "INDIRECT"}}.get(kind)
        bpy.ops.object.select_all(action="DESELECT")
        for ob in obs:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if filters:
            bpy.ops.object.bake(type="DIFFUSE", pass_filter=filters)
        else:
            bpy.ops.object.bake(type="EMIT")
        px = np.empty(size * size * 4, np.float32)
        image.pixels.foreach_get(px)
        passes[kind] = px.reshape(size, size, 4)[..., :3]
    lit = passes["color"] * clean(passes["light"]) + np.minimum(passes["emit"], 1.4)
    return shown(name, film(lit * EXPOSURE), size)


# The same as in build_bow_backdrop.py, so both halves of the picture match.
EXPOSURE = 1.05


def clean(light: np.ndarray) -> np.ndarray:
    """Softens the noise of the light but keeps the edges of the shadows."""
    import cv2
    log = np.log1p(np.clip(light, 0, 40) * 4).astype(np.float32)
    for _ in range(2):
        log = cv2.bilateralFilter(log, 7, 0.22, 2.6)
    return np.expm1(log) / 4


def film(x: np.ndarray) -> np.ndarray:
    """Soft shoulder for the lights, linear in and out."""
    return np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1) ** 1.12


def shown(name: str, linear: np.ndarray, size: int) -> bpy.types.Material:
    srgb = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)
    image = bpy.data.images.new(name, size, size, alpha=False)
    px = np.ones((size, size, 4), np.float32)
    px[..., :3] = srgb
    image.pixels.foreach_set(px.ravel())
    image.pack()
    mat = bpy.data.materials.new(f"lit-{name}")
    mat.use_nodes = True
    tree = mat.node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    bsdf = tree.nodes["Principled BSDF"]
    tree.links.new(tex.outputs[0], bsdf.inputs["Base Color"])
    mat.use_backface_culling = True
    return mat


def export(name: str, obs: list, quality: int) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for ob in obs:
        ob.select_set(True)
    path = OUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_format="GLB", export_yup=True, export_image_format="WEBP", export_image_quality=quality, export_animations=False, export_normals=False)
    print(f"{path.name}: {sum(len(p.vertices) - 2 for ob in obs for p in ob.data.polygons)} triangles, {path.stat().st_size // 1024} KB")


def paint_plants(ob: bpy.types.Object) -> None:
    """Works out the light on each corner of the leaves, and leaves the wind in the alpha."""
    scene = bpy.context.scene
    lit = ob.data.color_attributes.new("lit", "FLOAT_COLOR", "POINT")
    ob.data.color_attributes.active_color = lit
    scene.cycles.samples = SAMPLES
    scene.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type="COMBINED")
    scene.render.bake.target = "IMAGE_TEXTURES"
    n = len(ob.data.vertices)
    px, sway = np.empty(n * 4, np.float32), np.empty(n, np.float32)
    ob.data.color_attributes["lit"].data.foreach_get("color", px)
    ob.data.attributes["sway"].data.foreach_get("value", sway)
    px = px.reshape(n, 4)
    px[:, :3] = film(px[:, :3] * EXPOSURE)
    px[:, 3] = sway
    ob.data.color_attributes["lit"].data.foreach_set("color", px.ravel())
    for name in ("tint", "sway"):
        ob.data.attributes.remove(ob.data.attributes[name])
    ob.data.color_attributes.active_color_index = ob.data.color_attributes.render_color_index = 0
    ob.data.materials.clear()
    ob.data.materials.append(bpy.data.materials.new("lit-plants"))


PIVOTS = {
    "deck_a": (0.2, 25, DECK), "deck_b": (0.2, 19, DECK), "block": (-8.4, 10.2, -0.9), "rope": (-8.4, 10.2, 2.1), "door_l": (8.7, 12.58, YARD), "door_r": (8.7, 8.42, YARD),
    "target_bridge": (2.65, 18.1, 0.05), "target_block": (-11.7, 9.55, 1.4),
}


def looks() -> None:
    k.concrete("wall"), k.concrete("way", (0.43, 0.36, 0.27), 0.45), k.ground("ground")
    k.plain("earth", (0.060, 0.050, 0.030), vary=0.4), k.plain("dark", (0.010, 0.009, 0.008))
    for axis in "xyz":
        k.timber(f"wood_{axis}", "xyz".index(axis))
    k.rusty("rust"), k.rusty("rust2", (0.115, 0.110, 0.095), 0.8), k.rusty("iron", (0.080, 0.080, 0.078), 0.3)
    k.plain("rope", (0.330, 0.225, 0.125), vary=0.45, size=30), k.plain("bark", (0.115, 0.080, 0.050), vary=0.5), k.plain("coal", (0.040, 0.028, 0.022), vary=0.6, size=25)
    k.shining("embers", (1, 0.16, 0.02), 0.55), k.shining("ring", (1, 0.10, 0.42), 1.3), k.shining("ring2", (0.05, 0.85, 1), 1.2)
    k.leafy("leaf")


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces, scene.cycles.transmission_bounces = 4, 3, 3
    looks()
    corner(), floor(), wide(), parts()
    green = plants()
    evening()
    lamp((0.62, 0.92, 1.05), 4, (1, 0.45, 0.14), 0.08)
    joined = {name: join(name) for name in list(groups)}
    for ob in joined.values():
        if ob.name not in PIVOTS:
            drop_unseen(ob)
    paint_plants(green)
    print("baked plants", flush=True)
    small = [joined[name] for name in PIVOTS]
    finals = []
    for name, obs, size, margin in (("near", [joined["near"]], 2048, 0.0015), ("corner", [joined["corner"]], 2048, 0.0015), ("floor", [joined["floor"]], 2048, 0.0015), ("wide", [joined["wide"]], 2048, 0.0015), ("parts", small, 2048, 0.004)):
        unwrap(obs, margin)
        finals.append((obs, bake(obs, name, size // SHRINK)))
        print("baked", name, flush=True)
    for obs, mat in finals:
        for ob in obs:
            ob.data.materials.clear()
            ob.data.materials.append(mat)
            for poly in ob.data.polygons:
                poly.material_index = 0
    for name, at in PIVOTS.items():
        joined[name].data.transform(Matrix.Translation(-Vector(at)))
        joined[name].location = at
    export("yard", [joined[n] for n in ("near", "corner", "floor", "wide")], 84)
    export("yard-parts", small, 84)
    export("yard-plants", [green], 84)


main()
