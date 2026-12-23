"""Volt Bow gear: the bow, its arrow, the battery that blows up, the gong that starts a wave and the flying lantern.

    python scripts/blender/build_bow_gear.py [NAME ...]      bow, arrow, battery, gong, lantern

The bow and the arrow shoot to +Y (-Z in the game). The grip of the bow is at the origin, and so is the nock of the arrow.
Parts of the bow: riser, limb_t and limb_b (they bend around their pockets). `tip_t` and `tip_b` mark where the string goes.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import MODELS, ball, box, curve, cyl, finish, lathe, part, prism, reset, ring, tube  # noqa: E402


# The arrow lies right over the fist, that holds the bow at the origin, and close to the middle of the bow.
ARROW_Z = 0.06
MIDDLE_Z = 0.02
STRING_Y = -0.186


def bow() -> dict:
    tips = {}
    c = MIDDLE_Z
    with part("riser"):
        tube(curve((0, 0.0, -0.062), (0, -0.012, -0.008), (0, 0.0, 0.044), 7), [0.017, 0.019, 0.020, 0.020, 0.020, 0.019, 0.018], "rubber", 14, flat=1.35)
        # Over the fist the metal goes aside, to let the arrow through the middle
        window = [(0, 0.0, 0.040), (0.016, 0.006, 0.049), (0.029, 0.015, 0.064), (0.030, 0.027, 0.092), (0.018, 0.040, 0.122), (0, 0.047, 0.155), (0, 0.048, 0.20), (0, 0.045, c + 0.215)]
        tube(window, [0.016, 0.016, 0.014, 0.014, 0.017, 0.020, 0.018, 0.016], "hull", 8, flat=1.5)
        tube(curve((0, 0.0, -0.058), (0, 0.055, -0.10), (0, 0.045, c - 0.215), 7), [0.016, 0.019, 0.021, 0.021, 0.020, 0.018, 0.016], "hull", 8, flat=1.6)
        for s in (-1, 1):
            z = c + s * 0.172
            prism([(-0.016, -0.045), (0.016, -0.045), (0.022, 0.03), (0, 0.055), (-0.022, 0.03)], 0.050, (0, 0.046, z), (0, 0 if s > 0 else 180, 0), "plate", 0.004)
            box((0.046, 0.016, 0.050), (0, 0.040, z), mat="glow-cyan", bevel=0.002)
            cyl(0.020, 0.052, (0, 0.045, c + s * 0.215), (0, 90, 0), "steel", 16, chamfer=0.004)
            for x in (-0.027, 0.027):
                ring(0.014, 0.0035, (x, 0.045, c + s * 0.215), (0, 90, 0), "glow-cyan", 16)
        # Shelf where the arrow rests, with its small fork
        box((0.044, 0.030, 0.007), (0.008, 0.016, ARROW_Z - 0.0085), mat="steel", bevel=0.0015)
        box((0.004, 0.022, 0.014), (-0.012, 0.016, ARROW_Z - 0.002), mat="steel", bevel=0.001)
        cyl(0.008, 0.09, (0, 0.10, -0.090), (90, 0, 0), "steel", 10)
        cyl(0.015, 0.035, (0, 0.150, -0.090), (90, 0, 0), "plate", 14, chamfer=0.004)
        ring(0.0145, 0.003, (0, 0.145, -0.090), (90, 0, 0), "glow-magenta", 14)
    for s, n in ((1, "t"), (-1, "b")):
        pocket = (0, 0.045, c + s * 0.215)
        tip = (0, STRING_Y + 0.014, c + s * 0.725)
        path = curve(pocket, (0, 0.085, c + s * 0.47), tip, 14)
        with part(f"limb_{n}", pocket):
            tube(path, [0.0175 - 0.00065 * i for i in range(14)], "plate", 8, flat=0.55)
            tube([(p[0], p[1] + 0.0105, p[2]) for p in path[1:12]], [0.004] * 11, "glow-cyan", 6)
            for i in (2, 6, 10):
                a, b = path[i], path[i + 1]
                tube([a, a + (b - a) * 0.45], 0.0195 - i * 0.0006, "steel", 8, flat=0.75)
            ending = [tip, (0, STRING_Y, c + s * 0.75), (0, STRING_Y + 0.016, c + s * 0.777)]
            tube(ending, [0.010, 0.010, 0.006], "steel", 8)
            ball(0.0095, (0, STRING_Y, c + s * 0.75), mat="glow-magenta", seg=10)
        tips[f"tip_{n}"] = (f"limb_{n}", (0, STRING_Y, c + s * 0.75))
    return tips


def arrow() -> dict:
    """0.8 m from the nock, at the origin, to the tip."""
    with part("arrow"):
        tube([(0, 0.01, 0), (0, 0.72, 0)], 0.0042, "plate", 8)
        for y0, y1 in ((0.165, 0.18), (0.66, 0.70)):
            tube([(0, y0, 0), (0, y1, 0)], 0.0050, "glow-cyan", 8)
        lathe([(0, 0.085), (0.0035, 0.07), (0.0125, 0.012), (0.006, 0.0), (0.006, -0.03), (0, -0.03)], (0, 0.715, 0), (-90, 0, 0), "steel", 6, smooth=20)
        cyl(0.0068, 0.022, (0, 0.012, 0), (90, 0, 0), "glow-magenta", 8)
        for i in range(3):
            a = math.radians(90 + i * 120)
            deg = 90 - math.degrees(a)
            for y, long, high in ((0.052, 0.036, 0.024), (0.086, 0.036, 0.019), (0.118, 0.032, 0.012)):  # vane, lower towards the tip
                mid = ((0.003 + high / 2) * math.cos(a), y, (0.003 + high / 2) * math.sin(a))
                box((0.0016, long, high), mid, (0, deg, 0), "glow-cyan" if i else "glow-magenta", 0.0)
    return {}


def battery() -> dict:
    with part("battery"):
        lathe([(0, 0), (0.27, 0), (0.29, 0.03), (0.29, 0.10), (0.255, 0.12), (0, 0.12)], mat="hull", seg=20)
        cyl(0.225, 0.62, (0, 0, 0.42), mat="dark", seg=20)
        for z in (0.27, 0.57):
            cyl(0.232, 0.22, (0, 0, z), mat="glow-orange", seg=20)
        for i in range(6):
            a = math.radians(i * 60)
            box((0.085, 0.05, 0.62), (0.232 * math.sin(a), -0.232 * math.cos(a), 0.42), (0, 0, i * 60), "plate", 0.012)
        ring(0.245, 0.024, (0, 0, 0.42), mat="steel", seg=24)
        lathe([(0, 0.72), (0.255, 0.72), (0.29, 0.74), (0.29, 0.80), (0.24, 0.85), (0, 0.85)], mat="hull", seg=20)
        cyl(0.09, 0.07, (0, 0, 0.88), mat="steel", seg=16, chamfer=0.012)
        cyl(0.05, 0.08, (0, 0, 0.89), mat="glow-amber", seg=12)
        # Warning plate: a bolt
        box((0.19, 0.02, 0.19), (0, -0.262, 0.42), mat="hull", bevel=0.006)
        prism([(0.02, 0.075), (-0.045, -0.012), (-0.005, -0.012), (-0.02, -0.075), (0.045, 0.015), (0.005, 0.015)], 0.02, (0, -0.268, 0.42), mat="glow-amber")
    return {}


def gong() -> dict:
    """Hangs from its top edge, 1.1 m across, and faces the player: the back of the street, +Z in the game."""
    c = -0.62
    with part("gong"):
        lathe([(0, 0.035), (0.16, 0.035), (0.20, 0.012), (0.40, 0.0), (0.46, -0.012), (0.50, -0.05), (0.52, -0.05), (0.52, -0.075), (0, -0.05)],
              (0, 0, c), (90, 0, 0), "steel", 40)
        ring(0.43, 0.014, (0, -0.012, c), (90, 0, 0), "glow-amber", 44)
        ring(0.215, 0.010, (0, -0.018, c), (90, 0, 0), "glow-magenta", 32)
        prism([(0.035, 0.125), (-0.075, -0.02), (-0.01, -0.02), (-0.035, -0.125), (0.075, 0.025), (0.01, 0.025)], 0.02, (0, -0.045, c), mat="glow-amber")
        for s in (-1, 1):
            tube([(s * 0.30, 0.03, c + 0.40), (s * 0.30, 0.03, 0)], 0.012, "dark", 6)
            cyl(0.026, 0.05, (s * 0.30, 0.02, c + 0.40), (90, 0, 0), "plate", 10)
    return {}


def lantern() -> dict:
    """Paper lantern that flies: ribs with light between them and two fans. Its center is at the origin."""
    with part("lantern"):
        ribs = 7
        for i in range(ribs):
            z = -0.21 + i * 0.07
            r = 0.225 * math.cos(z * 3.1) + 0.02
            ring(r, 0.012, (0, 0, z), mat="plate", seg=22, sides=5)
        profile = [(0.225 * math.cos(z * 3.1) + 0.012, z) for z in (-0.25 + 0.05 * i for i in range(11))]
        lathe([(0, -0.25), *profile, (0, 0.25)], mat="glow-magenta", seg=22, smooth=80)
        for s in (-1, 1):
            lathe([(0, 0), (0.15, 0), (0.165, 0.02), (0.165, 0.055), (0.12, 0.075), (0, 0.075)], (0, 0, s * 0.235), (0 if s > 0 else 180, 0, 0), "hull", 20)
            box((0.24, 0.05, 0.03), (s * 0.26, 0, 0.27), mat="plate", bevel=0.008)
            cyl(0.035, 0.09, (s * 0.38, 0, 0.29), mat="steel", seg=12, chamfer=0.008)
            ring(0.135, 0.013, (s * 0.38, 0, 0.33), mat="hull", seg=24)
            ring(0.121, 0.006, (s * 0.38, 0, 0.335), mat="glow-cyan", seg=24)
            for a in (20, 80, 140):
                box((0.24, 0.028, 0.008), (s * 0.38, 0, 0.335), (12, 0, a), "steel")
        cyl(0.02, 0.10, (0, 0, -0.35), mat="glow-amber", seg=10)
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
