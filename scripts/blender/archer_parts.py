"""The other archer of Volt Bow: a hooded robot made of scrap, as their friend sees them on the wall.

It looks to -Y (+Z in the game) and stands on the origin. Parts, all of them drawn in their place at rest:
  head     turns around the neck, with the hood
  torso    chest, belt, legs and cape; its pivot is on the floor
  upper    one upper arm, from the shoulder down; the game draws it twice
  fore     forearm and closed fist, from the elbow down; also twice
"""
import math

import bmesh
import hard_surface_kit as k
from hard_surface_kit import ball, box, capsule, curve, cyl, lathe, mirror_x, oval, part, prism, ring, shell, tube
from mathutils import Vector

NECK_Z = 1.50
EYE = (0, -0.095, 1.655)
UPPER_M = 0.29
FORE_M = 0.27
SIDE_X = (0, 90, 0)


def archer() -> None:
    with part("head", (0, 0, NECK_Z)):
        skull()
        hood()
    with part("torso", (0, 0, 0)):
        chest()
        belly()
        mirror_x(leg)
        skirt()
        cape()
    with part("upper", (0, 0, 0)):
        upper()
    with part("fore", (0, 0, -UPPER_M)):
        fore()


def cloth(rows, thick: float, mat: str = "cloth") -> None:
    """A piece of cloth from rows of points, with two sides."""
    bm = bmesh.new()
    grid = [[bm.verts.new(p) for p in row] for row in rows]
    for a, b in zip(grid, grid[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    k._add(bm, mat, None, 75)


# ---------------------------------------------------------------- head


def skull() -> None:
    oval((0.170, 0.200, 0.235), (0, -0.005, 1.650), mat="iron", round_up=0.75, round_side=0.85, seg=20)
    # Mask in plates, with one slit for the eyes
    prism([(-0.074, 0.070), (0.074, 0.070), (0.080, 0.022), (-0.080, 0.022)], 0.030, (0, -0.094, 1.650), (-8, 0, 0), "scrap", 0.004, 0.86)
    prism([(-0.078, -0.012), (0.078, -0.012), (0.052, -0.098), (0.020, -0.122), (-0.020, -0.122), (-0.052, -0.098)], 0.036, (0, -0.094, 1.650), (6, 0, 0), "scrap", 0.004, 0.72)
    box((0.152, 0.020, 0.036), (0, -0.092, 1.655), mat="dark")
    box((0.128, 0.014, 0.011), (0, -0.104, 1.656), mat="glow-white", bevel=0.003)
    mirror_x(lambda s: ball(0.0095, (s * 0.040, -0.108, 1.656), mat="glow-white", seg=10))
    for i in range(4):
        mirror_x(lambda s, i=i: box((0.020, 0.010, 0.004), (s * 0.022, -0.119 + i * 0.003, 1.600 - i * 0.011), (0, s * 14, 0), "dark"))
    mirror_x(lambda s: cyl(0.027, 0.018, (s * 0.088, -0.018, 1.640), SIDE_X, "gunmetal", 14, chamfer=0.003))
    mirror_x(lambda s: tube(curve((s * 0.060, -0.060, 1.560), (s * 0.075, -0.030, 1.510), (s * 0.045, 0.010, 1.470), 7), 0.009, "rubber", 7))
    capsule((0, 0.012, 1.440), (0, 0.004, 1.570), 0.045, 0.042, "gunmetal", 14)
    for z in (1.465, 1.485, 1.505):
        ring(0.045, 0.006, (0, 0.010, z), mat="dark", seg=16, sides=5)


def hood() -> None:
    """Open at the front, with a point at the back and folds that fall on the shoulders."""
    rows = []
    for j in range(11):
        t = j / 10
        row = []
        for i in range(25):
            a = math.radians(-128 + 256 * i / 24)  # 0 is the back
            fold = 0.007 * math.sin(a * 7 + j * 0.5) * t + 0.004 * math.sin(a * 13 + 1)
            if t < 0.62:  # around the head, from the crown down
                e = math.radians(84 - 100 * t / 0.62)
                r = 0.150 + 0.010 * math.sin(a * 3) + fold
                point = 0.045 * max(0, math.cos(a)) * math.exp(-((t - 0.24) / 0.16) ** 2)
                front = 0.030 * (1 - math.cos(a)) * 0.5 * (1 - t)
                x, y, z = math.sin(a) * math.cos(e) * r * 0.86, math.cos(a) * math.cos(e) * (r + point) - 0.006 - front, 1.660 + math.sin(e) * (r + point * 0.4) * 1.03
            else:  # and over the shoulders
                s = (t - 0.62) / 0.38
                wide, deep = 0.128 + 0.135 * s ** 0.8, 0.142 + 0.030 * s
                ragged = 0.022 * math.sin(i * 2.7) + 0.016 * math.sin(i * 5.3) if j == 10 else 0
                x, y, z = math.sin(a) * (wide + fold * 1.6), math.cos(a) * (deep + fold * 1.6) + 0.004, 1.616 - 0.200 * s + ragged - 0.018 * abs(math.sin(a)) * s
            row.append((x, y, z))
        rows.append(row)
    cloth(rows, 0.006)


# ---------------------------------------------------------------- body


def chest() -> None:
    oval((0.300, 0.200, 0.300), (0, 0.010, 1.315), mat="iron", round_up=0.7, round_side=0.7, taper=(1.16, 1.0), seg=20)
    mirror_x(lambda s: prism([(0.010, 0.105), (0.128, 0.085), (0.142, 0.005), (0.092, -0.092), (0.010, -0.070)] if s > 0 else [(-0.010, 0.105), (-0.010, -0.070), (-0.092, -0.092), (-0.142, 0.005), (-0.128, 0.085)],
                                0.034, (0, -0.098, 1.330), (-5, 0, 0), "scrap", 0.005, 0.90))
    cyl(0.030, 0.026, (0, -0.120, 1.268), (90, 0, 0), "gunmetal", 16, chamfer=0.004)
    cyl(0.018, 0.030, (0, -0.122, 1.268), (90, 0, 0), "glow-white", 14)
    # Strap of the quiver, and the quiver on the back
    tube([(0.130, -0.030, 1.440), (0.075, -0.118, 1.380), (0.000, -0.135, 1.285), (-0.090, -0.112, 1.180), (-0.140, -0.020, 1.120)], [0.017] * 5, "leather", 8, flat=0.35)
    lathe([(0, 0), (0.046, 0), (0.052, 0.05), (0.056, 0.36), (0.062, 0.375), (0.050, 0.375), (0.046, 0.34)], (0.075, 0.135, 1.120), (0, 18, 0), "leather", 14)
    for i in range(5):
        a = i * 1.26
        x, y = 0.198 + 0.022 * math.cos(a), 0.135 + 0.022 * math.sin(a)
        tube([(x - 0.05, y, 1.36), (x + 0.040, y, 1.600 + 0.012 * (i % 3))], 0.0042, "wood", 5)
        prism([(-0.013, 0), (0.013, 0), (0.010, 0.072), (0, 0.086), (-0.010, 0.072)], 0.002, (x + 0.020, y, 1.515), (0, 18, i * 40), ("feather", "feather-red", "feather-blue")[i % 3])
    mirror_x(shoulder)


def shoulder(s: int) -> None:
    ball(0.052, (s * 0.205, 0.008, 1.405), mat="gunmetal", seg=16)
    for i, (r, low) in enumerate(((0.098, -8), (0.086, -36))):
        shell([(-78, 66), (78, 66), (88, low), (-88, low)], r, 0.009, ("scrap", "iron")[i], (s * 0.205, 0.008, 1.392 - i * 0.012), (1, 1.05, 0.95), 16, (0, 0, s * 90))
    cyl(0.011, 0.012, (s * 0.302, 0.008, 1.405), SIDE_X, "brass", 8, chamfer=0.002)


def belly() -> None:
    for i in range(4):
        z = 1.165 - i * 0.042
        oval((0.215 - i * 0.008, 0.150, 0.050), (0, 0.012, z), mat=("gunmetal", "dark")[i % 2], round_up=0.6, round_side=0.8, seg=18)
    oval((0.250, 0.170, 0.110), (0, 0.010, 0.985), mat="iron", round_up=0.6, round_side=0.75, seg=18)
    ring(0.122, 0.021, (0, 0.010, 1.020), mat="leather", seg=26, sides=6, flat=1.5)
    box((0.056, 0.022, 0.046), (0, -0.116, 1.020), mat="brass", bevel=0.005)
    mirror_x(lambda s: box((0.062, 0.050, 0.072), (s * 0.125, -0.040, 0.985), (0, 0, s * -40), "leather", 0.010))


def leg(s: int) -> None:
    """One foot ahead of the other, like someone who shoots."""
    y = -0.085 * s
    hip, knee, ankle = Vector((s * 0.085, 0.010, 0.950)), Vector((s * 0.125, y * 0.75 - 0.025, 0.520)), Vector((s * 0.150, y + 0.030, 0.105))
    ball(0.058, hip, mat="gunmetal", seg=14)
    capsule(hip, knee, 0.050, 0.038, "gunmetal", 12)
    capsule(knee, ankle, 0.036, 0.028, "gunmetal", 12)
    turn = lambda a, b: tuple(math.degrees(v) for v in (b - a).to_track_quat("-Z", "Y").to_euler())
    oval((0.128, 0.135, 0.310), hip.lerp(knee, 0.50) + Vector((s * 0.008, -0.012, 0)), turn(hip, knee), "scrap", 0.55, 0.7, (1.15, 1.1), 16)
    oval((0.108, 0.118, 0.290), knee.lerp(ankle, 0.54) + Vector((0, 0.004, 0)), turn(knee, ankle), "scrap", 0.55, 0.7, (1.2, 1.25), 16)
    # Plates over the thigh and the shin, each with its ridge
    front = Vector((0, -0.066, 0))
    prism([(-0.040, 0.105), (0.040, 0.105), (0.048, 0.030), (0.030, -0.110), (-0.030, -0.110), (-0.048, 0.030)], 0.020, hip.lerp(knee, 0.46) + front, turn(hip, knee), "iron", 0.004, 0.86)
    prism([(-0.034, 0.120), (0.034, 0.120), (0.040, 0.050), (0.018, -0.120), (-0.018, -0.120), (-0.040, 0.050)], 0.022, knee.lerp(ankle, 0.52) + front * 0.90, turn(knee, ankle), "iron", 0.004, 0.70)
    for share, r in ((0.24, 0.066), (0.76, 0.055)):
        ring(r, 0.007, hip.lerp(knee, share) + Vector((s * 0.008, -0.010, 0)), turn(hip, knee), "leather", 18, 5, 1.7)
    ring(0.049, 0.006, knee.lerp(ankle, 0.84), turn(knee, ankle), "leather", 16, 5, 1.8)
    cyl(0.040, 0.100, knee, SIDE_X, "gunmetal", 16, chamfer=0.006)
    oval((0.080, 0.050, 0.090), knee + Vector((0, -0.045, 0.004)), mat="iron", round_up=0.6, round_side=0.6, seg=14)
    tube([knee.lerp(ankle, 0.12) + Vector((0, 0.062, 0)), ankle + Vector((0, 0.050, 0.02))], 0.010, "brushed", 7)
    prism([(-0.105, 0), (0.095, 0), (0.095, 0.050), (0.050, 0.088), (-0.020, 0.076), (-0.105, 0.036)], 0.092, ankle + Vector((0, -0.030, -0.105)), (0, 0, 90), "iron", 0.010)


def skirt() -> None:
    """Strips of cloth that hang from the belt."""
    for i in range(9):
        a = math.radians(-160 + 40 * i)
        out = Vector((math.sin(a) * 0.138, -math.cos(a) * 0.104 + 0.010, 1.005))
        side = Vector((math.cos(a), math.sin(a), 0))
        long = 0.300 + 0.075 * ((i * 5) % 3)
        rows = []
        for j in range(7):
            t = j / 6
            wide = 0.050 * (1 - 0.18 * t) + 0.004 * math.sin(i + j * 2)
            flare = Vector((math.sin(a), -math.cos(a), 0)) * (0.055 * t ** 0.8 + 0.010 * math.sin(j * 1.4 + i))
            rows.append([out + flare + side * wide * u + Vector((0, 0, -long * t - (0.030 * math.sin(i * 3 + u * 6) if j == 6 else 0))) for u in (-1, -0.4, 0.3, 1)])
        cloth(rows, 0.005, ("cloth", "leather")[i % 3 == 0])


def cape() -> None:
    """Torn, over the left side of the back: the quiver stays free."""
    rows = []
    for j in range(12):
        t = j / 11
        row = []
        for i in range(13):
            u = i / 12
            x = -0.235 - 0.055 * t + (0.300 + 0.050 * t) * u
            y = 0.130 + 0.085 * t + 0.020 * math.sin(u * 14 + t * 3) * (0.3 + t) - 0.060 * (2 * u - 1) ** 2 * (1 - t)
            torn = 0.060 * math.sin(i * 2.3) + 0.040 * math.sin(i * 5.1 + 1) if j == 11 else 0
            row.append((x, y, 1.440 - 0.780 * t + torn))
        rows.append(row)
    cloth(rows, 0.006)


# ---------------------------------------------------------------- arms, from the origin down


def upper() -> None:
    capsule((0, 0, 0), (0, 0, -UPPER_M), 0.036, 0.030, "gunmetal", 12)
    oval((0.092, 0.100, 0.170), (0, 0, -0.140), mat="scrap", round_up=0.55, round_side=0.7, taper=(1.12, 1.12), seg=16)
    for z in (-0.075, -0.205):
        ring(0.046, 0.006, (0, 0, z), mat="leather", seg=16, sides=5, flat=1.6)
    tube([(0.030, 0.034, -0.040), (0.040, 0.044, -0.150), (0.026, 0.036, -0.270)], 0.0065, "rubber", 6)


def fore() -> None:
    cyl(0.036, 0.076, (0, 0, -UPPER_M), SIDE_X, "gunmetal", 14, chamfer=0.005)
    wrist = -UPPER_M - FORE_M + 0.055
    capsule((0, 0, -UPPER_M), (0, 0, wrist), 0.031, 0.025, "gunmetal", 12)
    oval((0.088, 0.096, 0.185), (0, 0, -UPPER_M - 0.118), mat="iron", round_up=0.55, round_side=0.7, taper=(1.22, 1.22), seg=16)
    prism([(-0.030, 0.085), (0.030, 0.085), (0.036, 0.020), (0.022, -0.090), (-0.022, -0.090), (-0.036, 0.020)], 0.014, (0, -0.050, -UPPER_M - 0.112), (-4, 0, 0), "scrap", 0.004)
    for z in (-0.060, -0.165):
        ring(0.046 - (0.006 if z < -0.1 else 0), 0.007, (0, 0, -UPPER_M + z), mat="leather", seg=16, sides=5, flat=1.7)
    # A closed fist around something that crosses it from front to back
    palm = -UPPER_M - FORE_M
    oval((0.052, 0.090, 0.092), (0, 0.004, palm + 0.030), mat="leather", round_up=0.6, round_side=0.6, seg=14)
    for i in range(4):
        y = -0.033 + 0.023 * i
        tube([(0.024, y, palm + 0.010), (0.036, y, palm - 0.022), (0.014, y, palm - 0.044), (-0.014, y, palm - 0.032), (-0.020, y, palm - 0.006)], [0.0115, 0.0115, 0.0110, 0.0105, 0.0090], "gunmetal", 7)
        ball(0.0135, (0.034, y, palm - 0.018), mat="iron", seg=8)
    tube([(-0.020, -0.028, palm + 0.034), (-0.036, -0.036, palm + 0.006), (-0.022, -0.030, palm - 0.022)], [0.0125, 0.0120, 0.0095], "gunmetal", 7)


# ---------------------------------------------------------------- the bowl of the second player


def brazier() -> None:
    """Like the one that build_bow_yard.py bakes into the wall. The flame burns at the origin."""
    import random

    rng = random.Random(4)
    with part("brazier", (0, 0, 0)):
        lathe([(0, -0.16), (0.085, -0.16), (0.150, -0.115), (0.172, -0.055), (0.160, -0.053), (0.130, -0.10), (0, -0.115)], mat="iron", seg=22)
        for i in range(9):
            a = i * 40
            box((0.108, 0.010, 0.120 + 0.03 * ((i * 4) % 3)), (math.sin(math.radians(a)) * 0.176, -math.cos(math.radians(a)) * 0.176, -0.070), (24, rng.uniform(-5, 5), a), ("iron", "scrap", "iron")[i % 3], 0.003)
        for z in (-0.108, -0.095, -0.082):
            ring(0.180, 0.0075, (0, 0, z), mat="cord", seg=26, sides=5)
        for a in range(4):
            c, s = math.cos(a * 1.57 + 0.4), math.sin(a * 1.57 + 0.4)
            tube([(c * 0.18, s * 0.10, -0.275), (c * 0.135, s * 0.09, -0.20), (c * 0.15, s * 0.13, -0.10)], 0.011, "iron", 6)
        for i in range(8):
            a = i * 0.8 + rng.uniform(-0.2, 0.2)
            c, s = math.cos(a), math.sin(a)
            tube([(c * 0.17, s * 0.17, -0.055 + 0.01 * (i % 3)), (c * 0.05, s * 0.05, -0.045), (-c * 0.05, -s * 0.05, -0.02 + 0.01 * (i % 3))], [0.019, 0.020, 0.012], "wood", 7)
        lathe([(0, -0.030), (0.07, -0.038), (0.130, -0.056)], mat="glow-orange", seg=14)
        for i in range(24):
            a, far = i * 2.4, 0.026 * math.sqrt(i)
            ball(0.018, (math.cos(a) * far, math.sin(a) * far, -0.040 - far * 0.09), mat="dark", seg=6, scale=(1, rng.uniform(0.7, 1), 0.7))
