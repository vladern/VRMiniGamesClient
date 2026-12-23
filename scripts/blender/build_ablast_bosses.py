"""A-Blast heavies: `brute`, `warden` and `hive`, each cut into the parts that move in the game.

    blender -b -P scripts/blender/build_ablast_bosses.py -- [brute|warden|hive] [OUT_DIR]
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hard_surface_kit import MODELS, ball, box, curve, cyl, finish, lathe, mirror_x, part, prism, reset, ring, shell, tube  # noqa: E402


def side_name(side: int) -> str:
    return "r" if side > 0 else "l"


def horn(base, middle, tip, r: float) -> None:
    path = curve(base, middle, tip, 9)
    tube(path, [r * k for k in (1, 1, 0.92, 0.86, 0.76, 0.66, 0.5, 0.3, 0.06)], "horn", 12)
    for i, k in ((2, 0.96), (4, 0.82)):
        d = (path[i + 1] - path[i]) * 0.13
        tube([path[i] - d, path[i] + d], r * k + 0.003, "dark", 12)


def reactor(at, r: float, glow: str, core: str = "core") -> None:
    """Round socket in the chest with a glowing lens; the lens is its own part."""
    x, y, z = at
    lathe([(0, 0), (r * 1.25, 0), (r * 1.42, r * 0.25), (r * 1.3, r * 0.55), (r * 1.02, r * 0.62), (r * 0.95, r * 0.3), (0, r * 0.3)],
          at, (90, 0, 0), "steel", 24)
    for i in range(8):
        a = math.radians(i * 45 + 22.5)
        box((r * 0.26, r * 0.4, r * 0.26), (x + math.cos(a) * r * 1.3, y - r * 0.3, z + math.sin(a) * r * 1.3), (0, -i * 45 - 22.5, 0), "hull", r * 0.05)
    with part(core, (x, y - r * 0.35, z), "body"):
        lathe([(r * 0.93, 0), (r * 0.8, r * 0.28), (r * 0.45, r * 0.46), (0, r * 0.52)], (x, y - r * 0.3, z), (90, 0, 0), glow, 20)
        ring(r * 0.62, r * 0.05, (x, y - r * 0.68, z), (90, 0, 0), "dark", 20)
        ring(r * 0.97, r * 0.07, (x, y - r * 0.5, z), (90, 0, 0), "glow-white", 24)


# ---------------------------------------------------------------- brute

def brute() -> dict:
    empties: dict = {}
    r = 0.31
    with part("body"):
        ball(r * 0.94, (0, 0, 0.0), mat="dark", seg=28, scale=(1.05, 0.95, 1.05))
        kw = {"scale": (1.08, 0.98, 1.08)}
        # Heavy brow over two slits
        shell([(-52, 30), (-10, 13), (0, 10), (10, 13), (52, 30), (56, 48), (20, 54), (-20, 54), (-56, 48)], r * 1.10, 0.06, "plate", **kw)
        shell([(-8, 12), (8, 12), (12, 56), (-12, 56)], r * 1.16, 0.06, "steel", **kw)
        shell([(-54, 0), (54, 0), (54, 28), (-54, 28)], r * 0.97, 0.02, "visor", **kw)
        shell([(-40, -4), (-14, 4), (14, 4), (40, -4), (30, -13), (-30, -13)], r * 1.07, 0.05, "steel", **kw)
        for a in (-24, -12, 12, 24):
            shell([(a - 3.5, -4), (a + 3.5, -4), (a + 3.5, -11), (a - 3.5, -11)], r * 1.09, 0.03, "dark", **kw)
        shell([(-54, -12), (-36, -14), (-30, -42), (-60, -60), (-88, -40), (-84, -8)], r * 1.05, 0.05, "hull", **kw)
        shell([(54, -12), (36, -14), (30, -42), (60, -60), (88, -40), (84, -8)], r * 1.05, 0.05, "hull", **kw)
        shell([(-26, -58), (26, -58), (40, -80), (-40, -80)], r * 1.06, 0.05, "plate", **kw)
        shell([(-20, 58), (20, 58), (60, 78), (-60, 78)], r * 1.04, 0.04, "hull", **kw)
        shell([(-3, 60), (3, 60), (8, 76), (-8, 76)], r * 1.07, 0.03, "glow-orange", **kw)
        reactor((0, -r * 0.90, -r * 0.52), 0.088, "glow-magenta")

        def half(s: int) -> None:
            shell([(s * 62, 34), (s * 62, -4), (s * 176, -4), (s * 176, 54), (s * 70, 60)], r * 1.04, 0.045, "hull", **kw)
            shell([(s * 90, -10), (s * 176, -10), (s * 176, -62), (s * 92, -56)], r * 1.04, 0.045, "plate", **kw)
            shell([(s * 100, 14), (s * 150, 14), (s * 150, 20), (s * 100, 20)], r * 1.07, 0.03, "glow-magenta", **kw)
            lathe([(0, -0.02), (0.07, -0.02), (0.075, 0.015), (0.055, 0.035), (0, 0.035)], (s * 0.16, -0.10, 0.275), (20, s * 30, 0), "steel", 18)
            horn((s * 0.165, -0.105, 0.285), (s * 0.285, -0.16, 0.38), (s * 0.23, -0.21, 0.50), 0.052)
            # Shoulder joint and hip skirt
            cyl(0.085, 0.10, (s * 0.35, 0.02, 0.05), (0, 90, 0), "steel", 20, chamfer=0.015)
            box((0.12, 0.20, 0.10), (s * 0.13, 0.02, -0.33), (0, s * 12, 0), "hull", 0.02, taper=(1.2, 1.1))
            box((0.07, 0.02, 0.02), (s * 0.13, -0.095, -0.33), (0, s * 12, 0), "glow-orange", 0.004)

        mirror_x(half)
        # Exhausts on the back and thrusters underneath
        for x in (-0.12, 0, 0.12):
            lathe([(0, 0), (0.045, 0), (0.05, 0.07), (0.042, 0.10), (0.036, 0.10), (0.03, 0.05), (0, 0.05)], (x, 0.27, 0.16 - abs(x) * 0.5), (-50, 0, 0), "steel", 14)
        lathe([(0, 0.0), (0.09, 0.0), (0.115, -0.06), (0.10, -0.10), (0.085, -0.10), (0.07, -0.05), (0, -0.05)], (0, 0.05, -0.33), mat="steel", seg=20)
        cyl(0.07, 0.01, (0, 0.05, -0.385), mat="glow-amber", seg=18)
    empties["nozzle_c"] = ("body", (0, 0.05, -0.44))

    def limbs(s: int) -> None:
        n = side_name(s)
        with part(f"eye_{n}", (s * 0.12, -0.29, 0.08)):
            shell([(s * 7, 7), (s * 12, 2), (s * 36, 5), (s * 44, 20)], r * 1.02, 0.02, "glow-orange", scale=(1.08, 0.98, 1.08), step=9)
        with part(f"fin_{n}", (s * 0.14, 0.20, 0.22)):
            prism([(0, 0), (s * 0.09, 0.02), (s * 0.20, 0.26), (s * 0.13, 0.28)], 0.035, (s * 0.14, 0.20, 0.20), (-24, 0, 0), "hull", 0.007)
            prism([(s * 0.135, 0.285), (s * 0.205, 0.265), (s * 0.215, 0.305)], 0.028, (s * 0.14, 0.20, 0.20), (-24, 0, 0), "glow-magenta")
        shoulder = (s * 0.40, 0.02, 0.05)
        elbow = (s * 0.475, -0.03, -0.13)
        with part(f"arm_{n}", shoulder):
            ball(0.085, shoulder, mat="dark", seg=18)
            shell([(s * 10, -14), (s * 170, -14), (s * 160, 60), (s * 90, 80), (s * 20, 60)], 0.135, 0.035, "plate", shoulder, step=20)
            shell([(s * 40, -2), (s * 140, -2), (s * 140, 6), (s * 40, 6)], 0.142, 0.03, "glow-magenta", shoulder, step=20)
            tube([shoulder, elbow], [0.052, 0.045], "steel", 14)
            ball(0.06, elbow, mat="steel", seg=16)
            # Forearm cannon that points forward
            cx, cy, cz = elbow
            cyl(0.082, 0.20, (cx, cy - 0.06, cz), (90, 0, 0), "hull", 20, chamfer=0.02)
            box((0.19, 0.13, 0.055), (cx, cy - 0.05, cz + 0.065), (0, 0, 0), "plate", 0.014)
            box((0.012, 0.10, 0.03), (cx + s * 0.086, cy - 0.05, cz), (0, 0, 0), "glow-orange", 0.003)
            ring(0.076, 0.012, (cx, cy - 0.165, cz), (90, 0, 0), "steel", 24)
        with part(f"barrel_{n}", (elbow[0], elbow[1] - 0.17, elbow[2]), f"arm_{n}"):
            cx, cy, cz = elbow
            for i in range(3):
                a = math.radians(i * 120 + 90)
                x, z = cx + math.cos(a) * 0.036, cz + math.sin(a) * 0.036
                cyl(0.024, 0.16, (x, cy - 0.235, z), (90, 0, 0), "steel", 12, chamfer=0.005)
                cyl(0.017, 0.01, (x, cy - 0.316, z), (90, 0, 0), "glow-amber", 10)
            cyl(0.066, 0.022, (cx, cy - 0.27, cz), (90, 0, 0), "hull", 20, chamfer=0.005)
        empties[f"muzzle_{n}"] = (f"barrel_{n}", (elbow[0], elbow[1] - 0.33, elbow[2]))

    mirror_x(limbs)
    return empties


# ---------------------------------------------------------------- warden

def warden() -> dict:
    empties: dict = {}
    with part("body", (0, 0, 0.0)):
        # Chest: wedge with thick breastplates
        box((0.34, 0.22, 0.20), (0, 0.01, 0.17), mat="dark", bevel=0.03, taper=(1.25, 1.1))
        box((0.20, 0.17, 0.14), (0, 0.01, 0.02), mat="dark", bevel=0.02, taper=(1.3, 1.1))
        for z in (0.055, 0.02, -0.015):
            box((0.17, 0.19, 0.026), (0, 0, z), mat="steel", bevel=0.007)
        box((0.36, 0.13, 0.07), (0, 0.06, 0.315), (8, 0, 0), "hull", 0.02)

        def half(s: int) -> None:
            prism([(s * 0.03, 0.02), (s * 0.03, 0.17), (s * 0.12, 0.20), (s * 0.23, 0.17), (s * 0.22, 0.05), (s * 0.12, -0.02)],
                  0.09, (0, -0.105, 0.12), (6, 0, s * 9), "plate", 0.014, 0.88)
            prism([(s * 0.10, 0.155), (s * 0.20, 0.135), (s * 0.20, 0.122), (s * 0.10, 0.14)], 0.02, (0, -0.156, 0.12), (6, 0, s * 9), "glow-violet")
            box((0.10, 0.12, 0.19), (s * 0.14, 0.12, 0.19), (12, 0, 0), "hull", 0.02)
            lathe([(0, 0), (0.045, 0), (0.055, 0.05), (0.045, 0.09), (0.038, 0.09), (0.03, 0.04), (0, 0.04)], (s * 0.12, 0.17, 0.27), (-35, 0, 0), "steel", 14)
            # Hips
            box((0.10, 0.17, 0.09), (s * 0.075, 0.01, -0.085), (0, s * 10, 0), "hull", 0.018, taper=(0.9, 1.0))

        mirror_x(half)
        prism([(-0.05, 0.0), (0.05, 0.0), (0.028, -0.12), (-0.028, -0.12)], 0.05, (0, -0.095, -0.04), (-4, 0, 0), "plate", 0.01)
        box((0.012, 0.012, 0.07), (0, -0.122, -0.095), mat="glow-violet", bevel=0.003)
        reactor((0, -0.125, 0.175), 0.058, "glow-violet")
    with part("head", (0, -0.02, 0.33), "body"):
        cyl(0.05, 0.05, (0, -0.02, 0.335), mat="steel", seg=16)
        c = (0, -0.035, 0.40)
        ball(0.076, c, mat="dark", seg=20)
        shell([(-58, 2), (-20, -4), (0, -10), (20, -4), (58, 2), (56, 24), (-56, 24)], 0.079, 0.01, "visor", c, step=14)
        shell([(-62, 24), (0, 10), (62, 24), (120, 20), (179, 20), (179, 84), (-179, 84), (-179, 20), (-120, 20)], 0.090, 0.018, "plate", c, step=18)
        shell([(-60, 0), (-18, -8), (0, -16), (18, -8), (60, 0), (60, -48), (-60, -48)], 0.090, 0.02, "hull", c, step=14)
        for s in (1, -1):
            shell([(s * 8, 3), (s * 12, 0), (s * 40, 8), (s * 42, 15)], 0.083, 0.012, "glow-orange", c, step=9)
            # Crest that opens in a V
            horn((s * 0.018, -0.115, 0.435), (s * 0.075, -0.13, 0.475), (s * 0.115, -0.10, 0.575), 0.019)
        box((0.045, 0.03, 0.045), (0, -0.112, 0.435), (0, 45, 0), "steel", 0.007)

    def limbs(s: int) -> None:
        n = side_name(s)
        shoulder, elbow, fist = (s * 0.265, 0.02, 0.26), (s * 0.375, 0.02, 0.09), (s * 0.385, -0.03, -0.10)
        with part(f"arm_{n}", shoulder, "body"):
            ball(0.075, shoulder, mat="dark", seg=18)
            c = (s * 0.31, 0.02, 0.275)
            shell([(s * 0, -18), (s * 178, -18), (s * 178, 66), (s * 90, 84), (s * 0, 66)], 0.142, 0.04, "plate", c, step=20)
            shell([(s * 6, -30), (s * 172, -30), (s * 172, -20), (s * 6, -20)], 0.146, 0.05, "steel", c, step=20)
            shell([(s * 34, 4), (s * 146, 4), (s * 146, 12), (s * 34, 12)], 0.150, 0.03, "glow-violet", c, step=20)
            shell([(s * 60, 30), (s * 120, 30), (s * 112, 58), (s * 68, 58)], 0.152, 0.03, "hull", c, step=20)
            tube([shoulder, elbow], [0.05, 0.042], "steel", 14)
        with part(f"forearm_{n}", elbow, f"arm_{n}"):
            ball(0.056, elbow, mat="steel", seg=16)
            tube([elbow, fist], [0.05, 0.075], "dark", 16)
            mid = [(a + b) / 2 for a, b in zip(elbow, fist)]
            lathe([(0.055, 0.09), (0.078, 0.07), (0.098, -0.03), (0.098, -0.08), (0.08, -0.10), (0, -0.10)], mid, (-14, s * -3, 0), "hull", 8)
            box((0.05, 0.15, 0.16), (mid[0] + s * 0.075, mid[1], mid[2]), (-14, s * -3, 0), "plate", 0.014)
            box((0.012, 0.03, 0.11), (mid[0] + s * 0.103, mid[1], mid[2]), (-14, s * -3, 0), "glow-violet", 0.003)
            # Cannon fist
            lathe([(0, 0), (0.085, 0), (0.09, -0.03), (0.075, -0.075), (0.055, -0.075), (0.045, -0.03), (0, -0.03)], fist, (-14, 0, 0), "steel", 18)
            cyl(0.045, 0.012, (fist[0], fist[1] - 0.008, fist[2] - 0.034), (-14, 0, 0), "glow-amber", 16)
            for i in range(4):
                a = math.radians(45 + 90 * i)
                box((0.022, 0.022, 0.06), (fist[0] + math.cos(a) * 0.076, fist[1] + math.sin(a) * 0.076 - 0.012, fist[2] - 0.055), (-14, 0, 45), "hull", 0.004)
        empties[f"muzzle_{n}"] = (f"forearm_{n}", (fist[0], fist[1] - 0.025, fist[2] - 0.09))
        hip, knee, ankle = (s * 0.095, 0.01, -0.12), (s * 0.135, -0.02, -0.27), (s * 0.145, 0.02, -0.42)
        with part(f"leg_{n}", hip, "body"):
            ball(0.055, hip, mat="steel", seg=16)
            tube([hip, knee], [0.055, 0.048], "dark", 14)
            box((0.105, 0.12, 0.13), (s * 0.12, -0.012, -0.19), (-10, s * -12, 0), "plate", 0.018, taper=(1.15, 1.1))
            box((0.012, 0.02, 0.08), (s * 0.176, -0.03, -0.185), (-10, s * -12, 0), "glow-violet", 0.003)
        with part(f"shin_{n}", knee, f"leg_{n}"):
            ball(0.05, knee, mat="steel", seg=16)
            box((0.07, 0.04, 0.07), (knee[0], knee[1] - 0.055, knee[2] + 0.005), (-10, 0, 0), "plate", 0.012)
            box((0.115, 0.13, 0.15), (s * 0.142, 0.0, -0.355), (14, 0, 0), "hull", 0.02, taper=(0.8, 0.8))
            box((0.13, 0.20, 0.05), (ankle[0], ankle[1] - 0.03, ankle[2] - 0.03), mat="plate", bevel=0.016, taper=(0.85, 0.8))
            box((0.06, 0.012, 0.012), (ankle[0], ankle[1] - 0.125, ankle[2] - 0.035), mat="glow-violet", bevel=0.003)
            cyl(0.04, 0.012, (ankle[0], ankle[1] - 0.0, ankle[2] - 0.057), mat="glow-amber", seg=14)
        empties[f"nozzle_{n}"] = (f"shin_{n}", (ankle[0], ankle[1], ankle[2] - 0.07))

    mirror_x(limbs)
    return empties


# ---------------------------------------------------------------- hive

def hex_cell(az: float, el: float, size: float, r: float, mat: str, loc, scale) -> None:
    k = 1 / max(0.35, math.cos(math.radians(el)))
    shell([(az + math.cos(math.radians(60 * i + 30)) * size * k, el + math.sin(math.radians(60 * i + 30)) * size) for i in range(6)],
          r, 0.02, mat, loc, scale)


def hive() -> dict:
    with part("body", (0, 0, 0)):
        # Thorax with a layered carapace
        c, k = (0, -0.05, 0.02), (1.0, 1.15, 0.72)
        ball(0.165, c, mat="dark", seg=24, scale=k)
        shell([(-70, 8), (70, 8), (100, 30), (60, 70), (-60, 70), (-100, 30)], 0.185, 0.035, "plate", c, k)
        shell([(-7, 14), (7, 14), (14, 78), (-14, 78)], 0.196, 0.03, "steel", c, k)
        for s in (1, -1):
            shell([(s * 76, 4), (s * 176, 4), (s * 176, 60), (s * 108, 34)], 0.180, 0.03, "hull", c, k)
            shell([(s * 30, 30), (s * 60, 26), (s * 56, 32), (s * 30, 37)], 0.192, 0.02, "glow-magenta", c, k)
        shell([(-160, -12), (160, -12), (160, -70), (-160, -70)], 0.170, 0.02, "hull", c, k, step=20)
    with part("head", (0, -0.21, 0.03), "body"):
        c, k = (0, -0.285, 0.035), (1.05, 1.1, 0.85)
        ball(0.088, c, mat="dark", seg=20, scale=k)
        shell([(-70, 26), (0, 14), (70, 26), (110, 30), (90, 76), (-90, 76), (-110, 30)], 0.101, 0.02, "plate", c, k, step=16)
        shell([(-44, -26), (44, -26), (36, -60), (-36, -60)], 0.100, 0.02, "steel", c, k, step=16)
        for s in (1, -1):
            for az, el, r in ((14, 2, 0.019), (34, 9, 0.022), (54, 4, 0.016), (20, -14, 0.012), (40, -10, 0.013)):
                a, e = math.radians(az * s), math.radians(el)
                p = (c[0] + math.sin(a) * math.cos(e) * 0.090 * k[0], c[1] - math.cos(a) * math.cos(e) * 0.090 * k[1], c[2] + math.sin(e) * 0.090 * k[2])
                ball(r, p, mat="glow-red", seg=12)
            horn((s * 0.055, -0.30, 0.095), (s * 0.12, -0.33, 0.15), (s * 0.085, -0.38, 0.235), 0.022)
    for s in (1, -1):
        with part(f"fang_{side_name(s)}", (s * 0.045, -0.35, -0.01), "head"):
            tube(curve((s * 0.045, -0.35, -0.005), (s * 0.075, -0.42, -0.04), (s * 0.02, -0.43, -0.115), 7), [0.02, 0.021, 0.019, 0.016, 0.012, 0.007, 0.002], "steel", 10)
    with part("abdomen", (0, 0.10, 0.05), "body"):
        c, k = (0, 0.29, 0.10), (1.0, 1.12, 0.92)
        cyl(0.06, 0.12, (0, 0.11, 0.055), (80, 0, 0), "steel", 16, chamfer=0.01)
        ball(0.205, c, mat="dark", seg=28, scale=k)
        # Honeycomb: glowing cells between armor ribs
        for az, el, size in ((-32, 34, 13), (0, 48, 13), (32, 34, 13), (-66, 24, 13), (66, 24, 13), (-100, 34, 13), (100, 34, 13), (-134, 24, 13),
                             (134, 24, 13), (-168, 36, 12), (168, 36, 12), (-84, -4, 12), (84, -4, 12), (-52, -4, 11), (52, -4, 11), (-118, -4, 12), (118, -4, 12), (-152, -4, 12), (152, -4, 12)):
            hex_cell(az, el, size, 0.222, "glow-orange", c, k)
            hex_cell(az, el, size * 0.55, 0.228, "glow-amber", c, k)
        for s in (1, -1):
            shell([(s * 14, 28), (s * 20, 28), (s * 22, 72), (s * 10, 66)], 0.236, 0.035, "plate", c, k)
            for az in (49, 83, 117, 151):
                shell([(s * (az - 3), 8), (s * (az + 3), 8), (s * (az + 5), 58), (s * (az - 5), 58)], 0.236, 0.035, "hull", c, k)
        shell([(-178, 62), (178, 62), (178, 86), (-178, 86)], 0.236, 0.03, "plate", c, k, step=20)
        shell([(-176, -20), (176, -20), (176, -64), (-176, -64)], 0.226, 0.03, "hull", c, k, step=20)
        lathe([(0, 0), (0.05, 0), (0.035, 0.06), (0.0, 0.12)], (0, 0.50, 0.08), (-95, 0, 0), "steel", 14)
    # Six legs, each with a thigh and a claw
    for s in (1, -1):
        for i, deg in enumerate((-38, 4, 44)):
            n = f"{side_name(s)}{i}"
            a = math.radians(deg)
            out = (s * math.cos(a), math.sin(a))
            hip = (s * 0.12, -0.05 + math.sin(a) * 0.12, 0.0)
            knee = (hip[0] + out[0] * 0.20, hip[1] + out[1] * 0.20, 0.15)
            foot = (hip[0] + out[0] * 0.40, hip[1] + out[1] * 0.40, -0.29)
            mid = tuple(k + (f - k) * 0.55 + (0.03 * o if j < 2 else 0) for j, (k, f, o) in enumerate(zip(knee, foot, (*out, 0))))
            with part(f"leg_{n}", hip, "body"):
                ball(0.045, hip, mat="steel", seg=14)
                tube([hip, tuple((h + k) / 2 + (0.02 if j == 2 else 0) for j, (h, k) in enumerate(zip(hip, knee))), knee], [0.032, 0.044, 0.030], "hull", 8)
                m = [h + (k - h) * 0.55 for h, k in zip(hip, knee)]
                box((0.13, 0.062, 0.03), (m[0], m[1], m[2] + 0.045), (0, -s * 36, s * deg), "plate", 0.008)
                box((0.05, 0.016, 0.012), (m[0], m[1], m[2] + 0.065), (0, -s * 36, s * deg), "glow-red", 0.003)
            with part(f"claw_{n}", knee, f"leg_{n}"):
                ball(0.040, knee, mat="steel", seg=14)
                tube([knee, mid], [0.030, 0.040], "hull", 8)
                tube([mid, foot], [0.034, 0.003], "steel", 8)
                ring(0.036, 0.009, mid, (0, s * 20, s * deg), "glow-red", 14)
    return {}


BUILDERS = {"brute": brute, "warden": warden, "hive": hive}


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for a in args if a in BUILDERS] or list(BUILDERS)
    folder = next((Path(a) for a in args if a not in BUILDERS), MODELS / "ablast")
    for name in names:
        reset()
        finish(folder / f"{name}.glb", 1024, empties=BUILDERS[name]())


main()
