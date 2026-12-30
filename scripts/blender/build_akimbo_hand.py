"""The armored hand that holds every gun of Volt Akimbo. Run: python build_akimbo_hand.py

A right hand (the game mirrors it for the left), closed around the grip of gun_parts.py. Its bones, driven by
scene/guns/hand-rig.ts of the game: palm > arm (turns at the wrist), and three for each of the fingers index, middle,
ring, little and thumb, named index1, index2, index3...
"""
import math


import gun_parts as g
import hard_surface_kit as k
from gun_parts import at_grip as at
from gun_parts import rounded
from hard_surface_kit import capsule, cyl, lathe, part
from mathutils import Matrix, Vector

GLOW = "glow-cyan"


def segment(a: Vector, b: Vector, r: float, out: Vector, tip: bool = False) -> None:
    """A finger bone: a dark core, and an armor plate on the side that looks `out`."""
    along = (b - a).normalized()
    out = (out - along * out.dot(along)).normalized()
    wide = along.cross(out)
    long = (b - a).length
    capsule(a, b, r * 0.86, r * 0.80, "gun-black", 10)

    def row(t: float, w: float, h: float, lift: float):
        return a + along * (long * t) + out * (r * lift), wide * (r * w), out * (r * h)

    if tip:
        rows = [row(0.16, 0.86, 0.62, 0.30), row(0.26, 1.04, 0.78, 0.30), row(0.80, 0.98, 0.76, 0.26), row(1.12, 0.74, 0.58, 0.16), row(1.24, 0.42, 0.34, 0.08)]
    else:
        rows = [row(0.14, 0.84, 0.62, 0.32), row(0.24, 1.06, 0.80, 0.34), row(0.72, 1.02, 0.78, 0.32), row(0.86, 0.80, 0.60, 0.30)]
    rounded(rows, "hand-plate", 0.62, 12, 42)


def joint(at_point: Vector, across: Vector, r: float) -> None:
    ob = cyl(r * 0.74, r * 2.02, mat="gun-steel", seg=12, chamfer=r * 0.2)
    ob.data.transform(Matrix.Translation(at_point) @ across.to_track_quat("Z", "Y").to_matrix().to_4x4())


def finger(name: str, points: list, r: float, across: Vector, middle: Vector) -> None:
    """Joints from the knuckle to the tip. The plates look away from `middle`, what the finger holds."""
    parent = "palm"
    for i, (a, b) in enumerate(zip(points, points[1:])):
        with part(f"{name}{i + 1}", a, parent):
            size = r * (1 - 0.05 * i)
            centre = (a + b) / 2
            segment(a, b, size, centre - middle, i == 2)
            joint(a, across, size)
        parent = f"{name}{i + 1}"


