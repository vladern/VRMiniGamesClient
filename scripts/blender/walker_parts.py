"""The biggest raider of Volt Bow: an old war machine on six legs, with a cannon on its turning head.

It looks to -Y (+Z in the game) and stands on the height 0. Here every place is (side, ahead, up). Parts:
  body                cone of armor over a dark drum, with vents and cables
  eye                 the head with the big lens, the cannon and the antennas; it turns on the ring of the body
  tank, coolant       one canister of yellow light, that blows up, and one of blue light, that freezes it. The game places them
  thigh, shin, foot   one of each: the game copies them for the six legs. The side of the knee is behind
"""
import math

import hard_surface_kit as k
from dog_parts import ACROSS, AHEAD, at, bolts, lens, slab
from hard_surface_kit import box, capsule, cyl, lathe, part, prism, ring, tube

HIP = 0.95
THIGH, SHIN, ANKLE = 0.50, 0.92, 0.15
HIPS = [(side * x, ahead) for x, ahead in ((0.42, 0.40), (0.54, 0.0), (0.42, -0.40)) for side in (1, -1)]
NECK = 1.64
HEAD = 1.98
TANK = (0.0, 0.52, 1.32)
LEAN = 21  # degrees, of the cone


def walker() -> None:
    trunk()
    head()
    for name, glow in (("tank", "amber"), ("coolant", "blue")):
        canister(name, glow)
    leg()


def panel(turn: float, r: float, up: float, outline, mat: str, thick: float = 0.045, lean: float = LEAN, bevel: float = 0.010) -> None:
    """Plate of the cone that looks to `turn` degrees from ahead. The outline is (side, up) from its middle."""
    a = math.radians(turn)
    prism(outline, thick, at(math.sin(a) * r, math.cos(a) * r, up), (-lean, 0, turn), mat, bevel)


def on_panel(turn: float, r: float, up: float, x: float, z: float, out: float = 0.0, lean: float = LEAN) -> tuple:
    """A place on that plate."""
    a, b = math.radians(turn), math.radians(lean)
    far = r - z * math.sin(b) + out * math.cos(b)
    return at(math.sin(a) * far + math.cos(a) * x, math.cos(a) * far - math.sin(a) * x, up + z * math.cos(b) + out * math.sin(b))


def trunk() -> None:
    with part("body"):
        lathe([(0, 0.70), (0.30, 0.70), (0.44, 0.78), (0.52, 0.90), (0.52, 1.05), (0.44, 1.22), (0.30, 1.54), (0, 1.54)], mat="gunmetal", seg=24)
        lathe([(0, 0.60), (0.16, 0.60), (0.24, 0.66), (0.26, 0.74), (0, 0.74)], mat="iron", seg=20)
        ring(0.345, 0.030, (0, 0, 1.545), mat="copper", seg=36, sides=8, flat=0.7)
        lathe([(0, 1.55), (0.33, 1.55), (0.35, 1.575), (0.35, 1.605), (0.31, 1.625), (0.31, 1.655), (0, 1.655)], mat="iron", seg=36)
        for i in range(12):
            a = math.radians(30 * i)
            box((0.05, 0.035, 0.05), at(math.sin(a) * 0.345, math.cos(a) * 0.345, 1.588), (0, 0, 30 * i), "gunmetal", 0.006)
        skirt()
        cone()
        cables()
        for x, ahead in HIPS:
            # The joints come out from under the skirt
            far = math.hypot(x, ahead)
            capsule(at(x / far * 0.36, ahead / far * 0.36, 0.86), at(x, ahead, HIP), 0.085, 0.070, "gunmetal", 12)
            cyl(0.098, 0.150, at(x, ahead, HIP), AHEAD, "iron", 22, chamfer=0.012)
            for s in (-1, 1):
                ring(0.062, 0.008, at(x, ahead + s * 0.076, HIP), AHEAD, "brushed", 20, 6)
                cyl(0.030, 0.010, at(x, ahead + s * 0.078, HIP), AHEAD, "copper", 14, chamfer=0.003)


def skirt() -> None:
    """Lower ring of plates, open where the legs come out."""
    for turn in (22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5):
        wide = 0.205
        panel(turn, 0.565, 1.02, [(-wide, -0.10), (-wide * 0.72, -0.205), (wide * 0.72, -0.205), (wide, -0.10), (wide * 0.86, 0.125), (-wide * 0.86, 0.125)], "armor", 0.050, 14, 0.012)
        for x, z in ((-0.13, 0.08), (0.13, 0.08), (-0.12, -0.15), (0.12, -0.15)):
            cyl(0.013, 0.014, on_panel(turn, 0.565, 1.02, x, z, 0.028, 14), (90 - 14, 0, turn), "iron", 8, chamfer=0.003)


