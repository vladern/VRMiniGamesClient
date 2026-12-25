"""The bow of Volt Bow: a compound bow that someone built from wood, cord and pieces of machines.

It shoots to +Y (-Z in the game) and its grip is at the origin. Parts:
  riser                 what doesn't move: grip, white frame, carbon plates, springs and sight
  limb_t, limb_b        wood and white arms; they bend around their joints
  wheel_t, wheel_b      turn around X while the string unwinds
  charm_0 ... charm_3   feathers and beads; each one hangs along -Z from its pivot
Marks: `tip_*` for the string, `wind_*` and `end_*` for the two ends of each crossed cable.
"""
import math

import bmesh
import hard_surface_kit as k
from hard_surface_kit import ball, box, capsule, curve, cyl, lathe, part, prism, ring, sides_of, tube
from mathutils import Vector

# The arrow lies right over the fist and close to the middle of the bow.
ARROW_Z = 0.06
MIDDLE_Z = 0.02
STRING_Y = -0.186
WHEEL_R = 0.052
JOINT = (0.052, 0.242)
AXLE = (STRING_Y + WHEEL_R, 0.560)
END = (-0.020, 0.735)
SIDE_X = (0, 90, 0)


def bow() -> dict:
    riser()
    marks = {}
    for s, name in ((1, "t"), (-1, "b")):
        limb(s, name)
        wheel(s, name)
        marks[f"tip_{name}"] = (f"limb_{name}", at(s, STRING_Y, AXLE[1]))
        marks[f"wind_{name}"] = (f"limb_{name}", at(s, AXLE[0] + WHEEL_R * 0.72, AXLE[1] - 0.012, 0.0155))
        marks[f"end_{name}"] = (f"limb_{name}", at(s, AXLE[0], AXLE[1] - 0.010, 0.0215))
    charms()
    return marks


def at(s: int, y: float, z: float, x: float = 0.0) -> tuple:
    """`z` counts from the middle of the bow, to the upper (s = 1) or the lower half."""
    return (x, y, MIDDLE_Z + s * z)


# ---------------------------------------------------------------- pieces


def blade(path, widths, thick: float, x: float, mat: str, bevel: float = 0.0012) -> None:
    """Flat plate that follows (y, z) points, seen from the side of the bow."""
    points = [Vector((0, y, z)) for y, z in path]
    left, right = [], []
    for i, p in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        out = Vector((0, -way.z, way.y)) * widths[i] / 2
        left.append(p + out)
        right.append(p - out)
    prism([(p.y, p.z) for p in left + right[::-1]], thick, (x, 0, 0), (0, 0, 90), mat, bevel)


def bar(a, b, wide: float, thick: float, x: float, mat: str, bevel: float = 0.0012) -> None:
    blade([a, b], [wide, wide], thick, x, mat, bevel)


def bolt(where, r: float = 0.0042, long: float = 0.004, mat: str = "brass") -> None:
    """Head of a bolt that looks to the side."""
    cyl(r, long, where, SIDE_X, mat, 10, chamfer=0.0009)
    cyl(r * 0.45, long + 0.0012, where, SIDE_X, "dark", 6)


def roller(where, r: float, long: float) -> None:
    """Brass drum with grooves between two washers, across the bow."""
    h = long / 2
    lathe([(0, -h), (r, -h), (r, -h * 0.72), (r * 0.80, -h * 0.60), (r * 0.80, -h * 0.12), (r * 0.92, 0), (r * 0.80, h * 0.12), (r * 0.80, h * 0.60), (r, h * 0.72), (r, h), (0, h)], where, SIDE_X, "brass", 16)
    cyl(r * 0.62, long + 0.007, where, SIDE_X, "gunmetal", 12, chamfer=0.0012)
    cyl(r * 0.28, long + 0.009, where, SIDE_X, "brushed", 8)


def spring(a, b, r: float, turns: int = 9) -> None:
    a, b = Vector(a), Vector(b)
    way = (b - a).normalized()
    side = way.cross(Vector((1, 0, 0))).normalized()
    up = way.cross(side)
    n = turns * 8
    coil = [a.lerp(b, 0.14 + 0.72 * i / n) + (side * math.cos(2 * math.pi * i / 8) + up * math.sin(2 * math.pi * i / 8)) * r for i in range(n + 1)]
    tube(coil, 0.00115, "brushed", 4)
    for p, q in ((a, a.lerp(b, 0.16)), (b, b.lerp(a, 0.16))):
        tube([p, q], 0.0014, "brushed", 6)


