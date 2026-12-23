"""Pulse gun of A-Blast and the armored hand that holds every gun. Run: python build_ablast_gun.py [gun|hand]

Built with the barrel along -Y and up along +Z, then turned to the tilted frame that all the guns share
(see ablast-guns.constants.ts). The hand is a right one; the game mirrors it for the left.
"""
import sys

import bpy
from mathutils import Matrix, Vector

import hard_surface_kit as k
from hard_surface_kit import box, cyl, lathe, mirror_x, part, prism, ring, tube

BORE = 0.047  # height of the barrel
TIP = -0.186  # end of the barrel: the spec checks it against the muzzle


def gun() -> None:
    k.WEAR_RADIUS, k.DETAIL_SCALE = 0.0016, 7.0
    with part("gun"):
        # Slide: a long block with a sloped nose and a rail on top
        prism([(-0.105, 0.018), (-0.092, 0.066), (-0.060, 0.076), (0.110, 0.074), (0.150, 0.060), (0.160, 0.030), (0.120, 0.016)],
              0.040, rot=(0, 0, -90), mat="plate", bevel=0.003)
        box((0.022, 0.150, 0.010), (0, -0.030, 0.078), mat="hull", bevel=0.002)
        for i in range(6):
            box((0.026, 0.006, 0.006), (0, -0.085 + i * 0.018, 0.084), mat="dark")
        box((0.008, 0.010, 0.012), (0, -0.104, 0.076), mat="steel", bevel=0.002)
        mirror_x(lambda s: box((0.006, 0.012, 0.012), (s * 0.009, 0.058, 0.077), mat="steel", bevel=0.0015))
        # Barrel, with its lens
        cyl(0.017, 0.060, (0, -0.148, BORE), (90, 0, 0), "steel", 16, chamfer=0.003)
        lathe([(0.010, 0), (0.018, 0), (0.020, 0.004), (0.020, 0.012), (0.016, 0.016)], (0, TIP, BORE), (-90, 0, 0), "hull", 16)
        cyl(0.0095, 0.004, (0, TIP + 0.004, BORE), (90, 0, 0), "glow-cyan", 14)
        for y in (-0.150, -0.162):
            ring(0.0175, 0.0022, (0, y, BORE), (90, 0, 0), "glow-cyan", 18, 4)

        def side(s: int) -> None:
            x = s * 0.0215
            box((0.004, 0.105, 0.030), (x, -0.050, 0.046), mat="hull", bevel=0.002)
            # Broken neon line along the slide
            box((0.004, 0.052, 0.005), (s * 0.0235, -0.082, 0.052), mat="glow-cyan")
            box((0.004, 0.020, 0.005), (s * 0.0235, -0.048, 0.045), (40 , 0, 0), "glow-cyan")
            box((0.004, 0.034, 0.005), (s * 0.0235, -0.026, 0.039), mat="glow-cyan")
            for i in range(4):
                box((0.003, 0.004, 0.022), (s * 0.0212, 0.020 + i * 0.009, 0.048), (18, 0, 0), "dark")
            # Charge window at the back
            box((0.004, 0.020, 0.026), (s * 0.0205, 0.074, 0.046), (12, 0, 0), "dark", 0.002)
            for i in range(3):
                box((0.004, 0.013, 0.005), (s * 0.0222, 0.074 - (i - 1) * 0.002, 0.038 + i * 0.008), (12, 0, 0), "glow-cyan")
            cyl(0.006, 0.004, (s * 0.021, -0.118, 0.034), (0, 90, 0), "steel", 10, chamfer=0.001)

        mirror_x(side)
        # Block below the barrel, with cooling fins
        prism([(-0.02, 0.020), (0.128, 0.020), (0.116, -0.006), (0.030, -0.012), (-0.02, 0.0)], 0.030, rot=(0, 0, -90), mat="hull", bevel=0.002)
        for i in range(5):
            box((0.033, 0.004, 0.012), (0, -0.056 - i * 0.012, 0.004), mat="steel")
            box((0.034, 0.0025, 0.007), (0, -0.062 - i * 0.012, 0.005), mat="glow-cyan")
        # Trigger and guard
        tube([(0, -0.052, -0.008), (0, -0.054, -0.030), (0, -0.040, -0.040), (0, -0.006, -0.038)], 0.0035, "steel", 6)
        box((0.007, 0.005, 0.022), (0, -0.026, -0.018), (-18, 0, 0), "steel", 0.0015)
        # Grip
        prism([(-0.052, 0.020), (0.006, 0.016), (-0.018, -0.086), (-0.074, -0.090), (-0.080, -0.080)], 0.026, rot=(0, 0, -90), mat="hull", bevel=0.004)
        prism([(-0.045, 0.006), (-0.004, 0.006), (-0.024, -0.070), (-0.064, -0.072)], 0.031, rot=(0, 0, -90), mat="rubber", bevel=0.003)
        box((0.030, 0.062, 0.010), (0, 0.047, -0.090), (-4, 0, 0), "plate", 0.003)
        box((0.031, 0.030, 0.003), (0, 0.047, -0.088), (-4, 0, 0), "glow-cyan")
        # Guard behind the hand
        prism([(-0.105, 0.030), (-0.086, 0.030), (-0.100, -0.012), (-0.112, -0.016)], 0.022, rot=(0, 0, -90), mat="plate", bevel=0.003)


