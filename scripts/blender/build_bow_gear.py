"""Volt Bow gear: the bow, its arrow, the battery that blows up, the gong that starts a wave and the flying lantern.

    python scripts/blender/build_bow_gear.py [NAME ...]      bow, arrow, battery, gong, lantern

The bow and the arrow shoot to +Y (-Z in the game). The grip of the bow is at the origin, and so is the nock of the arrow.
Parts of the bow: riser, limb_t and limb_b (they bend around their pockets). `tip_t` and `tip_b` mark where the string goes.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402, F401 - before bmesh: the pip version of Blender needs it
import bmesh  # noqa: E402
import hard_surface_kit as k  # noqa: E402
from mathutils import Vector  # noqa: E402
from hard_surface_kit import MODELS, ball, capsule, curve, cyl, finish, lathe, oval, part, prism, reset, ring, sides_of, tube  # noqa: E402


# The arrow lies right over the fist, that holds the bow at the origin, and close to the middle of the bow.
ARROW_Z = 0.06
MIDDLE_Z = 0.02
STRING_Y = -0.186


def bow() -> dict:
    """What someone would build in that yard: a wooden riser tied with cord, and limbs made of the legs of the robots.

    Each limb is a steel bone with a ball at its joint, an elbow with a pulley, and a forearm between two worn white plates.
    """
    riser()
    return dict(limb(s, n) for s, n in ((1, "t"), (-1, "b")))


def riser() -> None:
    c = MIDDLE_Z
    with part("riser"):
        grip = curve((0, 0.0, -0.062), (0, -0.012, -0.008), (0, 0.0, 0.044), 9)
        tube(grip, [0.0175, 0.019, 0.020, 0.0205, 0.0205, 0.020, 0.0195, 0.0185, 0.0175], "leather", 18, flat=1.35)
        # Over the fist the riser goes aside, to let the arrow through the middle
        window = [(0, 0.0, 0.044), (0.014, 0.005, 0.050), (0.026, 0.013, 0.062), (0.030, 0.021, 0.078), (0.029, 0.029, 0.097), (0.021, 0.037, 0.118), (0.010, 0.043, 0.140), (0.002, 0.046, 0.165), (0, 0.047, 0.195), (0, 0.045, c + 0.205)]
        tube(window, [0.0165, 0.0160, 0.0155, 0.0155, 0.0165, 0.0175, 0.0180, 0.0175, 0.0165, 0.015], "wood", 18, flat=1.5)
        low = curve((0, 0.0, -0.064), (0, 0.055, -0.11), (0, 0.045, c - 0.205), 10)
        tube(low, [0.0165, 0.0175, 0.0185, 0.019, 0.019, 0.0185, 0.018, 0.0175, 0.016, 0.015], "wood", 18, flat=1.5)
        for start, end in ((0.0, 0.10), (0.90, 1.0)):
            binding(grip, start, end, 0.0195, "cord", flat=1.35)
        for path, start, end, r, mat in ((low, 0.55, 0.68, 0.0195, "cord-teal"),
                                         (low, 0.86, 0.97, 0.0170, "cord"), (window, 0.66, 0.77, 0.0190, "cord-teal"), (window, 0.90, 0.99, 0.0172, "cord")):
            binding(path, start, end, r + 0.0008, mat, flat=1.45)
        # A strip of the armor of a robot keeps the thin part of the wood from breaking
        splint = [(0.0445, 0.020, 0.072), (0.0450, 0.028, 0.095), (0.0385, 0.036, 0.117), (0.0285, 0.043, 0.138)]
        tube(splint, [0.0055, 0.0065, 0.0065, 0.0050], "brushed", 10, flat=2.0)
        for x, y, z in (splint[0], splint[-1]):
            cyl(0.0042, 0.008, (x + 0.002, y, z + (0.004 if z < 0.1 else -0.004)), (0, 90, 0), "copper", 10, chamfer=0.001)
        # Shelf where the arrow rests
        oval((0.040, 0.026, 0.007), (0.008, 0.016, ARROW_Z - 0.0085), mat="copper", round_up=0.7, round_side=0.5, seg=14)
        # The eye of a small robot, tied under the fist
        cyl(0.0165, 0.016, (0, 0.063, -0.105), (90, 0, 0), "gunmetal", 24, chamfer=0.003)
        ring(0.0112, 0.0016, (0, 0.0715, -0.105), (90, 0, 0), "glow-cyan", 24)
        cyl(0.0085, 0.003, (0, 0.0715, -0.105), (90, 0, 0), "visor", 18, chamfer=0.001)
        for s in (-1, 1):
            ball(0.0195, (0, 0.045, c + s * 0.215), mat="brushed", seg=20)
            cyl(0.0095, 0.046, (0, 0.045, c + s * 0.215), (0, 90, 0), "copper", 18, chamfer=0.002)


def limb(s: int, name: str) -> tuple:
    """Upper (s = 1) or lower limb. Returns the mark for the string."""
    def at(y: float, z: float, x: float = 0.0) -> tuple:
        return (x, y, MIDDLE_Z + s * z)

    elbow_y, elbow_z = 0.082, 0.462
    with part(f"limb_{name}", at(0.045, 0.215)):
        # Bone, with a round armor plate on its front
        capsule(at(0.049, 0.232), at(elbow_y, elbow_z), 0.0105, 0.0085, "gunmetal", 14)
        tube([at(0.056, 0.250), at(0.068, 0.290), at(0.080, 0.350), at(0.0875, 0.405), at(0.090, 0.435)], [0.0070, 0.0125, 0.0135, 0.0115, 0.0060], "shell", 14, flat=1.35)
        bone = [at(0.049 + (elbow_y - 0.049) * i / 10, 0.232 + (elbow_z - 0.232) * i / 10) for i in range(11)]
        binding(bone, 0.16, 0.25, 0.0165, "cord", 0.012)
        binding(bone, 0.62, 0.68, 0.0160, "cord-teal", 0.010)
        # Elbow: a pulley between two caps
        lathe([(0, -0.005), (0.024, -0.005), (0.024, -0.0035), (0.0195, 0.0), (0.024, 0.0035), (0.024, 0.005), (0, 0.005)], at(elbow_y, elbow_z), (0, 90, 0), "copper", 28)
        cyl(0.0085, 0.040, at(elbow_y, elbow_z), (0, 90, 0), "brushed", 16, chamfer=0.002)
        # Forearm: a dark core with a line of light, seen between two pairs of white plates. A steel hook holds the string
        near = [(0.092, 0.455), (0.095, 0.482), (0.081, 0.528), (0.056, 0.572), (0.041, 0.566), (0.021, 0.531), (0.052, 0.478), (0.068, 0.448)]
        far = [(0.037, 0.594), (0.012, 0.622), (-0.050, 0.670), (-0.116, 0.704), (-0.120, 0.692), (-0.066, 0.650), (-0.020, 0.598), (0.004, 0.560), (0.022, 0.585)]
        inlay = [(0.084, 0.484), (0.073, 0.523), (0.054, 0.556), (0.047, 0.553), (0.034, 0.531), (0.060, 0.486)]
        for side in (-1, 1):
            for outline, x, thick, mat in ((near, 0.0118, 0.0060, "shell"), (far, 0.0108, 0.0050, "shell"), (inlay, 0.0152, 0.0022, "brushed")):
                prism([(y, MIDDLE_Z + s * z) for y, z in outline], thick, (side * x, 0, 0), (0, 0, 90), mat, 0.0008 if mat == "brushed" else 0.0014)
            for y, z in ((0.055, 0.525), (-0.004, 0.600), (-0.085, 0.679)):
                cyl(0.0038, 0.004, at(y, z, side * (0.0165 if y > 0 else 0.0135)), (0, 90, 0), "copper", 10, chamfer=0.001)
        arm = curve(at(0.080, 0.470), at(0.040, 0.610), at(-0.130, 0.706), 12)
        tube(arm, [0.0085 - 0.0002 * i for i in range(12)], "gunmetal", 10)
        tip = at(STRING_Y + 0.004, 0.744)
        tube([at(-0.108, 0.694), at(-0.140, 0.713), at(-0.166, 0.730), tip, at(STRING_Y + 0.002, 0.760), at(STRING_Y + 0.020, 0.778)], [0.0085, 0.0085, 0.0078, 0.0070, 0.0062, 0.0035], "brushed", 12)
        binding([at(-0.108, 0.694), at(-0.140, 0.713), at(-0.166, 0.730)], 0.15, 0.55, 0.0092, "cord")
        # Shock absorber on the inside of the elbow
        capsule(at(0.052, 0.335), at(0.040, 0.420), 0.0062, 0.0062, "dark", 12)
        capsule(at(0.040, 0.420), at(0.018, 0.560), 0.0030, 0.0030, "brushed", 8)
        cyl(0.0050, 0.026, at(0.018, 0.562), (0, 90, 0), "copper", 10, chamfer=0.001)
        cyl(0.0050, 0.020, at(0.052, 0.335), (0, 90, 0), "copper", 10, chamfer=0.001)
        # Two cables, tight from the joint over the pulley to the hook
        for side in (-1, 1):
            tube([at(0.060, 0.216, side * 0.007), at(elbow_y + 0.0235, elbow_z - 0.006, side * 0.002), at(elbow_y + 0.0215, elbow_z + 0.012, side * 0.002), at(-0.150, 0.731, side * 0.006)], 0.0013, "dark", 5)
        tube([at(0.075, 0.500, 0.0), at(0.052, 0.552, 0.0), at(0.010, 0.608, 0.0), at(-0.045, 0.655, 0.0)], [0.0098] * 4, "glow-cyan", 8)
    return f"tip_{name}", (f"limb_{name}", at(STRING_Y, 0.75))


def binding(path, start: float, end: float, r: float, mat: str, out: float = 0.0, flat: float = 1.0) -> None:
    """Cord wound tight around a tube with the same path and `flat`, from one share of its length to another.

    `out` moves it to the front, over a plate.
    """
    points = [Vector(p) for p in path]
    steps = [(b - a).length for a, b in zip(points, points[1:])]
    sides = sides_of(points)
    thick, corners = 0.0021, 12

    def along(share: float) -> tuple[Vector, Vector, Vector]:
        left = share * sum(steps)
        i = 0
        while i < len(steps) - 1 and left > steps[i]:
            left -= steps[i]
            i += 1
        t = left / steps[i]
        way = (points[i + 1] - points[i]).normalized()
        side = sides[i].lerp(sides[i + 1], t)
        side = (side - way * side.dot(way)).normalized()
        return points[i].lerp(points[i + 1], t), side, way.cross(side)

    turns = max(2, round((end - start) * sum(steps) / (thick * 1.9)))
    line = []
    for i in range(turns * corners + 1):
        middle, side, up = along(start + (end - start) * i / (turns * corners))
        a = 2 * math.pi * i / corners
        line.append(middle + side * math.cos(a) * r + up * math.sin(a) * r * flat + Vector((0, out * 0.6, 0)))
    tube(line, thick, mat, 4)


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


BUILDERS = {"bow": (bow, 1024, 3.2, 0.0022), "arrow": (arrow, 256, 3.0, 0.001), "battery": (battery, 512, 1.4, 0.01),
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