def bead(where, r: float, mat: str) -> None:
    ball(r, where, mat=mat, seg=10, scale=(1, 1, 0.86))


def binding(path, start: float, end: float, r: float, mat: str, out: float = 0.0, flat: float = 1.0) -> None:
    """Cord wound tight around a tube with the same path and `flat`, from one share of its length to another.

    `out` moves it to the front, over a plate.
    """
    points = [Vector(p) for p in path]
    steps = [(b - a).length for a, b in zip(points, points[1:])]
    sides = sides_of(points)
    thick, corners = 0.0023, 10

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


# ---------------------------------------------------------------- what doesn't move


def riser() -> None:
    with part("riser"):
        grip()
        frame()
        sight()
        for s in (1, -1):
            joint(s)


def grip() -> None:
    path = curve((0, 0.002, -0.070), (0, -0.012, -0.008), (0, 0.0, 0.040), 11)
    tube(path, [0.0190, 0.0180, 0.0185, 0.0192, 0.0198, 0.0200, 0.0198, 0.0192, 0.0186, 0.0190, 0.0215], "wood", 18, flat=1.35)
    # Strips of red leather, wound at a slant, each one over the edge of the last
    points = [Vector(p) for p in path]
    sides = sides_of(points)
    for lap in range(6):
        loop = []
        for i in range(21):
            a = 2 * math.pi * i / 20
            t = min(9.6, max(0.9, 1.15 + lap * 1.42 + 0.95 * i / 20 + 0.30 * math.sin(a * 2 + lap)))
            n = int(t)
            way = (points[n + 1] - points[n]).normalized()
            side = sides[n]
            loop.append((points[n].lerp(points[n + 1], t - n), side, way.cross(side), way, a))
        strip(loop, 0.0205 + 0.0004 * (lap % 2), 0.0225, "leather-red")
    binding(path, 0.03, 0.13, 0.0205, "cord", flat=1.35)


def strip(loop, r: float, wide: float, mat: str) -> None:
    """Band around a bar, thin at its edges."""
    bm = bmesh.new()
    rows = []
    for middle, side, up, way, a in loop:
        rough = 0.0010 * math.sin(a * 5 + middle.z * 900)
        rows.append([bm.verts.new(middle + side * math.cos(a) * (r + h) + up * math.sin(a) * (r + h) * 1.35 + way * (w * wide / 2 + rough))
                     for w, h in ((-1, -0.0012), (-0.9, 0.0008), (0, 0.0014), (0.9, 0.0008), (1, -0.0012))])
    for a, b in zip(rows, rows[1:]):
        for i in range(4):
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    bm.faces.ensure_lookup_table()
    face = bm.faces[1]
    face.normal_update()
    if face.normal.dot(face.calc_center_median() - loop[0][0]) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    k.add_mesh(bm, mat)