def cone() -> None:
    """Upper ring: plates of two shapes, two vents and the front, that leaves the cables in sight."""
    for turn in range(0, 360, 45):
        up, r = 1.335, 0.445
        if turn in (90, 270):
            panel(turn, r, up, [(-0.15, -0.20), (0.15, -0.20), (0.115, 0.19), (-0.115, 0.19)], "iron", 0.050)
            panel(turn, r + 0.012, up, [(-0.105, -0.155), (0.105, -0.155), (0.082, 0.145), (-0.082, 0.145)], "dark", 0.040, bevel=0.003)
            for i in range(6):
                z = -0.125 + 0.049 * i
                x, y, w = on_panel(turn, r, up, 0, z, 0.030)
                box((0.185 - 0.010 * i, 0.034, 0.010), (x, y, w), (24, 0, turn), "gunmetal", 0.002)
            continue
        wide = 0.172
        low = -0.05 if turn == 0 else -0.215
        cut = [(-wide, low - 0.02), (-wide * 0.60, low + (0.05 if turn == 0 else 0)), (wide * 0.60, low + (0.05 if turn == 0 else 0)), (wide, low - 0.02), (wide * 0.70, 0.195), (wide * 0.30, 0.205), (-wide * 0.30, 0.205), (-wide * 0.70, 0.195)]
        panel(turn, r, up, cut, "armor")
        # Second skin on some of them, a warning mark and bolts
        if turn in (0, 135, 180, 225):
            panel(turn, r + 0.026, up, [(-0.075, 0.02), (-0.045, -0.03), (0.045, -0.03), (0.075, 0.02), (0.060, 0.165), (-0.060, 0.165)], "armor", 0.018, bevel=0.005)
            panel(turn, r + 0.036, up, [(-0.045, 0.135), (0.045, 0.135), (0.043, 0.150), (-0.043, 0.150)], "wire-yellow", 0.004, bevel=0)
        for x, z in ((-0.095, 0.150), (0.095, 0.150), (-0.125, low + 0.06), (0.125, low + 0.06)):
            cyl(0.012, 0.014, on_panel(turn, r, up, x, z, 0.025), (90 - LEAN, 0, turn), "iron", 8, chamfer=0.003)


def cables() -> None:
    """Thick hoses that come out of the front and go under the body."""
    for i, x in enumerate((-0.095, -0.032, 0.034, 0.098)):
        big = i in (0, 3)
        r = 0.026 if big else 0.016
        line = [at(x, 0.44, 1.31), at(x * 1.1, 0.565, 1.21), at(x * 1.2, 0.640, 1.02), at(x * 1.1, 0.600, 0.83), at(x, 0.42, 0.72)]
        tube(line, r, "rubber" if big else "copper", 10)
        if big:
            for a, b in (((x, 0.455, 1.300), (x * 1.08, 0.545, 1.232)),):
                capsule(at(*a), at(*b), 0.037, 0.034, "copper", 14)
            for up, ahead in ((1.02, 0.640), (0.90, 0.625)):
                cyl(0.034, 0.024, at(x * 1.19, ahead, up), mat="brushed", seg=14, chamfer=0.004)
    for s in (-1, 1):
        for low in (0.70, 0.62):
            tube([at(s * 0.20, 0.30, 0.74), at(s * 0.30, 0.33, low - 0.02), at(s * 0.40, 0.18, low), at(s * 0.44, 0.05, 0.84)], 0.011, "rubber", 6)