def hand() -> None:
    k.WEAR_RADIUS, k.DETAIL_SCALE = 0.0014, 6.0
    lean = Matrix.Rotation(0.26, 4, "X")  # the grip leans back as it goes down

    def at(x: float, y: float, z: float) -> Vector:
        return lean @ Vector((x, y, z)) + Vector((0, 0.030, -0.012))

    def bone(a: Vector, b: Vector, r: float, mat: str = "hull") -> None:
        """A finger segment: an armored bar between two joints."""
        d = b - a
        tube([a + d * 0.10, a + d * 0.2, a + d * 0.8, a + d * 0.92], [r * 0.8, r, r * 0.94, r * 0.72], mat, 8)

    def finger(points: list, r: float) -> None:
        for i, (a, b) in enumerate(zip(points, points[1:])):
            bone(a, b, r * (1 - i * 0.06), "plate" if i == 0 else "hull")
        for p in points[:-1]:
            cyl(r * 0.78, r * 1.7, p, (90 + 15, 0, 0), "steel", 10, chamfer=r * 0.15)

    with part("hand"):
        # Right hand: it is on the -X side of the grip when the barrel points to -Y
        for i in range(3):
            z = -0.016 - i * 0.019
            r = 0.0092 - i * 0.0004
            finger([at(-0.031, 0.022, z), at(-0.030, -0.018, z), at(-0.006, -0.036, z - 0.001), at(0.021, -0.030, z - 0.002), at(0.026, -0.006, z - 0.003)], r)
        finger([at(-0.031, 0.020, 0.006), at(-0.029, -0.026, 0.008), at(-0.027, -0.056, 0.006), at(-0.014, -0.070, 0.000)], 0.0092)
        # Thumb over the back of the grip
        finger([at(-0.020, 0.044, -0.012), at(0.010, 0.044, 0.004), at(0.027, 0.018, 0.012), at(0.028, -0.012, 0.012)], 0.0105)
        # Palm and the plate on its back
        prism([(-0.030, 0.014), (0.026, 0.014), (0.022, -0.062), (-0.036, -0.066)], 0.020, at(-0.026, 0.034, 0), (0, 0, -90), "dark", 0.005)
        prism([(-0.040, 0.012), (0.014, 0.012), (0.010, -0.058), (-0.044, -0.062)], 0.010, at(-0.040, 0.034, 0), (0, 0, -90), "plate", 0.004)
        box((0.004, 0.034, 0.004), at(-0.0455, 0.046, -0.014), (15, 0, 0), "glow-cyan")
        box((0.004, 0.034, 0.004), at(-0.0455, 0.046, -0.034), (15, 0, 0), "glow-cyan")
        cyl(0.007, 0.004, at(-0.045, 0.034, -0.024), (0, 90, 0), "steel", 12, chamfer=0.001)
        # Wrist and forearm, back and down towards the elbow
        wrist, elbow = at(-0.022, 0.060, -0.030), at(-0.034, 0.205, -0.090)
        along = (elbow - wrist).normalized()
        turn = along.to_track_quat("Z", "Y").to_matrix().to_4x4()

        def arm(profile, mat, seg=14):
            ob = lathe([(r * 0.84, z) for r, z in profile], mat=mat, seg=seg)
            ob.data.transform(Matrix.Translation(wrist) @ turn)

        arm([(0, -0.020), (0.024, -0.016), (0.026, 0.020), (0, 0.020)], "rubber")
        for i in range(3):
            arm([(0.024, i * 0.009 - 0.008), (0.0285, i * 0.009 - 0.006), (0.0285, i * 0.009 - 0.002), (0.024, i * 0.009)], "steel")
        arm([(0.026, 0.020), (0.036, 0.024), (0.038, 0.034), (0.036, 0.044), (0.042, 0.140), (0.039, 0.150), (0, 0.150)], "hull", 12)
        arm([(0.038, 0.050), (0.0415, 0.054), (0.0450, 0.112), (0.041, 0.118)], "plate", 8)
        arm([(0.036, 0.0275), (0.0385, 0.029), (0.0385, 0.033), (0.036, 0.0345)], "glow-cyan", 24)
        arm([(0.041, 0.1245), (0.0435, 0.126), (0.0435, 0.130), (0.041, 0.1315)], "glow-cyan", 24)


def turn_to_gun_frame() -> None:
    """-Y becomes the shared barrel axis, glTF (0, -0.8944, -0.4472), and +Z what is above the gun."""
    turn = Matrix(((-1, 0, 0), (0, -0.4472, 0.8944), (0, 0.8944, 0.4472))).to_4x4()
    for data in k._parts.values():
        for ob in data["objects"]:
            ob.data.transform(turn @ ob.matrix_world)
            ob.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.update()


for name in [a for a in sys.argv[1:] if a != "--"] or ("gun", "hand"):
    k.reset()
    {"gun": gun, "hand": hand}[name]()
    turn_to_gun_frame()
    k.finish(k.MODELS / "ablast" / f"{name}.glb", size=1024)