def frame() -> None:
    """White metal with triangular windows. It goes to the side of the bow, to let the arrow through the middle."""
    x = 0.031
    box((0.052, 0.046, 0.0085), (0.012, 0.003, 0.0448), mat="shell", bevel=0.0018)
    box((0.012, 0.050, 0.030), (x, 0.004, 0.056), mat="shell", bevel=0.0018)
    back, front = [(-0.016, 0.050), (0.000, 0.105), (0.018, 0.160), (0.034, 0.222)], [(0.026, 0.050), (0.046, 0.100), (0.064, 0.150), (0.078, 0.214)]
    blade(back, [0.012, 0.0095, 0.0095, 0.012], 0.0115, x, "shell")
    blade(front, [0.012, 0.0095, 0.0095, 0.012], 0.0115, x, "shell")
    for a, b in (((0.036, 0.078), (-0.006, 0.090)), ((0.000, 0.105), (0.053, 0.120)), ((0.056, 0.128), (0.014, 0.150)), ((0.018, 0.160), (0.070, 0.176)), ((0.072, 0.186), (0.030, 0.206))):
        bar(a, b, 0.0072, 0.0095, x, "shell", 0.0010)
    for y, z in ((-0.012, 0.062), (0.030, 0.062), (0.018, 0.160), (0.0585, 0.135)):
        bolt((x + 0.0066, y, z), 0.0034, 0.003, "brushed")
    # Vial of light in the first window, next to the thumb
    vial = (0.0325, 0.012, 0.0705)
    cyl(0.0052, 0.024, vial, (90, 0, 0), "glow-blue", 16)
    for y in (-0.014, 0.014):
        cyl(0.0064, 0.007, (vial[0], vial[1] + y, vial[2]), (90, 0, 0), "gunmetal", 16, chamfer=0.0012)
    # Wires from the vial to the springs
    for i, mat in enumerate(("wire-yellow", "wire-blue")):
        dx, dy = 0.0074 + 0.0008 * i, 0.0036 * i
        line = [(vial[0], -0.004 + dy, 0.0705), (x + 0.004, -0.016 + dy, 0.080), (x + dx, -0.009 + dy, 0.100), (x + dx, 0.006 + dy, 0.145), (x + dx, 0.018 + dy, 0.180), (x + 0.002, 0.030 + dy, 0.205)]
        tube(line, 0.0017, mat, 7)
    wires = [(x + 0.0075, -0.0065, 0.100), (x + 0.0075, 0.0085, 0.145), (x + 0.0075, 0.0200, 0.180)]
    for p in wires:
        ring(0.0045, 0.0009, p, (20, 0, 0), "dark", 12, 5)
    # Shelf and fork where the arrow rests
    box((0.030, 0.014, 0.0040), (0.012, 0.024, ARROW_Z - 0.0072), mat="gunmetal", bevel=0.0010)
    for side in (-1, 1):
        capsule((side * 0.0030, 0.024, ARROW_Z - 0.0065), (side * 0.0085, 0.024, ARROW_Z + 0.0045), 0.0013, 0.0011, "brass", 7)
    # Slide that keeps the cables away from the arrow
    capsule((x, -0.004, 0.092), (x, -0.150, 0.092), 0.0032, 0.0028, "gunmetal", 10)
    box((0.024, 0.030, 0.0105), (0.0235, -0.110, 0.092), mat="dark", bevel=0.0015)
    bolt((0.0365, -0.110, 0.092), 0.0036, 0.003)


def sight() -> None:
    """Ring in front of the bow. One looks through it: the game draws a dot of light in its glass where the arrow will land.

    Its place and its size match ui/scene/bow/sight-glass.ts."""
    y, z, r = 0.128, 0.128, 0.0340
    bar((0.056, 0.128), (0.090, 0.127), 0.013, 0.007, 0.031, "gunmetal")
    bar((0.082, 0.127), (0.134, 0.126), 0.010, 0.006, r + 0.0065, "dark")
    lathe([(r, -0.011), (r + 0.0055, -0.011), (r + 0.0070, -0.008), (r + 0.0070, -0.002), (r + 0.0045, 0.000), (r + 0.0045, 0.006), (r + 0.0060, 0.008), (r + 0.0060, 0.012), (r, 0.012), (r, -0.011)], (0, y, z), (90, 0, 0), "gunmetal", 40)
    ring(r - 0.0004, 0.0009, (0, y - 0.009, z), (90, 0, 0), "glow-blue", 40)
    for a in (20, 140, 260):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        box((0.010, 0.017, 0.006), (c * (r + 0.0068), y, z + s * (r + 0.0068)), (0, -a + 90, 0), "dark", 0.0012)


