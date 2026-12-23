"""The weakest raider of Volt Bow: a robot dog with a battering ram on its back.

It looks to -Y (+Z in the game) and stands on the height 0. Here every place is (side, ahead, up). Parts:
  body                trunk, white armor, tanks of light and the cradle of the ram
  eye                 the head; it turns around its neck to look at the player
  ram                 slides ahead to hit the gate
  thigh, shin, foot   one of each: the game copies them for the four legs, and every bone hangs from its joint
"""
import math

import hard_surface_kit as k
from bow_parts import spring
from hard_surface_kit import box, capsule, cyl, lathe, part, prism, ring, tube

HIP = 0.78
THIGH, SHIN, ANKLE = 0.38, 0.42, 0.075
HIPS = [(side * 0.255, ahead) for ahead in (0.27, -0.38) for side in (1, -1)]
NECK = (0.0, 0.37, 0.86)
RAM_UP = 1.235
ACROSS = (0, 90, 0)
AHEAD = (90, 0, 0)


def at(side: float, ahead: float, up: float) -> tuple:
    return (side, -ahead, up)


def slab(outline, wide: float, mat: str, side: float = 0.0, bevel: float = 0.010) -> None:
    """(ahead, up) points seen from the side, as wide as asked."""
    prism([(-a, u) for a, u in outline], wide, (side, 0, 0), (0, 0, 90), mat, bevel)


def bolts(places, r: float = 0.010) -> None:
    for place in places:
        cyl(r, 0.012, at(*place), ACROSS, "gunmetal", 8, chamfer=0.003)


def dog() -> None:
    trunk()
    head()
    ram()
    leg()


def trunk() -> None:
    with part("body"):
        slab([(-0.47, 0.72), (-0.51, 0.86), (-0.45, 0.965), (0.10, 0.985), (0.25, 0.965), (0.27, 0.74), (0.16, 0.665), (-0.36, 0.675)], 0.25, "gunmetal")
        slab([(-0.43, 0.815), (-0.475, 0.90), (-0.40, 0.985), (-0.10, 1.020), (-0.065, 0.860), (-0.13, 0.800)], 0.335, "armor")
        slab([(-0.045, 0.855), (-0.075, 1.015), (0.03, 1.075), (0.22, 1.045), (0.265, 0.960), (0.245, 0.820), (0.03, 0.800)], 0.350, "armor")
        slab([(-0.02, 1.050), (0.03, 1.084), (0.19, 1.060), (0.17, 1.030)], 0.180, "dark", bevel=0.004)
        slab([(-0.42, 0.965), (-0.40, 1.015), (-0.22, 1.035), (-0.20, 0.990)], 0.200, "gunmetal", bevel=0.006)
        cyl(0.125, 0.25, at(*NECK), mat="dark", seg=20, chamfer=0.012)
        box((0.20, 0.16, 0.16), at(0, 0.29, 0.86), mat="gunmetal", bevel=0.012)
        for s in (-1, 1):
            # Louvers of the shoulder, and a dark hatch under the armor
            for i in range(3):
                box((0.008, 0.050, 0.009), at(s * 0.1765, 0.075 - 0.012 * i, 1.000 - 0.024 * i), (12, 0, 0), "dark")
            box((0.020, 0.150, 0.075), at(s * 0.130, -0.05, 0.755), mat="hull", bevel=0.008)
            tank(s)
            for i, mat in enumerate(("wire-yellow", "wire-blue")):
                low = 0.690 - 0.022 * i
                tube([at(s * 0.135, 0.130, 0.800), at(s * 0.158, 0.075, low + 0.02), at(s * 0.160, -0.03, low - 0.012), at(s * 0.155, -0.14, low + 0.018), at(s * 0.135, -0.19, 0.800)], 0.0085, mat, 6)
            for hip_side, ahead in HIPS[::2]:
                cyl(0.078, 0.085, at(s * (hip_side - 0.075), ahead, HIP), ACROSS, "dark", 20, chamfer=0.010)
            bolts([(s * 0.176, 0.225, 0.985), (s * 0.176, 0.205, 0.850), (s * 0.176, 0.00, 0.860), (s * 0.169, -0.415, 0.900), (s * 0.169, -0.120, 0.850)])
            cradle(s)
        for ahead in (-0.235, 0.075):
            ring(0.090, 0.018, at(0, ahead, RAM_UP), AHEAD, "gunmetal", 20, 6)
        tube([at(-0.06, -0.435, 0.960), at(-0.06, -0.445, 1.045), at(0.06, -0.445, 1.045), at(0.06, -0.435, 0.960)], 0.010, "dark", 6)


