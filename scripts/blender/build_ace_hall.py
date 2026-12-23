"""The hall around the glass dome of Pocket Ace: ribs that hold the glass, catwalks, columns and arcade machines in the dark.

    python build_ace_hall.py [OUT.glb]

The dome is a sphere of radius 1.96 m centered at y = 0.9 and its floor is at y = 0 (`dome-stage.ts`). The player looks to -Z (+Y here).
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import box, cyl, lathe, part, prism, tube  # noqa: E402
import roof_parts as roof  # noqa: E402

GLASS_R, GLASS_Z = 1.96, 0.9
FLOOR_R = math.sqrt(GLASS_R ** 2 - GLASS_Z ** 2)
HALL_R, HALL_H = 7.6, 6.4


def polar(r: float, deg: float, z: float = 0.0) -> tuple:
    """Angle 0 is in front of the player."""
    a = math.radians(deg)
    return (r * math.sin(a), r * math.cos(a), z)


def ring_of(r0: float, r1: float, z0: float, z1: float, mat: str, seg: int = 48) -> None:
    lathe([(r0, z0), (r0, z1), (r1, z1), (r1, z0), (r0, z0)], mat=mat, seg=seg)


def on_glass(deg: float, rise: float, out: float) -> tuple:
    r = GLASS_R + out
    return polar(r * math.cos(math.radians(rise)), deg, GLASS_Z + r * math.sin(math.radians(rise)))


def dome_frame() -> None:
    # Footing: what the player sees around the floor
    ring_of(FLOOR_R - 0.02, FLOOR_R + 0.42, -0.12, 0.035, "hull", 64)
    lathe([(FLOOR_R + 0.03, 0.035), (FLOOR_R + 0.06, 0.13), (FLOOR_R + 0.22, 0.16), (FLOOR_R + 0.40, 0.10), (FLOOR_R + 0.42, 0.0)], mat="plate", seg=64)
    ring_of(FLOOR_R - 0.012, FLOOR_R + 0.004, 0.036, 0.046, "glow-cyan", 64)
    for i in range(24):
        a = i * 15 + 7.5
        box((0.05, 0.20, 0.05), polar(FLOOR_R + 0.14, a, 0.13), (12, 0, -a), "steel", 0.008)
        box((0.16, 0.012, 0.014), polar(FLOOR_R + 0.045, a + 7.5, 0.085), (0, 0, -a - 7.5), "glow-magenta" if i % 2 else "glow-cyan")
    # Ribs and hoops outside the glass
    for i in range(1, 11):  # none in front: they would cross the text of the wall
        a = i * 30 + 15
        for rise in range(-24, 66, 6):
            mid = rise + 3
            box((0.075, 0.09, 2 * GLASS_R * math.tan(math.radians(3)) * 1.06), on_glass(a, mid, 0.075), (mid, 0, -a), "hull", 0.012)
            box((0.03, 0.03, 2 * GLASS_R * math.tan(math.radians(3)) * 1.02), on_glass(a, mid, 0.13), (mid, 0, -a), "plate")
        for rise in (-12, 18, 42):
            box((0.14, 0.10, 0.09), on_glass(a, rise, 0.085), (rise, 0, -a), "plate", 0.015)
    for rise, w in ((66, 0.09), (30, 0.045)):
        r, z = (GLASS_R + 0.09) * math.cos(math.radians(rise)), GLASS_Z + (GLASS_R + 0.09) * math.sin(math.radians(rise))
        ring_of(r - w, r + w, z - w * 0.7, z + w * 0.7, "plate", 48)
    r, z = (GLASS_R + 0.05) * math.cos(math.radians(66)), GLASS_Z + (GLASS_R + 0.05) * math.sin(math.radians(66))
    ring_of(r - 0.10, r - 0.085, z - 0.03, z - 0.01, "glow-magenta", 48)


def cabinet(deg: float, r: float, size: float, glow: str, second: str) -> None:
    """Arcade machine with a lit screen, marquee and controls, facing the dome."""
    x, y, _ = polar(r, deg)
    c, s = math.cos(math.radians(-deg)), math.sin(math.radians(-deg))
    yaw = -deg

    def at(a, b, z):  # b grows away from the player
        return (x + (a * c - b * s) * size, y + (a * s + b * c) * size, -0.12 + z * size)

    def put(dims, a, b, z, mat, tilt=0.0, bevel=0.0):
        box([d * size for d in dims], at(a, b, z), (tilt, 0, yaw), mat, bevel * size)

    put((0.66, 0.62, 0.86), 0, 0.10, 0.43, "hull", bevel=0.02)
    put((0.66, 0.26, 0.72), 0, 0.29, 1.20, "hull", bevel=0.02)
    put((0.70, 0.52, 0.24), 0, 0.12, 1.66, "plate", bevel=0.03)
    for sx in (-1, 1):  # side panels with a lit edge
        outline = [(-0.42, 0), (0.26, 0), (0.30, 0.92), (0.10, 1.05), (0.02, 1.48), (0.20, 1.62), (0.20, 1.82), (-0.42, 1.82)]
        prism([(a * size, b * size) for a, b in outline], 0.045 * size, at(sx * 0.36, 0, 0), (0, 0, yaw - 90), "plate", 0.008 * size)
        put((0.05, 0.012, 0.86), sx * 0.36, -0.285, 0.46, f"glow-{second}")
    put((0.60, 0.012, 0.17), 0, -0.145, 1.66, f"glow-{glow}")
    for i in range(4):
        put((0.10, 0.016, 0.07), -0.21 + i * 0.14, -0.148, 1.66, "dark")
    put((0.60, 0.03, 0.52), 0, 0.09, 1.25, "dark", -14)
    for i in range(7):  # picture on the screen: a pixel landscape
        h = (0.10, 0.22, 0.14, 0.30, 0.18, 0.26, 0.12)[(i * 3 + int(deg)) % 7]
        put((0.055, 0.012, h), -0.21 + i * 0.07, 0.022 + h * 0.125, 1.04 + h / 2, f"glow-{second}", -14)
    put((0.42, 0.012, 0.022), 0, 0.115, 1.44, f"glow-{glow}", -14)
    put((0.66, 0.34, 0.05), 0, -0.14, 0.92, "plate", 14, 0.012)
    cyl(0.014 * size, 0.10 * size, at(-0.18, -0.17, 0.99), mat="steel", seg=6)
    k.ball(0.032 * size, at(-0.18, -0.17, 1.05), mat="glow-red", seg=8)
    for i in range(4):
        cyl(0.024 * size, 0.02 * size, at(0.04 + (i % 2) * 0.09, -0.21 + (i // 2) * 0.08, 0.955 + (i // 2) * 0.02), (14, 0, yaw), "glow-amber" if i % 2 else f"glow-{glow}", 8)
    put((0.20, 0.012, 0.26), 0, -0.215, 0.46, "plate", bevel=0.01)
    for sx in (-0.045, 0.045):
        put((0.05, 0.012, 0.07), sx, -0.224, 0.50, "glow-orange")


def hall() -> None:
    ring_of(FLOOR_R + 0.4, HALL_R + 0.3, -0.2, -0.12, "hull", 48)
    for r, glow in ((2.85, "violet"), (5.6, "cyan")):
        ring_of(r, r + 0.03, -0.12, -0.112, f"glow-{glow}", 64)
    for i in range(16):  # wall panels and columns
        a = i * 22.5
        wide = 2 * HALL_R * math.tan(math.radians(11.25))
        for z0, z1 in ((-0.12, 1.9), (2.0, 4.1), (4.2, HALL_H)):
            box((wide * 0.96, 0.12, z1 - z0), polar(HALL_R + 0.1, a, (z0 + z1) / 2), (0, 0, -a), "hull", 0.03)
            if (i * 3 + int(z0)) % 4 == 0:
                for j in range(5):
                    box((wide * 0.5, 0.05, 0.05), polar(HALL_R, a, z0 + 0.6 + j * 0.13), (20, 0, -a), "steel")
        b = a + 11.25
        box((0.34, 0.36, HALL_H + 0.2), polar(HALL_R - 0.05, b, HALL_H / 2), (0, 0, -b), "plate", 0.04)
        box((0.035, 0.03, HALL_H * 0.86), polar(HALL_R - 0.24, b, HALL_H / 2), (0, 0, -b), "glow-violet" if i % 2 else "glow-magenta")
        # Roof beams that meet over the dome
        tube([polar(HALL_R - 0.2, b, HALL_H - 0.1), polar(4.5, b, HALL_H + 0.5), polar(1.2, b, HALL_H + 0.8)], 0.07, "plate", 5)
        tube([polar(HALL_R - 0.2, b, HALL_H - 0.7), polar(4.5, b, HALL_H + 0.05), polar(1.2, b, HALL_H + 0.4)], 0.045, "steel", 4)
    ring_of(1.0, 1.4, HALL_H + 0.3, HALL_H + 0.9, "plate", 24)
    ring_of(1.05, 1.32, HALL_H + 0.27, HALL_H + 0.30, "glow-white", 24)
    lathe([(0, HALL_H + 1.2), (HALL_R + 0.3, HALL_H + 0.9), (HALL_R + 0.3, HALL_H)], mat="dark", seg=32)
    for z in (2.0, 4.15):  # catwalks
        ring_of(HALL_R - 1.05, HALL_R, z - 0.07, z, "plate", 48)
        ring_of(HALL_R - 1.07, HALL_R - 1.05, z - 0.055, z - 0.02, "glow-cyan" if z < 3 else "glow-orange", 64)
        for h in (0.45, 0.9):
            ring_of(HALL_R - 1.045, HALL_R - 1.015, z + h - 0.015, z + h + 0.015, "steel", 48)
        for i in range(32):
            a = i * 11.25 + 5.6
            box((0.03, 0.03, 0.92), polar(HALL_R - 1.03, a, z + 0.45), (0, 0, -a), "plate")
        for i in range(16):
            a = i * 22.5 + 11.25
            tube([polar(HALL_R - 0.2, a, z - 0.75), polar(HALL_R - 0.95, a, z - 0.08)], 0.035, "steel", 5)


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--"]
    out = Path(args[0]) if args else k.MODELS / "pocket-ace" / "hall.glb"
    k.reset()
    with part("hall"):
        dome_frame()
        hall()
        colors = [("magenta", "cyan"), ("cyan", "magenta"), ("orange", "violet"), ("violet", "amber")]
        for i in range(9):  # between the ribs, and none in front, behind the text and the fight
            a = 60 + i * 30
            cabinet(a, 3.75 + (i % 2) * 0.35, 1.22 + (i % 3) * 0.06, *colors[i % 4])
    metal = roof.metal_material()
    k.finish_tiled(out, {s: metal for s in ("hull", "plate", "steel", "dark")}, {"hull": 1.5, "plate": 1.0, "steel": 0.8, "dark": 0.8}, distance=0.6)


main()