def joint(s: int) -> None:
    """Carbon plates, springs and rollers between the frame or the grip and each limb."""
    if s > 0:
        near, mid = (0.034, 0.176), (0.073, 0.182)
    else:
        near, mid = (0.002, 0.092), (0.030, 0.150)
    far = JOINT
    for side in (-1, 1):
        x = side * 0.0175
        if s > 0:
            outline = [(0.024, 0.168), (0.046, 0.176), (0.066, 0.172), (0.086, 0.182), (0.080, 0.205), (0.071, 0.226), (0.066, 0.256), (0.040, 0.258), (0.034, 0.226), (0.022, 0.196)]
            prism([(y, MIDDLE_Z + z) for y, z in outline], 0.0042, (x, 0, 0), (0, 0, 90), "carbon", 0.0010)
        else:
            blade([(-0.004, MIDDLE_Z - 0.084), (0.010, MIDDLE_Z - 0.125), (0.026, MIDDLE_Z - 0.170), (0.048, MIDDLE_Z - 0.215), (0.054, MIDDLE_Z - 0.255)], [0.026, 0.020, 0.024, 0.036, 0.026], 0.0042, x, "carbon", 0.0010)
        for y, z in (near, mid, far):
            bolt(at(s, y, z, side * 0.0208), 0.0072, 0.0035)
    roller(at(s, *far), 0.0125, 0.030)
    roller(at(s, *near), 0.0100, 0.030)
    if s > 0:
        roller(at(s, *mid), 0.0100, 0.030)
        spring(at(s, 0.030, 0.184, 0.0250), at(s, 0.047, 0.238, 0.0250), 0.0046)
        spring(at(s, 0.030, 0.184, -0.0250), at(s, 0.047, 0.238, -0.0250), 0.0046)
        # The frame is at one side: this block takes it to the middle
        box((0.032, 0.046, 0.013), (0.012, 0.054, MIDDLE_Z + 0.190), (14, 0, 0), "gunmetal", 0.0020)
    else:
        spring(at(s, 0.006, 0.100), at(s, 0.047, 0.226), 0.0062, 14)
        box((0.030, 0.034, 0.016), at(s, 0.001, 0.088), mat="gunmetal", bevel=0.0025)


# ---------------------------------------------------------------- what bends


def limb(s: int, name: str) -> None:
    def pt(y: float, z: float) -> tuple:
        return (y, MIDDLE_Z + s * z)

    with part(f"limb_{name}", at(s, *JOINT)):
        # Armor over the joint: two worn cheeks and a dark block with the axle
        cheek = [(0.050, 0.222), (0.078, 0.206), (0.094, 0.214), (0.100, 0.262), (0.094, 0.290), (0.097, 0.318), (0.084, 0.345), (0.066, 0.340), (0.062, 0.306), (0.052, 0.284)]
        for side in (-1, 1):
            prism([pt(y, z) for y, z in cheek], 0.0050, (side * 0.0235, 0, 0), (0, 0, 90), "shell", 0.0015)
            cyl(0.0105, 0.0045, at(s, 0.076, 0.250, side * 0.0270), SIDE_X, "gunmetal", 20, chamfer=0.0012)
            bolt(at(s, 0.076, 0.250, side * 0.0295), 0.0062, 0.004, "brushed")
            for y, z in ((0.086, 0.222), (0.074, 0.328), (0.088, 0.300)):
                bolt(at(s, y, z, side * 0.0268), 0.0030, 0.0025, "brushed")
        block = [(0.060, 0.226), (0.090, 0.222), (0.095, 0.262), (0.088, 0.330), (0.066, 0.328), (0.058, 0.290)]
        prism([pt(y, z) for y, z in block], 0.042, (0, 0, 0), (0, 0, 90), "dark", 0.0020)
        # Two bars of wood, side by side, that end at both sides of the wheel
        wood = curve((0.079, 0.300), (0.092, 0.480), (AXLE[0] + 0.004, AXLE[1] - 0.004), 16)
        widths = [0.0215 - 0.0004 * i for i in range(16)]
        for side in (-1, 1):
            blade([pt(p.x, p.y) for p in wood], widths, 0.0100, side * 0.0135, "wood", 0.0022)
        middle = [at(s, p.x, p.y) for p in curve((0.079, 0.300), (0.092, 0.480), AXLE, 16)]
        binding(middle, 0.17, 0.25, 0.0128, "cord", flat=1.75)
        binding(middle, 0.29, 0.33, 0.0128, "cord", flat=1.75)
        band(middle, 0.44, 0.55, 0.0122)
        # White arms from the axle to the far end
        arm = curve(AXLE, (AXLE[0] + 0.090, AXLE[1] + 0.075), END, 10)
        arms = [0.026, 0.020, 0.0165, 0.0155, 0.0155, 0.0155, 0.0160, 0.0175, 0.0190, 0.0200]
        for side in (-1, 1):
            blade([pt(p.x, p.y) for p in arm], arms, 0.0050, side * 0.0215, "shell", 0.0014)
            prong = [(END[0] - 0.004, END[1] - 0.010), (END[0] + 0.012, END[1] + 0.018), (END[0] + 0.026, END[1] + 0.034)]
            blade([pt(*p) for p in prong], [0.0150, 0.0130, 0.0085], 0.0050, side * 0.0180, "gunmetal", 0.0012)
            cyl(0.0100, 0.0040, at(s, *AXLE, side * 0.0250), SIDE_X, "gunmetal", 20, chamfer=0.0012)
            bolt(at(s, *AXLE, side * 0.0275), 0.0058, 0.0035, "brushed")
            bolt(at(s, *END, side * 0.0248), 0.0055, 0.0035, "brushed")
            hole = arm[6]
            cyl(0.0036, 0.0008, at(s, hole.x, hole.y, side * 0.0242), SIDE_X, "dark", 12)
        cyl(0.0050, 0.050, at(s, *AXLE), SIDE_X, "brushed", 12)
        spool = 0.0125
        lathe([(0, -0.017), (spool, -0.017), (spool, -0.012), (spool * 0.7, -0.009), (spool * 0.7, 0.009), (spool, 0.012), (spool, 0.017), (0, 0.017)], at(s, *END), SIDE_X, "gunmetal", 20)
        box((0.034, 0.018, 0.024), at(s, arm[7].x, arm[7].y - 0.0), (-s * 52, 0, 0), "dark", 0.0020)
        # Cord from the far end back to the wood, with beads
        a, b = Vector(at(s, END[0] + 0.011, END[1] - 0.004)), Vector(at(s, 0.089, 0.395))
        tube([a, a.lerp(b, 0.5), b], 0.0019, "cord", 6)
        cord = [a, b]
        binding(cord, 0.06, 0.16, 0.0030, "leather")
        binding([b + Vector((0, 0, s * 0.004)), b - Vector((0, 0, s * 0.012))], 0.0, 1.0, 0.0050, "cord")
        for t, r, mat in ((0.80, 0.0058, "wood"), (0.835, 0.0062, "turquoise"), (0.875, 0.0070, "amber")):
            bead(a.lerp(b, t), r, mat)


