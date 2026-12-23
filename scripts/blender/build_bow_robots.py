"""Volt Bow raiders: a steel ball with one eye that walks on thin legs.

    python scripts/blender/build_bow_robots.py [NAME ...]      grunt, guard, brute

The ball rolls in a dark cup, so the eye can look anywhere. The guard carries a curved plate; the brute is twice as big and has
four legs.
Parts: body (the cup), eye (the ball), shield (only in the guard) and one thigh, shin and foot, that the game copies for each leg.
They look to -Y (+Z in the game) and stand on the height 0. The sizes match RAIDERS in domain/volt-bow.constants.ts and LEGS in
ui/scene/raiders/raider-legs.constants.ts, both in src/components/pages/play/volt-bow.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402, F401 - before bmesh: the pip version of Blender needs it
import bmesh  # noqa: E402
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import MODELS, capsule, cyl, finish, lathe, oval, part, place, reset, ring  # noqa: E402

SKIN, DARK = "brushed", "gunmetal"
EYE_UP = 9  # degrees


def ball(r: float, z: float, glow: str) -> None:
    """Two shells with a dark seam between them, and the eye in its socket."""
    seam = math.radians(-6)
    gap = 0.012 / r
    up = [seam + gap + (math.pi / 2 - seam - gap) * i / 12 for i in range(13)]
    down = [-math.pi / 2 + (seam - gap + math.pi / 2) * i / 9 for i in range(10)]
    turn = (90 - EYE_UP, 0, 0)

    def at(ahead: float) -> tuple:
        a = math.radians(EYE_UP)
        return 0, -math.cos(a) * ahead * r, z + math.sin(a) * ahead * r

    with part("eye", (0, 0, z)):
        cyl(r * 0.965, 0.10 * r, (0, 0, z + r * math.sin(seam)), mat="dark", seg=36)
        lathe([(r * math.cos(a), r * math.sin(a)) for a in up], (0, 0, z), mat=SKIN, seg=40, smooth=60)
        lathe([(r * math.cos(a), r * math.sin(a)) for a in down], (0, 0, z), mat=SKIN, seg=40, smooth=60)
        lathe([(0.50 * r, -0.10 * r), (0.50 * r, 0.035 * r), (0.475 * r, 0.06 * r), (0.40 * r, 0.06 * r), (0.36 * r, 0.02 * r), (0, 0.02 * r)], at(0.90), turn, DARK, 36)
        lathe([(0.36 * r, 0), (0.30 * r, 0.05 * r), (0.18 * r, 0.09 * r), (0, 0.105 * r)], at(0.93), turn, "visor", 32, smooth=60)
        ring(0.245 * r, 0.024 * r, at(0.995), turn, f"glow-{glow}", 32)
        cyl(0.062 * r, 0.03 * r, at(1.035), turn, f"glow-{glow}", 16)


def cup(r: float, z: float) -> None:
    low = [math.radians(-88 + 5.0 * i) for i in range(11)]
    outer = [(1.07 * r * math.cos(a), 1.07 * r * math.sin(a)) for a in low]
    inner = [(1.02 * r * math.cos(a), 1.02 * r * math.sin(a)) for a in reversed(low)]
    lathe([(0, outer[0][1]), *outer, *inner, (0, inner[-1][1])], (0, 0, z), mat=DARK, seg=36)


def hips(places: list, r: float, z: float, thick: float) -> None:
    """The arms of the cup that hold the legs, each with its round joint."""
    with part("body"):
        for x, y in places:
            out = math.hypot(x, y)
            capsule((x / out * 0.80 * r, y / out * 0.80 * r, z), (x, y, z), thick * 1.15, thick, DARK, 14)
            k.ball(thick * 1.55, (x, y, z), mat=SKIN, seg=20)


def leg(place: tuple, z: float, thigh: float, shin: float, thick: float) -> None:
    """One leg for all of them: every bone hangs from its joint and bends around X. The game puts them in their places."""
    x, y = place
    with part("thigh", (x, y, z)):
        capsule((x, y, z), (x, y, z - thigh), thick * 1.05, thick * 0.85, DARK, 14)
        cyl(thick * 1.3, thick * 2.3, (x, y, z - thigh), (0, 90, 0), SKIN, 22, chamfer=0.006)
    with part("shin", (x, y, z)):
        capsule((x, y, z), (x, y, z - shin * 0.55), thick * 0.85, thick * 0.62, DARK, 14)
        capsule((x, y, z - shin * 0.5), (x, y, z - shin), thick * 0.52, thick * 0.46, SKIN, 12)
        k.ball(thick * 0.8, (x, y, z - shin), mat=SKIN, seg=14)
    with part("foot", (x, y, thick * 1.6)):
        oval((thick * 4.2, thick * 5.6, thick * 1.9), (x, y - thick * 0.9, thick * 0.95), mat=DARK, round_up=0.6, round_side=0.9, seg=20)


def plate(middle: tuple, half: tuple, curve: float, thick: float) -> None:
    """Rounded square cut out of a big sphere of radius `curve`."""
    bm = bmesh.new()
    rings, seg = [0.0, 0.35, 0.65, 0.88, 0.98, 1.0], 48

    def sheet(back: float) -> list:
        rows = []
        for s in rings:
            row = []
            for j in range(seg if s else 1):
                a = 2 * math.pi * j / seg
                x, y = (half[i] * s * math.copysign(abs(f(a)) ** 0.42, f(a)) for i, f in enumerate((math.cos, math.sin)))
                soft = 0.4 * thick if s == 1.0 else 0
                row.append(bm.verts.new((x, curve - math.sqrt(curve ** 2 - x * x - y * y) + (soft if not back else back - soft), y)))
            rows.append(row)
        return rows

    front, back = sheet(0), sheet(thick)
    for rows in (front, back):
        for p, q in zip(rows, rows[1:]):
            for j in range(seg):
                bm.faces.new(dict.fromkeys((p[j % len(p)], p[(j + 1) % len(p)], q[(j + 1) % seg], q[j])))
    for j in range(seg):
        bm.faces.new((front[-1][j], front[-1][(j + 1) % seg], back[-1][(j + 1) % seg], back[-1][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0:  # such a thin shell can come out inside out
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.transform(place(middle))
    k.add_mesh(bm, SKIN)


def walker(r: float, high: float, glow: str, thick: float, places: list, hip: float, bones: tuple) -> None:
    """`high` is the middle of the ball and `hip` the height of the joints of the legs, in `places`."""
    with part("body"):
        cup(r, high)
    ball(r, high, glow)
    hips(places, r, hip, thick)
    leg(places[0], hip, *bones, thick)


def small(glow: str) -> None:
    walker(0.36, 1.25, glow, 0.038, [(0.44, 0), (-0.44, 0)], 1.06, (0.56, 0.60))


def grunt() -> None:
    small("amber")


def guard() -> None:
    small("violet")
    with part("shield", (0, -0.58, 0.80)):
        plate((0, -0.58, 0.80), (0.50, 0.44), 1.1, 0.035)
        ring(0.11, 0.010, (0, -0.582, 0.80), (90, 0, 0), "glow-violet", 32)
        for s in (-1, 1):
            capsule((s * 0.12, -0.53, 0.88), (s * 0.12, -0.24, 0.96), 0.018, 0.018, DARK, 10)


def brute() -> None:
    walker(0.62, 1.68, "red", 0.062, [(x, y) for x in (0.52, -0.52) for y in (0.52, -0.52)], 1.36, (0.74, 0.84))


BUILDERS = {"grunt": grunt, "guard": guard, "brute": brute}


def main() -> None:
    names = [a for a in sys.argv[1:] if a in BUILDERS] or list(BUILDERS)
    for name in names:
        reset()
        k.WEAR_RADIUS = 0.006
        BUILDERS[name]()
        finish(MODELS / "volt-bow" / f"{name}.glb", 1024)


main()