def tank(s: int) -> None:
    """Tank of yellow light, tied to the flank."""
    x, up, middle = s * 0.188, 0.915, -0.265
    cyl(0.034, 0.150, at(x, middle, up), AHEAD, "glow-amber", 16)
    for d in (-1, 1):
        lathe([(0, -0.022), (0.041, -0.022), (0.041, 0.008), (0.030, 0.024), (0, 0.024)], at(x, middle + d * 0.088, up), (90 if d > 0 else -90, 0, 0), "gunmetal", 16)
        ring(0.0375, 0.0055, at(x, middle + d * 0.036, up), AHEAD, "leather", 16, 5)


def cradle(s: int) -> None:
    """Arms that hold the ram over the back."""
    slab([(-0.30, 0.990), (-0.300, 1.040), (-0.262, 1.245), (-0.208, 1.245), (-0.200, 1.040), (-0.185, 0.990)], 0.026, "gunmetal", s * 0.105, 0.005)
    slab([(0.020, 1.045), (0.045, 1.235), (0.100, 1.235), (0.130, 1.045)], 0.024, "gunmetal", s * 0.105, 0.005)
    for ahead, up, r in ((-0.235, RAM_UP, 0.034), (0.073, RAM_UP, 0.030), (-0.245, 1.020, 0.030)):
        cyl(r, 0.022, at(s * 0.122, ahead, up), ACROSS, "brushed", 14, chamfer=0.005)


def head() -> None:
    with part("eye", at(*NECK)):
        slab([(0.400, 0.690), (0.400, 1.000), (0.610, 1.000), (0.610, 0.690)], 0.290, "gunmetal")
        for s in (-1, 1):
            slab([(0.395, 0.680), (0.385, 0.960), (0.440, 1.040), (0.700, 1.015), (0.735, 0.975), (0.672, 0.925), (0.668, 0.690), (0.630, 0.645), (0.440, 0.645)], 0.038, "armor", s * 0.160, 0.008)
            # Eyes at the sides and a dark jaw
            box((0.040, 0.105, 0.150), at(s * 0.190, 0.500, 0.800), mat="hull", bevel=0.010)
            for up in (0.765, 0.835):
                cyl(0.024, 0.020, at(s * 0.216, 0.505, up), ACROSS, "gunmetal", 12, chamfer=0.004)
                cyl(0.011, 0.024, at(s * 0.216, 0.505, up), ACROSS, "glow-blue" if up > 0.8 else "visor", 10)
            bolts([(s * 0.180, 0.430, 0.985), (s * 0.180, 0.640, 0.985), (s * 0.180, 0.635, 0.680)])
        slab([(0.400, 1.005), (0.445, 1.052), (0.705, 1.030), (0.748, 0.982), (0.690, 0.985), (0.610, 1.000)], 0.300, "armor", bevel=0.008)
        slab([(0.440, 0.640), (0.440, 0.700), (0.668, 0.700), (0.662, 0.668), (0.630, 0.640)], 0.300, "armor", bevel=0.008)
        slab([(0.600, 0.700), (0.600, 0.985), (0.635, 0.985), (0.635, 0.700)], 0.270, "hull", bevel=0.004)
        lens(0.640, 0.885, 0.078, "blue")
        lens(0.640, 0.752, 0.034, "amber")
        for x, up in ((-0.105, 0.965), (0.105, 0.965), (-0.105, 0.722), (0.105, 0.722), (0.085, 0.770)):
            cyl(0.010, 0.012, at(x, 0.638, up), AHEAD, "gunmetal", 8, chamfer=0.003)
        for s in (-1, 1):
            tube([at(s * 0.07, 0.560, 0.650), at(s * 0.075, 0.540, 0.605), at(s * 0.05, 0.440, 0.610), at(s * 0.04, 0.400, 0.690)], 0.010, "rubber", 6)