def head() -> None:
    with part("eye", at(0, 0, NECK)):
        cyl(0.270, 0.085, at(0, 0, NECK + 0.045), mat="gunmetal", seg=28, chamfer=0.014)
        slab([(-0.34, 1.76), (-0.40, 1.90), (-0.38, 2.10), (-0.10, 2.20), (0.22, 2.15), (0.36, 2.02), (0.36, 1.84), (0.24, 1.72)], 0.380, "gunmetal", bevel=0.016)
        # The skull: a brow over the eye, cheeks and a chin
        slab([(-0.36, 2.105), (-0.34, 2.150), (-0.08, 2.255), (0.20, 2.220), (0.46, 2.150), (0.475, 2.115), (0.36, 2.100), (0.20, 2.150), (-0.10, 2.190)], 0.330, "armor", bevel=0.010)
        slab([(-0.20, 2.250), (-0.16, 2.278), (0.10, 2.268), (0.13, 2.235)], 0.150, "hull", bevel=0.006)
        box((0.070, 0.090, 0.075), at(0.02, 0.020, 2.300), (10, 0, 0), "gunmetal", 0.010)
        slab([(0.20, 1.735), (0.24, 1.800), (0.46, 1.830), (0.445, 1.785), (0.36, 1.725)], 0.270, "armor", bevel=0.009)
        for s in (-1, 1):
            slab([(-0.12, 1.80), (-0.10, 2.13), (0.20, 2.175), (0.435, 2.095), (0.440, 1.990), (0.385, 1.860), (0.20, 1.785)], 0.048, "armor", s * 0.200, 0.011)
            bolts([(s * 0.226, 0.375, 2.065), (s * 0.226, 0.345, 1.880), (s * 0.226, -0.060, 1.840), (s * 0.226, -0.050, 2.090)], 0.013)
            slab([(0.05, 1.86), (0.07, 1.98), (0.20, 1.98), (0.24, 1.90), (0.20, 1.86)], 0.010, "hull", s * 0.227, 0.002)
        # Pod behind, with its vent, and the fins
        for s in (-1, 1):
            slab([(-0.52, 1.86), (-0.55, 1.93), (-0.54, 2.08), (-0.46, 2.13), (-0.16, 2.11), (-0.12, 2.04), (-0.12, 1.88), (-0.18, 1.83), (-0.44, 1.83)], 0.120, "armor", s * 0.290, 0.013)
            box((0.090, 0.050, 0.170), at(s * 0.290, -0.545, 1.985), mat="iron", bevel=0.010)
            box((0.012, 0.170, 0.130), at(s * 0.352, -0.310, 1.975), mat="dark", bevel=0.004)
            for i in range(5):
                box((0.010, 0.022, 0.120), at(s * 0.358, -0.245 - 0.033 * i, 1.975), (0, 0, 22 * s), "gunmetal", 0.002)
            fin(s, 2.10, 0.30, 34)
            fin(s, 1.85, -0.22, -34)
        lens(0.375, 1.975, 0.150, "blue")
        for x, r, glow in ((-0.150, 0.038, "blue"), (0.150, 0.038, "red")):
            socket(x, 0.425, 1.830, r, glow)
        for x, r in ((-0.10, 0.045), (0.07, 0.038)):
            cyl(r, 0.300, at(x, -0.10, 1.735), ACROSS, "copper" if x < 0 else "iron", 16, chamfer=0.006)
        antennas()
        cannon()


def socket(x: float, ahead: float, up: float, r: float, glow: str) -> None:
    cyl(r, 0.070, at(x, ahead, up), AHEAD, "gunmetal", 18, chamfer=0.006)
    ring(r * 0.72, r * 0.16, at(x, ahead + 0.036, up), AHEAD, "brushed", 18, 6)
    cyl(r * 0.52, 0.012, at(x, ahead + 0.036, up), AHEAD, f"glow-{glow}", 14)


def fin(s: int, up: float, high: float, turn: float) -> None:
    """Blade of armor on the pod, that leans out and back."""
    outline = [(-0.42, up), (-0.24, up), (-0.36, up + high * 0.75), (-0.44, up + high * 0.98), (-0.50, up + high * 0.92)]
    prism([(-a, u - up) for a, u in outline], 0.022, at(s * 0.330, 0, up), (s * turn, 0, 90), "armor", 0.005)


def antennas() -> None:
    for x, ahead, high in ((-0.120, -0.20, 0.62), (-0.185, -0.27, 0.40)):
        cyl(0.030, 0.050, at(x, ahead, 2.195), mat="iron", seg=14, chamfer=0.006)
        capsule(at(x, ahead, 2.20), at(x, ahead - 0.012, 2.31), 0.015, 0.013, "copper", 10)
        tube([at(x, ahead - 0.010, 2.30), at(x, ahead - 0.050, 2.30 + high * 0.55), at(x, ahead - 0.110, 2.30 + high)], [0.0065, 0.0050, 0.0040], "dark", 6)
        cyl(0.0085, 0.050, at(x, ahead - 0.110, 2.30 + high), (8, 0, 0), "iron", 8)


