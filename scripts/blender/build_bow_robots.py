"""Volt Bow raiders: slim figures without a face, only a line of light on the head.

    python scripts/blender/build_bow_robots.py [NAME ...]      grunt, guard, brute

One silhouette in three sizes. The guard carries a curved shield; the brute is taller and three times as heavy.
Parts: body, head, arm_l, arm_r, leg_l, leg_r and, only in the guard, shield. Side `r` is +X. They look to -Y (+Z in the game)
and stand on the height 0.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import MODELS, box, capsule, cyl, finish, mirror_x, oval, part, prism, reset  # noqa: E402

SKIN, JOINT, INNER = "graphite", "copper", "dark"


def side_name(side: int) -> str:
    return "r" if side > 0 else "l"


def figure(tall: float, glow: str, bulk: float = 1.0) -> None:
    """`bulk` widens the body and the limbs, not the head."""
    u = tall / 1.85
    w = u * bulk
    deep = u * bulk ** 0.7
    hip, neck = 0.92 * u, 1.55 * u
    with part("body"):
        oval((0.36 * w, 0.22 * deep, 0.42 * u), (0, 0, 1.38 * u), mat=SKIN, round_up=0.62, round_side=0.8, taper=(1.18, 1.05), seg=28)
        oval((0.21 * w, 0.15 * deep, 0.26 * u), (0, 0, 1.13 * u), mat=INNER, round_up=0.8, round_side=0.9, seg=18)
        oval((0.28 * w, 0.18 * deep, 0.17 * u), (0, 0, hip + 0.05 * u), mat=SKIN, round_up=0.6, round_side=0.8, seg=22)
        capsule((0, 0, neck - 0.02 * u), (0, 0, neck + 0.07 * u), 0.036 * w, 0.036 * w, JOINT, 12)
    with part("head", (0, 0, neck + 0.03 * u)):
        middle = 1.70 * u
        oval((0.170 * u, 0.215 * u, 0.275 * u), (0, -0.01 * u, middle), mat=SKIN, round_up=0.85, round_side=0.95, taper=(1.12, 1.10), seg=26)
        # The line of light: it follows the curve of the face.
        points = [(0, -0.01 * u - 0.1115 * u * math.cos(a) ** 0.85, middle + 0.131 * u * math.sin(a)) for a in (math.radians(d) for d in range(-42, 49, 10))]
        k.tube(points, 0.0105 * u, f"glow-{glow}", 6)
    mirror_x(lambda s: (arm(s, u, w), leg(s, u, w, hip)))


def arm(s: int, u: float, w: float) -> None:
    shoulder, elbow, hand = (s * 0.238 * w, 0, 1.49 * u), (s * 0.285 * w, 0.03 * u, 1.20 * u), (s * 0.27 * w, -0.09 * u, 0.93 * u)
    with part(f"arm_{side_name(s)}", shoulder):
        cyl(0.058 * w, 0.05 * u, shoulder, (0, 90, 0), JOINT, 18, chamfer=0.006)
        capsule((shoulder[0] + s * 0.012 * w, 0, shoulder[2] - 0.02 * u), elbow, 0.056 * w, 0.040 * w, SKIN)
        cyl(0.040 * w, 0.078 * w, elbow, (0, 90, 0), JOINT, 14, chamfer=0.005)
        capsule((elbow[0], elbow[1] - 0.01 * u, elbow[2] - 0.05 * u), hand, 0.045 * w, 0.034 * w, SKIN)
        oval((0.062 * w, 0.078 * w, 0.13 * u), (hand[0], hand[1] - 0.02 * u, hand[2] - 0.08 * u), (-12, 0, 0), INNER, 0.7, 0.8, seg=12)


def leg(s: int, u: float, w: float, hip: float) -> None:
    top, knee, ankle = (s * 0.10 * w, 0, hip), (s * 0.113 * w, -0.035 * u, 0.50 * u), (s * 0.118 * w, 0.025 * u, 0.10 * u)
    with part(f"leg_{side_name(s)}", top):
        cyl(0.058 * w, 0.05 * w, top, (0, 90, 0), JOINT, 16, chamfer=0.005)
        capsule((top[0], 0, hip - 0.04 * u), knee, 0.078 * w, 0.050 * w, SKIN)
        cyl(0.046 * w, 0.088 * w, knee, (0, 90, 0), JOINT, 14, chamfer=0.005)
        capsule((knee[0], knee[1], knee[2] - 0.06 * u), ankle, 0.056 * w, 0.034 * w, SKIN)
        oval((0.10 * w, 0.25 * u, 0.10 * u), (ankle[0], ankle[1] - 0.055 * u, 0.05 * u), mat=SKIN, round_up=0.55, round_side=0.7, taper=(0.8, 0.72), seg=16)


def grunt() -> None:
    figure(1.75, "amber")


def guard() -> None:
    figure(1.75, "violet")
    r, thick, middle = 0.62, 0.03, (0, -0.44, 0.93)
    turns = [math.radians(-42 + 84 * i / 12) for i in range(13)]
    outer = [(r * math.sin(a), r - r * math.cos(a)) for a in turns]
    inner = [((r - thick) * math.sin(a), r - (r - thick) * math.cos(a)) for a in reversed(turns)]
    with part("shield", middle):
        # The outline is seen from above, so the prism stands up.
        prism([(x, -y) for x, y in outer + inner], 1.12, (middle[0], middle[1], middle[2]), (90, 0, 0), SKIN, bevel=0.006)
        box((0.013, 0.012, 0.84), (0, middle[1] - 0.004, middle[2]), mat="glow-violet", bevel=0.003)
        box((0.36, 0.05, 0.035), (0, middle[1] + 0.05, middle[2] + 0.1), mat=JOINT, bevel=0.008)


def brute() -> None:
    figure(2.4, "red", 1.55)


BUILDERS = {"grunt": grunt, "guard": guard, "brute": brute}


def main() -> None:
    names = [a for a in sys.argv[1:] if a in BUILDERS] or list(BUILDERS)
    for name in names:
        reset()
        k.WEAR_RADIUS = 0.006
        BUILDERS[name]()
        finish(MODELS / "volt-bow" / f"{name}.glb", 1024)


main()