def hand() -> None:
    up = (at(0, 0, 1) - at(0, 0, 0)).normalized()
    back = (at(0, 1, 0) - at(0, 0, 0)).normalized()
    side = Vector((-1, 0, 0))

    with part("palm", at(-0.018, 0.066, -0.026)):
        # Body of the hand: from the wrist, behind and beside the grip, to the knuckles
        def slice_(x, y, z, half_x, half_z, lean=0.0):
            out = (side + back * lean).normalized()
            return at(x, y, z), out * half_x, up * half_z

        rounded([slice_(-0.0215, 0.076, -0.028, 0.0150, 0.0200, 0.5), slice_(-0.0225, 0.062, -0.027, 0.0170, 0.0260, 0.5), slice_(-0.0255, 0.044, -0.025, 0.0140, 0.0330, 0.3),
                 slice_(-0.0275, 0.022, -0.024, 0.0105, 0.0360, 0.1), slice_(-0.0280, 0.006, -0.024, 0.0085, 0.0360, 0.0)], "gun-black", 0.62, 20)
        # Ball of the thumb, behind the grip
        rounded([(at(-0.014, 0.060, -0.022), side * 0.014, up * 0.016), (at(-0.008, 0.048, -0.008), side * 0.0130, up * 0.0140), (at(0.002, 0.043, 0.000), side * 0.0110, up * 0.0105)], "gun-body", 0.7, 14)
        # Armor on the back of the hand, in two steps, with its lamps
        rounded([slice_(-0.0330, 0.070, -0.027, 0.0050, 0.0160, 0.6), slice_(-0.0375, 0.060, -0.026, 0.0060, 0.0240, 0.5), slice_(-0.0385, 0.030, -0.024, 0.0060, 0.0315, 0.18), slice_(-0.0365, 0.014, -0.024, 0.0045, 0.0325, 0.1)], "gun-body", 0.42, 20, 35)
        rounded([slice_(-0.0405, 0.058, -0.026, 0.0045, 0.0130, 0.45), slice_(-0.0430, 0.050, -0.025, 0.0050, 0.0185, 0.35), slice_(-0.0430, 0.030, -0.024, 0.0050, 0.0225, 0.18), slice_(-0.0412, 0.021, -0.024, 0.0040, 0.0200, 0.12)], "hand-plate", 0.40, 20, 35)
        for z in (-0.012, -0.036):
            rounded([(at(-0.0472, 0.047, z), side * 0.0014, up * 0.0018), (at(-0.0476, 0.027, z + 0.001), side * 0.0014, up * 0.0018)], GLOW, 0.4, 8)
        lens = at(-0.0478, 0.038, -0.024)
        for r, h, mat in ((0.0066, 0.0030, "gun-steel"), (0.0044, 0.0044, GLOW)):
            cyl(r, h, lens, (0, 90, 8), mat, 14, chamfer=0.0007)

    # Knuckles in a row that follows the grip; the lower fingers are a bit shorter and thinner
    for i, name in enumerate(("middle", "ring", "little")):
        z, r = -0.0155 - i * 0.0185, 0.0093 - i * 0.0004
        s = 1 - i * 0.035
        points = [at(-0.0305, 0.006, z), at(-0.0265, -0.0345 * s, z - 0.001), at(0.0055, -0.0365 * s, z - 0.002), at(0.0250, -0.0150, z - 0.003)]
        finger(name, points, r, up, at(0, 0, z))
    finger("index", [at(-0.0310, 0.004, 0.0040), at(-0.0275, -0.0400, 0.0085), at(-0.0140, -0.0635, 0.0070), at(0.0060, -0.0665, 0.0040)], 0.0090, up, at(0.004, -0.020, 0.006))
    across = (at(0, 0.25, 1) - at(0, 0, 0)).normalized()
    finger("thumb", [at(0.004, 0.0400, 0.0010), at(0.0260, 0.0240, 0.0070), at(0.0270, -0.0060, 0.0100), at(0.0262, -0.0290, 0.0095)], 0.0098, across, at(0.004, -0.004, 0.004))
    # Knuckle guards, on the hand so that they stay when the fingers open
    with part("palm"):
        for z, r in ((0.0040, 0.0104), (-0.0155, 0.0106), (-0.0340, 0.0102), (-0.0525, 0.0098)):
            rounded([(at(-0.0365, 0.0200, z), side * r * 0.36, up * r * 0.66), (at(-0.0385, 0.0120, z), side * r * 0.52, up * r * 0.86), (at(-0.0395, 0.0020, z), side * r * 0.46, up * r * 0.84), (at(-0.0380, -0.0045, z), side * r * 0.26, up * r * 0.60)], "hand-plate", 0.55, 14, 42)

    wrist, elbow = at(-0.0235, 0.078, -0.029), at(-0.0400, 0.230, -0.078)
    turn = Matrix.Translation(wrist) @ (elbow - wrist).to_track_quat("Z", "X").to_matrix().to_4x4()
    with part("arm", wrist, "palm"):
        def ring(profile, mat, seg=20, flat=0.86):
            ob = lathe(profile, mat=mat, seg=seg, scale=(1, flat, 1), smooth=32)
            ob.data.transform(turn)

        ring([(0, -0.016), (0.0170, -0.014), (0.0205, -0.004), (0.0205, 0.024), (0, 0.024)], "gun-grip")
        for i in range(3):
            z = -0.004 + i * 0.0085
            ring([(0.0195, z - 0.0030), (0.0232, z - 0.0018), (0.0232, z + 0.0018), (0.0195, z + 0.0030)], "gun-steel")
        # Gauntlet: cuff, light, shell and a second light at the end
        ring([(0.0200, 0.022), (0.0265, 0.020), (0.0305, 0.025), (0.0310, 0.034), (0.0290, 0.037), (0.0200, 0.037)], "hand-plate", 16)
        ring([(0.0270, 0.0365), (0.0296, 0.0375), (0.0296, 0.0410), (0.0270, 0.0420)], GLOW, 24)
        ring([(0.0200, 0.041), (0.0285, 0.041), (0.0315, 0.046), (0.0360, 0.108), (0.0375, 0.134), (0.0355, 0.142), (0.0250, 0.142), (0.0250, 0.130), (0, 0.130)], "gun-body", 12)
        ring([(0.0350, 0.1185), (0.0384, 0.1200), (0.0386, 0.1235), (0.0355, 0.1250)], GLOW, 24)

        def on_arm(z0, z1, r0, r1, angle, half, mat, thick):
            """Plate that follows the gauntlet, `half` wide around the angle."""
            rows = []
            for t in (0, 0.12, 0.88, 1):
                z, r = z0 + (z1 - z0) * t, r0 + (r1 - r0) * t
                edge = 0.72 if t in (0, 1) else 1.0
                lift = thick * (0.4 if t in (0, 1) else 1.0)
                outer = [(r + lift, q * half * edge) for q in (-1, -0.8, 0, 0.8, 1)]
                outer[0], outer[-1] = (r + lift * 0.3, -half * edge), (r + lift * 0.3, half * edge)
                points = outer + [(r - 0.004, q * half * edge) for q in (1, -1)]
                rows.append([turn @ Vector((math.cos(angle + a) * d, math.sin(angle + a) * d * 0.86, z)) for d, a in points])
            g._bridge(rows, mat, 30)

        for q in range(4):
            angle = math.radians(45 + 90 * q)
            on_arm(0.047, 0.115, 0.0305, 0.0352, angle, 0.56, "hand-plate", 0.0040)
            on_arm(0.056, 0.082, 0.0345, 0.0364, angle, 0.20, "gun-black", 0.0016)
            for i in range(3):
                on_arm(0.0585 + i * 0.0080, 0.0635 + i * 0.0080, 0.0350 + i * 0.0006, 0.0353 + i * 0.0006, angle, 0.15, GLOW, 0.0018)


if __name__ == "__main__":
    k.reset()
    k.WEAR_RADIUS, k.DETAIL_SCALE = 0.0010, 5.0
    hand()
    g.finish_rigged(k.MODELS / "ablast" / "hand.glb", root="palm")