def cannon() -> None:
    """On the left hand of the machine: a mount, coils and a barrel between two jaws."""
    x, up = 0.375, 1.975

    def shaft(profile, mat, seg=22):
        lathe([(r, a) for r, a in profile], at(x, 0, up), AHEAD, mat, seg)

    cyl(0.095, 0.180, at(0.265, 0.10, up), ACROSS, "iron", 22, chamfer=0.010)
    box((0.190, 0.340, 0.210), at(x, 0.120, up), mat="gunmetal", bevel=0.022)
    slab([(-0.06, 2.060), (-0.04, 2.105), (0.24, 2.105), (0.29, 2.060)], 0.170, "armor", x, 0.008)
    slab([(-0.03, 1.890), (0.02, 1.850), (0.22, 1.850), (0.28, 1.890)], 0.150, "iron", x, 0.008)
    shaft([(0, 0.28), (0.108, 0.28), (0.108, 0.33), (0.085, 0.345), (0.085, 0.42), (0.072, 0.43), (0.072, 0.98), (0, 0.98)], "iron")
    for i in range(3):
        ring(0.090, 0.011, at(x, 0.365 + 0.026 * i, up), AHEAD, "copper", 24, 6)
    for i in range(8):
        ring(0.082, 0.010, at(x, 0.51 + 0.026 * i, up), AHEAD, "copper", 22, 6)
    shaft([(0.080, 0.74), (0.080, 0.80), (0.074, 0.80), (0.074, 0.74), (0.080, 0.74)], "copper")
    shaft([(0.045, 0.96), (0.074, 0.96), (0.074, 1.045), (0.050, 1.050), (0.045, 1.02), (0, 0.985)], "gunmetal")
    cyl(0.043, 0.010, at(x, 0.992, up), AHEAD, "glow-orange", 18)
    for s in (-1, 1):
        slab([(0.30, up + s * 0.075), (0.32, up + s * 0.128), (0.80, up + s * 0.132), (0.84, up + s * 0.150), (1.02, up + s * 0.146), (1.06, up + s * 0.108), (1.04, up + s * 0.088), (0.44, up + s * 0.090)][::s], 0.090, "iron", x, 0.006)
        slab([(0.86, up + s * 0.149), (0.88, up + s * 0.160), (1.00, up + s * 0.157), (1.01, up + s * 0.145)][::s], 0.070, "copper", x, 0.003)
        for i in range(3):
            box((0.094, 0.012, 0.030), at(x, 0.60 + 0.032 * i, up + s * 0.110), (18 * s, 0, 0), "dark")
        tube([at(x + s * 0.05, -0.02, up - 0.09), at(x + s * 0.06, 0.10, up - 0.19), at(x + s * 0.03, 0.30, up - 0.20), at(x + s * 0.02, 0.40, up - 0.08)], 0.011, "copper" if s > 0 else "rubber", 6)
    # The sight on top
    slab([(0.02, 2.150), (0.03, 2.225), (0.20, 2.232), (0.215, 2.150)], 0.090, "armor", x, 0.008)
    box((0.050, 0.060, 0.070), at(x, 0.080, 2.125), mat="gunmetal", bevel=0.006)
    socket(x, 0.215, 2.190, 0.036, "cyan")


def canister(name: str, glow: str) -> None:
    """Leans as the cone does. The light is the middle; the hoses go back to the body."""
    side, ahead, up = TANK
    a = math.radians(LEAN)

    def on(along: float, x: float = 0.0, out: float = 0.0) -> tuple:
        return at(side + x, ahead - along * math.sin(a) + out * math.cos(a), up + along * math.cos(a) + out * math.sin(a))

    turn = (-LEAN, 0, 0)
    with part(name, at(*TANK)):
        cyl(0.060, 0.190, on(0), turn, f"glow-{glow}", 20)
        for s in (-1, 1):
            lathe([(0, -0.028), (0.072, -0.028), (0.072, 0.012), (0.052, 0.038), (0, 0.038)], on(s * 0.118), (-LEAN + (0 if s > 0 else 180), 0, 0), "iron", 20)
            cyl(0.026, 0.040, on(s * 0.166), turn, "copper", 14, chamfer=0.004)
            ring(0.066, 0.009, on(s * 0.052), turn, "brushed", 22, 6, flat=1.5)
            box((0.030, 0.095, 0.030), on(s * 0.052, 0, -0.080), turn, "gunmetal", 0.004)
            tube([on(s * 0.170), on(s * 0.215, 0.012, 0.0), on(s * 0.220, 0.060, -0.02), on(s * 0.150, 0.092, -0.040), on(s * 0.060, 0.098, -0.075)], 0.017, "rubber", 8)


