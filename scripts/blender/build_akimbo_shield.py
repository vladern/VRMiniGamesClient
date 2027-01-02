"""The handle of the energy deflector of Volt Akimbo. Run: python build_akimbo_shield.py

Drawn in the frame of gun_parts.py, around the same grip as the guns, so that the same hand closes on it. Two brackets
join the grip to a round emitter in front of the fist, and the emitter throws the disc. Its bones, driven by
scene/guns/shield-rig.ts of the game: frame, and prong0..3, which unfold around the emitter.
"""
import math

import gun_parts as g
import hard_surface_kit as k
from gun_parts import at_grip, bar, grip, loft, round_part, rounded, screw, slab, slots
from hard_surface_kit import Vector, mirror_x, part

GLOW = "glow-cyan"
HUB = -0.030  # height of the emitter: the middle of the fist
HUB_F = 0.100  # its back plate, ahead of the knuckles


def brackets() -> None:
    """A closed D around the fingers, as on a riot shield."""
    # Top: from the head of the grip, over the index finger, to the emitter
    loft([(-0.052, 0.0100, 0.012, 0.024, 0.004, 0.004), (-0.040, 0.0150, 0.008, 0.030, 0.005, 0.004), (0.000, 0.0155, 0.011, 0.032, 0.005, 0.003),
          (0.040, 0.0140, 0.014, 0.031, 0.005, 0.003), (0.084, 0.0150, 0.004, 0.026, 0.005, 0.003), (0.104, 0.0160, -0.004, 0.020, 0.005, 0.003)])
    loft([(-0.036, 0.0095, 0.029, 0.0345, 0.002, 0.001), (0.030, 0.0095, 0.030, 0.0360, 0.002, 0.001), (0.066, 0.0080, 0.026, 0.0315, 0.002, 0.001)], "gun-plate")
    slab([(-0.028, 0.034), (0.026, 0.0355), (0.032, 0.0365), (-0.028, 0.0360)], 0.0050, 0, GLOW, 0.0005)

    def side(s: int) -> None:
        slab([(-0.030, 0.014), (0.030, 0.017), (0.050, 0.018), (0.044, 0.026), (-0.022, 0.027)], 0.0035, s * 0.0152, "gun-plate", 0.0011)
        slots(s * 0.0172, -0.016, 0.0205, 4, 0.0080, 0.008, 0.003)
        screw(s * 0.0172, 0.034, 0.022, 0.0028)

    mirror_x(side)
    # Bottom: from the battery to the emitter
    foot = at_grip(0, -0.016, -0.092)
    f, u = -foot.y, foot.z
    loft([(f - 0.030, 0.0100, u - 0.006, u + 0.005, 0.003, 0.003), (f, 0.0135, u - 0.008, u + 0.006, 0.003, 0.004), (f + 0.034, 0.0125, u - 0.004, u + 0.010, 0.003, 0.004),
          (0.088, 0.0125, HUB - 0.054, HUB - 0.036, 0.003, 0.004), (0.104, 0.0130, HUB - 0.050, HUB - 0.030, 0.003, 0.004)])
    mirror_x(lambda s: bar([(s * 0.0125, f - 0.008, u - 0.001), (s * 0.0125, f + 0.032, u + 0.003), (s * 0.0122, 0.086, HUB - 0.045)], 0.0018, GLOW, 6))


def emitter() -> None:
    def around(profile, mat, seg=32):
        round_part(profile, mat, seg, HUB)

    F = HUB_F
    # The dish: its back looks at the player, its lens at the enemy
    around([(0, F), (0.030, F), (0.036, F + 0.002), (0.056, F + 0.010), (0.062, F + 0.014), (0.062, F + 0.022), (0.056, F + 0.027), (0.040, F + 0.029), (0.036, F + 0.025), (0, F + 0.025)], "gun-body")
    around([(0.0570, F + 0.0098), (0.0650, F + 0.0135), (0.0665, F + 0.0160), (0.0665, F + 0.0205), (0.0640, F + 0.0230), (0.0590, F + 0.0250)], "gun-plate")
    # A ring of light on the back, which the player sees around the fist, and the lens in front
    around([(0.0400, F + 0.0028), (0.0412, F + 0.0016), (0.0448, F + 0.0032), (0.0452, F + 0.0052)], GLOW)
    around([(0.0240, F + 0.0005), (0.0246, F - 0.0016), (0.0296, F - 0.0016), (0.0302, F + 0.0005)], "gun-steel")
    around([(0, F + 0.0245), (0.0340, F + 0.0245), (0.0260, F + 0.0310), (0.0120, F + 0.0345), (0, F + 0.0350)], GLOW, 24)
    around([(0.0330, F + 0.0240), (0.0380, F + 0.0240), (0.0380, F + 0.0310), (0.0350, F + 0.0325), (0.0330, F + 0.0310)], "gun-steel", 28)
    for i in range(12):
        a = math.tau * (i + 0.5) / 12
        k.box((0.0070, 0.0030, 0.0024), (math.cos(a) * 0.0510, -F - 0.0068, HUB + math.sin(a) * 0.0510), (0, -math.degrees(a), 0), "gun-black", 0.0006)


def prong(i: int) -> None:
    """One of the four arms that throw the disc. At rest it is unfolded."""
    a = math.tau * (i + 0.5) / 4
    out, across, ahead = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a))), Vector((0, -1, 0))
    centre = Vector((0, 0, HUB))

    def arm(rows, mat, power=0.45, seg=12):
        """Row: (distance from the center, f, half width, half thickness)."""
        rounded([(centre + out * r + ahead * f, across * w, ahead * t) for r, f, w, t in rows], mat, power, seg, 35)

    F = HUB_F + 0.018
    with part(f"prong{i}", centre + out * 0.0600 + ahead * F, "frame"):
        arm([(0.0560, F, 0.0090, 0.0050), (0.0640, F, 0.0125, 0.0060), (0.0820, F + 0.001, 0.0115, 0.0050), (0.1160, F + 0.005, 0.0085, 0.0040), (0.1360, F + 0.009, 0.0070, 0.0040), (0.1420, F + 0.010, 0.0050, 0.0030)], "gun-body")
        arm([(0.0690, F - 0.0045, 0.0080, 0.0022), (0.0740, F - 0.0045, 0.0092, 0.0028), (0.1040, F - 0.0005, 0.0070, 0.0026), (0.1090, F + 0.0005, 0.0055, 0.0020)], "gun-plate")
        arm([(0.0780, F - 0.0072, 0.0016, 0.0010), (0.1020, F - 0.0034, 0.0016, 0.0010)], GLOW, 0.5, 8)
        # Claw of light at the tip, on both faces
        arm([(0.1180, F + 0.0052, 0.0056, 0.0052), (0.1230, F + 0.0062, 0.0062, 0.0056), (0.1310, F + 0.0080, 0.0054, 0.0054), (0.1345, F + 0.0088, 0.0040, 0.0046)], GLOW)
        # Hinge
        pin = k.cyl(0.0046, 0.0280, mat="gun-steel", seg=12, chamfer=0.0010)
        pin.data.transform(k.Matrix.Translation(centre + out * 0.0625 + ahead * (F - 0.001)) @ across.to_track_quat("Z", "Y").to_matrix().to_4x4())


def shield() -> None:
    with part("frame"):
        grip("cyan")
        brackets()
        emitter()
    for i in range(4):
        prong(i)


if __name__ == "__main__":
    k.reset()
    k.WEAR_RADIUS, k.DETAIL_SCALE = 0.0012, 5.0
    shield()
    g.finish_rigged(k.MODELS / "ablast" / "shield-grip.glb")