def band(path, start: float, end: float, r: float) -> None:
    """Leather wound around both bars of wood."""
    binding(path, start, end, r, "leather-red", flat=1.80)
    binding(path, start + 0.02, end - 0.02, r + 0.0022, "leather-red", flat=1.62)


def wheel(s: int, name: str) -> None:
    """Pulley with six spokes. The string leaves it at the back, straight to the hand."""
    r = WHEEL_R
    middle = at(s, *AXLE)
    with part(f"wheel_{name}", middle, f"limb_{name}"):
        rim = [(r - 0.009, -0.0055), (r + 0.0015, -0.0055), (r + 0.0015, -0.0035), (r - 0.0025, 0.0), (r + 0.0015, 0.0035), (r + 0.0015, 0.0055), (r - 0.009, 0.0055), (r - 0.009, -0.0055)]
        lathe(rim, middle, SIDE_X, "gunmetal", 36)
        # The smaller one, at the side, winds the cable
        small = r * 0.72
        lathe([(small - 0.006, 0.0055), (small + 0.001, 0.0055), (small + 0.001, 0.0070), (small - 0.001, 0.0080), (small + 0.001, 0.0090), (small + 0.001, 0.0100), (small - 0.006, 0.0100), (small - 0.006, 0.0055)], middle, SIDE_X, "brushed", 28)
        cyl(0.0125, 0.0165, middle, SIDE_X, "gunmetal", 20, chamfer=0.0015)
        for i in range(6):
            a = math.radians(60 * i + 15)
            out = (math.cos(a), math.sin(a))
            bar(*[(middle[1] + out[0] * d, middle[2] + out[1] * d) for d in (0.009, r - 0.006)], 0.0075, 0.0065, 0, "gunmetal", 0.0010)


# ---------------------------------------------------------------- what hangs