def leg() -> None:
    x, y = HIPS[0]

    def plate(outline, wide, mat, bevel=0.008, side=0.0):
        """(ahead, up from the joint). The knee bends to behind."""
        slab([(y + a, HIP + u) for a, u in outline], wide, mat, x + side, bevel)

    with part("thigh", at(x, y, HIP)):
        plate([(-0.045, 0.030), (0.045, 0.030), (0.040, -THIGH - 0.010), (-0.036, -THIGH - 0.010)], 0.085, "gunmetal")
        plate([(-0.080, -0.150), (0.030, -0.120), (0.062, -0.200), (0.055, -0.400), (0.010, -0.440), (-0.078, -0.425), (-0.098, -0.300)], 0.130, "armor", 0.013)
        for s in (-1, 1):
            plate([(-0.060, -0.200), (0.020, -0.180), (0.020, -0.300), (-0.060, -0.300)], 0.006, "carbon", 0.001, s * 0.066)
            bolts([(x + s * 0.066, y - 0.055, HIP - 0.375), (x + s * 0.066, y + 0.020, HIP - 0.375)], 0.011)
            tube([at(x + s * 0.026, y + 0.050, HIP - 0.02), at(x + s * 0.030, y + 0.085, HIP - 0.15), at(x + s * 0.030, y + 0.085, HIP - 0.34), at(x + s * 0.026, y + 0.045, HIP - 0.47)], 0.013, "rubber", 6)
        cyl(0.075, 0.150, at(x, y, HIP - THIGH), ACROSS, "iron", 22, chamfer=0.010)
        for s in (-1, 1):
            ring(0.048, 0.007, at(x + s * 0.076, y, HIP - THIGH), ACROSS, "brushed", 18, 6)
    with part("shin", at(x, y, HIP)):
        for s in (-1, 1):
            plate([(-0.050, 0.045), (0.040, 0.045), (0.060, -0.140), (0.044, -0.50), (0.032, -SHIN), (-0.030, -SHIN), (-0.040, -0.50), (-0.055, -0.150)], 0.020, "gunmetal", 0.004, s * 0.040)
        # Kneecap, long shield and a cuff over the ankle
        plate([(-0.120, 0.120), (-0.062, 0.150), (-0.040, 0.060), (-0.055, -0.110), (-0.085, -0.190), (-0.122, -0.140), (-0.142, 0.020)], 0.135, "armor", 0.013)
        plate([(-0.110, -0.215), (-0.050, -0.205), (0.000, -0.260), (-0.008, -0.560), (-0.040, -0.640), (-0.088, -0.620), (-0.112, -0.440)], 0.118, "armor", 0.012)
        plate([(-0.080, -0.670), (0.045, -0.665), (0.050, -0.770), (0.020, -0.820), (-0.050, -0.820), (-0.078, -0.770)], 0.112, "armor", 0.010)
        for s in (-1, 1):
            plate([(-0.088, -0.290), (-0.020, -0.290), (-0.026, -0.560), (-0.080, -0.560)], 0.006, "carbon", 0.001, s * 0.060)
            bolts([(x + s * 0.070, y - 0.095, HIP + 0.060), (x + s * 0.070, y - 0.095, HIP - 0.090), (x + s * 0.058, y - 0.015, HIP - 0.720)], 0.011)
        # The piston inside of the bend
        capsule(at(x, y + 0.085, HIP - 0.200), at(x, y + 0.078, HIP - 0.430), 0.030, 0.030, "copper", 14)
        capsule(at(x, y + 0.078, HIP - 0.430), at(x, y + 0.052, HIP - 0.690), 0.015, 0.015, "brushed", 10)
        cyl(0.028, 0.080, at(x, y + 0.075, HIP - 0.195), ACROSS, "iron", 12, chamfer=0.004)
        cyl(0.060, 0.120, at(x, y, HIP - SHIN), ACROSS, "iron", 20, chamfer=0.009)
        cyl(0.030, 0.128, at(x, y, HIP - SHIN), ACROSS, "copper", 14, chamfer=0.004)
    with part("foot", at(x, y, ANKLE)):
        lathe([(0, 0.040), (0.072, 0.040), (0.082, 0.055), (0.074, 0.095), (0.045, 0.125), (0, 0.125)], at(x, y, 0), mat="iron", seg=8, smooth=20)
        for turn in (0, 120, 240):
            c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))

            def toe(out: float, up: float) -> tuple:
                return at(x + s * out, y + c * out, up)

            capsule(toe(0.060, 0.070), toe(0.128, 0.078), 0.030, 0.025, "gunmetal", 10)
            k.ball(0.029, toe(0.132, 0.076), mat="brushed", seg=12)
            tube([toe(0.130, 0.076), toe(0.185, 0.060), toe(0.222, 0.030), toe(0.240, 0.002)], [0.025, 0.022, 0.015, 0.003], "iron", 8)