def lens(ahead: float, up: float, r: float, glow: str) -> None:
    """Deep socket with a ring and a point of light."""
    seg = 28 if r > 0.05 else 16
    lathe([(r * 1.12, -0.012), (r * 1.12, r * 0.22), (r * 1.00, r * 0.36), (r * 0.84, r * 0.36), (r * 0.76, r * 0.14), (0, r * 0.14)], at(0, ahead, up), AHEAD, "gunmetal", seg)
    ring(r * 0.62, r * 0.075, at(0, ahead + r * 0.18, up), AHEAD, f"glow-{glow}", seg, 6)
    lathe([(r * 0.46, 0), (r * 0.34, r * 0.16), (0, r * 0.22)], at(0, ahead + r * 0.14, up), AHEAD, f"glow-{glow}", seg // 2, smooth=60)


def ram() -> None:
    with part("ram", at(0, 0, RAM_UP)):
        def shaft(profile, mat, seg=20):
            """(radius, ahead) points."""
            lathe([(r, a) for r, a in profile], at(0, 0, RAM_UP), AHEAD, mat, seg)

        shaft([(0, -0.375), (0.060, -0.375), (0.078, -0.355), (0.078, -0.300), (0.070, -0.290), (0.070, 0.180), (0.082, 0.190), (0.082, 0.235), (0.060, 0.245), (0, 0.245)], "iron")
        shaft([(0.050, 0.235), (0.050, 0.420), (0, 0.420)], "brushed")
        shaft([(0.092, 0.270), (0.092, 0.300), (0.052, 0.300), (0.052, 0.270), (0.092, 0.270)], "gunmetal")
        # Head: eight worn faces with slots
        turn = math.radians(22.5)
        profile = [(0, 0.385), (0.095, 0.385), (0.160, 0.445), (0.160, 0.610), (0.118, 0.685), (0, 0.685)]
        lathe(profile, at(0, 0, RAM_UP), (90, math.degrees(turn), 0), "iron", 8, smooth=20)
        for i in range(4):
            a = math.pi / 2 * i
            c, s = math.cos(a), math.sin(a)
            box((0.056 if c == 0 or abs(c) < 0.5 else 0.012, 0.115, 0.056 if abs(s) < 0.5 else 0.012), at(c * 0.146, 0.530, RAM_UP + s * 0.146), mat="dark")
            b = a + math.pi / 4
            cyl(0.013, 0.014, at(math.cos(b) * 0.070, 0.687, RAM_UP + math.sin(b) * 0.070), AHEAD, "gunmetal", 8, chamfer=0.003)
        box((0.150, 0.010, 0.036), at(0, 0.682, RAM_UP), mat="dark")
        # Pistons over and under it
        for s in (-1, 1):
            up = RAM_UP + s * 0.108
            capsule(at(0, -0.150, up), at(0, 0.110, up), 0.026, 0.026, "gunmetal", 12)
            capsule(at(0, 0.110, up), at(0, 0.285, up), 0.013, 0.013, "brushed", 8)
            box((0.030, 0.035, 0.050), at(0, 0.285, RAM_UP + s * 0.092), mat="gunmetal", bevel=0.006)
            box((0.030, 0.040, 0.050), at(0, -0.160, RAM_UP + s * 0.088), mat="gunmetal", bevel=0.006)
            ring(0.0265, 0.004, at(0, 0.070, up), AHEAD, "wire-yellow", 12, 5)
            spring(at(s * 0.078, 0.095, RAM_UP), at(s * 0.078, 0.280, RAM_UP), 0.013, 5)


def leg() -> None:
    x, y = HIPS[0]
    with part("thigh", at(x, y, HIP)):
        def near(outline, wide, mat, bevel=0.008, side=0.0):
            slab([(y + a, HIP + u) for a, u in outline], wide, mat, x + side, bevel)

        near([(-0.060, 0.075), (0.050, 0.085), (0.092, 0.020), (0.075, -0.110), (0.040, -0.250), (-0.050, -0.250), (-0.075, -0.130), (-0.095, 0.010)], 0.098, "armor", 0.012)
        near([(-0.040, -0.200), (0.036, -0.200), (0.032, -THIGH - 0.010), (-0.030, -THIGH - 0.010)], 0.062, "gunmetal")
        for s in (-1, 1):
            near([(-0.045, -0.075), (0.045, -0.055), (0.030, -0.180), (-0.040, -0.180)], 0.006, "dark", 0.001, s * 0.0485)
            for i in range(3):
                box((0.006, 0.062, 0.008), at(x + s * 0.0525, y - 0.002, HIP - 0.092 - 0.028 * i), (8, 0, 0), "gunmetal")
            cyl(0.034, 0.012, at(x + s * 0.052, y, HIP), ACROSS, "gunmetal", 16, chamfer=0.004)
            bolts([(x + s * 0.050, y - 0.050, HIP + 0.050), (x + s * 0.050, y + 0.055, HIP + 0.045)], 0.008)
        cyl(0.040, 0.092, at(x, y, HIP - THIGH), ACROSS, "brushed", 18, chamfer=0.007)
    with part("shin", at(x, y, HIP)):
        def far(outline, wide, mat, bevel=0.005, side=0.0):
            slab([(y + a, HIP + u) for a, u in outline], wide, mat, x + side, bevel)

        for s in (-1, 1):
            far([(-0.032, 0.020), (0.030, 0.020), (0.044, -0.100), (0.030, -0.290), (0.024, -SHIN), (-0.022, -SHIN), (-0.028, -0.280), (-0.036, -0.110)], 0.015, "gunmetal", 0.003, s * 0.025)
        far([(0.020, -0.050), (0.052, -0.080), (0.050, -0.200), (0.036, -0.320), (0.014, -0.320), (0.022, -0.180)], 0.058, "armor", 0.006)
        for i, mat in enumerate(("wire-blue", "wire-yellow")):
            d = -0.008 + 0.016 * i
            tube([at(x + d, y - 0.010, HIP - 0.010), at(x + d, y - 0.016, HIP - 0.120), at(x + d, y - 0.006, HIP - 0.230), at(x + d, y, HIP - 0.330)], 0.0075, mat, 6)
        cyl(0.031, 0.074, at(x, y, HIP - SHIN), ACROSS, "brushed", 16, chamfer=0.006)
    with part("foot", at(x, y, ANKLE)):
        box((0.066, 0.075, 0.042), at(x, y + 0.018, 0.052), (-18, 0, 0), "gunmetal", 0.008)
        for turn in (-22, 0, 22):
            c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
            root = x + s * 0.06

            def toe(out: float, up: float) -> tuple:
                return at(root + s * out, y + 0.028 + c * out, up)

            capsule(toe(0, 0.050), toe(0.052, 0.040), 0.0165, 0.0150, "gunmetal", 8)
            tube([toe(0.050, 0.042), toe(0.082, 0.032), toe(0.106, 0.004)], [0.0145, 0.0110, 0.0015], "steel", 7)