def charms() -> None:
    """Each one hangs from the point where its cord is tied."""
    tail = Vector(at(1, END[0] - 0.002, END[1] - 0.002, -0.0255))
    with part("charm_0", tail, "limb_t"):
        hang(tail, 0.032, ((0.010, 0.0046, "amber"), (0.024, 0.0040, "bone"), (0.032, 0.0046, "turquoise")))
        feather(tail - Vector((0, 0, 0.036)), 0.090, 0.0150, 4, 35, "feather", "feather")
    # Short ends of cord take the knots out, so that nothing hangs inside of the bow
    top = Vector(at(1, 0.088, 0.372, -0.043))
    with part("limb_t"):
        tube([top + Vector((0.028, 0, 0)), top], 0.0019, "cord", 6)
    with part("charm_1", top, "limb_t"):
        hang(top, 0.022, ((0.010, 0.0056, "turquoise"), (0.020, 0.0062, "amber")))
        feather(top - Vector((0, 0, 0.024)), 0.140, 0.0215, 11, 30, "feather", "feather-blue")
        feather(top - Vector((0, 0.003, 0.024)), 0.146, 0.0205, -9, -35, "feather", "feather-red")
    low = Vector(at(-1, 0.040, 0.500, -0.0300))
    with part("limb_b"):
        tube([low + Vector((0.016, 0, 0)), low], 0.0019, "cord", 6)
    with part("charm_2", low, "limb_b"):
        hang(low, 0.034, ((0.012, 0.0050, "bone"), (0.021, 0.0062, "turquoise"), (0.031, 0.0056, "amber")))
        feather(low - Vector((0, 0, 0.036)), 0.150, 0.0225, 8, 40, "feather", "feather-blue")
        feather(low - Vector((0, 0.003, 0.036)), 0.142, 0.0210, -10, -25, "feather", "feather-red")
    hand = Vector((-0.036, 0.012, -0.068))
    with part("riser"):
        tube([hand + Vector((0.016, 0, 0)), hand], 0.0019, "cord", 6)
    with part("charm_3", hand, "riser"):
        hang(hand, 0.012, ((0.009, 0.0048, "turquoise"),))
        feather(hand - Vector((0, 0, 0.012)), 0.105, 0.0165, 16, 35, "feather", "feather-blue")
        feather(hand - Vector((0.002, 0, 0.012)), 0.092, 0.0155, -4, -30, "feather", "feather-red")
        bone(hand - Vector((-0.006, 0.004, 0.010)), 0.040, -22)


def hang(top: Vector, long: float, beads) -> None:
    tube([top + Vector((0, 0, 0.003)), top - Vector((0, 0, long + 0.006))], 0.0012, "cord", 5)
    for down, r, mat in beads:
        bead(top - Vector((0, 0, down)), r, mat)


def feather(top: Vector, long: float, wide: float, tilt: float, turn: float, near: str, far: str) -> None:
    """Hangs from its quill. Its edge has some cuts, and the far half can have another color."""
    place = k.place(top, (tilt, 0, turn))
    n = 22
    rows = []
    for i in range(n + 1):
        t = i / n
        body = 0 if t < 0.10 else math.sin(math.pi * ((t - 0.10) / 0.90) ** 0.72) ** 0.75
        cut = 0.62 if i in (9, 15, 19) else 1.0
        # Bent to the side like a real one, and hollow
        lean = 0.10 * long * (t * t - t)
        rows.append([(-body * wide / 2 * cut, 0.0022 * body, lean), (0, -0.0004, lean), (body * wide / 2 * (cut if i in (15,) else 1), 0.0022 * body, lean)])
    for start, end, mat in ((0, 11, near), (11, n, far)):
        for face in (-1, 1):
            bm = bmesh.new()
            grid = [[bm.verts.new(place @ Vector((bend + x, y + face * 0.0004, -long * i / n - abs(x) * 0.55))) for x, y, bend in rows[i]] for i in range(start, end + 1)]
            for a, b in zip(grid, grid[1:]):
                for j in range(2):
                    if (a[j].co - a[j + 1].co).length + (b[j].co - b[j + 1].co).length > 1e-5:
                        bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]) if face > 0 else (a[j], b[j], b[j + 1], a[j + 1]))
            k.add_mesh(bm, mat)
    quill = [place @ Vector((rows[i][1][2], 0, -long * i / n)) for i in range(0, n, 3)]
    tube(quill, [0.00075 - 0.00007 * i for i in range(len(quill))], "cord", 4)


def bone(top: Vector, long: float, tilt: float) -> None:
    way = Vector((math.sin(math.radians(tilt)) * -1, 0.25, -1)).normalized()
    side = way.cross(Vector((0, 1, 0))).normalized()
    end = top + way * long
    tube([top, top + way * long * 0.25, top + way * long * 0.7, end], [0.0042, 0.0030, 0.0030, 0.0044], "bone", 10)
    for p in (top, end):
        for d in (-1, 1):
            ball(0.0043, p + side * d * 0.0032, mat="bone", seg=8)
