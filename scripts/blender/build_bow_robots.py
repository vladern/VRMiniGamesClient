"""Volt Bow raiders: the machines of the neon street that woke up and walk to the gate.

    python scripts/blender/build_bow_robots.py [NAME ...]      gacha, guard, brute

gacha: capsule-toy machine. guard: vending machine behind its own steel shutter. brute: horned claw machine.
Parts: body, head, arm_l, arm_r, leg_l, leg_r and, only in the guard, shield. Side `r` is +X. They look to -Y (+Z in the game)
and stand on the height 0.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import MODELS, ball, box, curve, cyl, finish, lathe, mirror_x, part, prism, reset, ring, tube  # noqa: E402


def side_name(side: int) -> str:
    return "r" if side > 0 else "l"


def leg(s: int, hip_x: float, hip_z: float, size: float = 1.0, glow: str = "orange") -> None:
    """Piston leg with a wide foot."""
    x = s * hip_x
    with part(f"leg_{side_name(s)}", (x, 0, hip_z)):
        ball(0.075 * size, (x, 0, hip_z), mat="steel", seg=14)
        knee = (x + s * 0.02 * size, -0.05 * size, hip_z * 0.54)
        tube([(x, 0, hip_z), knee], [0.05 * size, 0.042 * size], "dark", 10)
        cyl(0.062 * size, 0.10 * size, knee, (0, 90, 0), "plate", 14, chamfer=0.012 * size)
        cyl(0.066 * size, 0.03 * size, knee, (0, 90, 0), f"glow-{glow}", 14)
        ankle = (x + s * 0.02 * size, 0, 0.10 * size)
        tube([knee, ankle], [0.055 * size, 0.07 * size], "hull", 10)
        box((0.20 * size, 0.32 * size, 0.09 * size), (x + s * 0.02 * size, -0.05 * size, 0.045 * size), mat="plate", bevel=0.018 * size, taper=(0.8, 0.75))
        box((0.15 * size, 0.03 * size, 0.022 * size), (x + s * 0.02 * size, -0.205 * size, 0.05 * size), mat=f"glow-{glow}")


def arm(s: int, x: float, z: float, reach: float, size: float = 1.0, glow: str = "orange") -> None:
    """Jointed arm that ends in a three-finger claw. It hangs a little forward."""
    x *= s
    with part(f"arm_{side_name(s)}", (x, 0, z)):
        ball(0.085 * size, (x, 0, z), mat="plate", seg=16)
        ring(0.075 * size, 0.012 * size, (x + s * 0.035 * size, 0, z), (0, 90, 0), f"glow-{glow}", 18)
        elbow = (x + s * 0.09 * size, 0.02, z - reach * 0.48)
        hand = (x + s * 0.05 * size, -0.17 * size, z - reach * 0.92)
        tube([(x, 0, z), elbow], [0.042 * size, 0.036 * size], "dark", 10)
        ball(0.055 * size, elbow, mat="steel", seg=12)
        tube([elbow, hand], [0.05 * size, 0.066 * size], "hull", 12)
        cyl(0.075 * size, 0.05 * size, hand, (24, 0, 0), "steel", 14, chamfer=0.01 * size)
        for dx, dy in ((-0.05, -0.03), (0.05, -0.03), (0.0, 0.055)):
            base = (hand[0] + dx * size, hand[1] + dy * size, hand[2])
            mid = (hand[0] + dx * 1.9 * size, hand[1] + (dy * 1.9 - 0.02) * size, hand[2] - 0.08 * size)
            tip = (hand[0] + dx * 0.7 * size, hand[1] + (dy * 0.7 - 0.04) * size, hand[2] - 0.17 * size)
            tube(curve(base, mid, tip, 5), [0.022 * size, 0.022 * size, 0.019 * size, 0.014 * size, 0.005 * size], "plate", 6)


def gacha() -> None:
    """Capsule-toy machine: square steel body with its crank, and a glass dome full of glowing capsules."""
    with part("body"):
        box((0.56, 0.46, 0.60), (0, 0, 0.82), mat="hull", bevel=0.05, taper=(0.92, 0.92))
        box((0.60, 0.50, 0.07), (0, 0, 0.54), mat="plate", bevel=0.02)
        box((0.54, 0.45, 0.06), (0, 0, 1.12), mat="steel", bevel=0.018)
        box((0.44, 0.04, 0.44), (0, -0.225, 0.83), mat="plate", bevel=0.012)
        cyl(0.105, 0.05, (0, -0.255, 0.90), (90, 0, 0), "steel", 20, chamfer=0.012)
        box((0.17, 0.04, 0.035), (0, -0.29, 0.90), (0, 32, 0), "plate", 0.008)
        ring(0.125, 0.010, (0, -0.247, 0.90), (90, 0, 0), "glow-orange", 24)
        box((0.20, 0.04, 0.10), (0, -0.24, 0.685), mat="dark", bevel=0.01)
        box((0.16, 0.015, 0.02), (0, -0.262, 0.745), mat="glow-amber")
        for z in (0.70, 0.78, 0.86, 0.94):
            box((0.30, 0.03, 0.028), (0, 0.235, z), (18, 0, 0), "steel")
        for s in (-1, 1):
            box((0.03, 0.30, 0.34), (s * 0.275, 0, 0.83), mat="plate", bevel=0.01)
            box((0.02, 0.20, 0.03), (s * 0.292, 0, 0.92), mat="glow-orange")
    with part("head", (0, 0, 1.15)):
        lathe([(0, 1.14), (0.22, 1.14), (0.245, 1.17), (0.245, 1.20), (0.20, 1.215), (0, 1.215)], mat="steel", seg=24)
        ball(0.232, (0, 0, 1.37), mat="visor", seg=26)
        spots = [(-30, -14), (4, -22), (36, -10), (-52, 14), (52, 20), (-16, 30), (22, 34), (90, -8), (-90, -6), (128, 12), (-130, 16), (180, 0), (150, -24), (-152, -20)]
        import math
        for i, (a, e) in enumerate(spots):  # capsules pressed against the glass
            a, e = math.radians(a), math.radians(e)
            at = (0.198 * math.sin(a) * math.cos(e), -0.198 * math.cos(a) * math.cos(e), 1.37 + 0.198 * math.sin(e))
            ball(0.056, at, mat=("glow-orange", "glow-magenta", "glow-amber")[i % 3], seg=10)
        # Angry eyes in front of the glass
        for s in (-1, 1):
            box((0.10, 0.03, 0.034), (s * 0.072, -0.226, 1.392), (0, -s * 20, -s * 16), "glow-red", 0.006)
            box((0.125, 0.045, 0.03), (s * 0.074, -0.225, 1.424), (0, -s * 20, -s * 16), "steel", 0.006)
        lathe([(0, 1.625), (0.07, 1.62), (0.13, 1.575), (0.135, 1.55), (0, 1.55)], mat="plate", seg=20)
        cyl(0.03, 0.07, (0, 0, 1.655), mat="steel", seg=10)
        ball(0.028, (0, 0, 1.70), mat="glow-red", seg=10)
    mirror_x(lambda s: (leg(s, 0.17, 0.52), arm(s, 0.35, 1.00, 0.56)))


def guard() -> None:
    """Vending machine that carries its own roller shutter as a shield."""
    with part("body"):
        box((0.66, 0.42, 0.78), (0, 0, 0.92), mat="hull", bevel=0.035)
        box((0.70, 0.46, 0.06), (0, 0, 0.55), mat="plate", bevel=0.018)
        box((0.50, 0.04, 0.50), (-0.05, -0.205, 0.98), mat="visor", bevel=0.01)
        for row in range(3):
            z = 0.80 + row * 0.155
            box((0.48, 0.02, 0.014), (-0.05, -0.232, z), mat="steel")
            for i in range(5):  # cans
                cyl(0.030, 0.09, (-0.235 + i * 0.093, -0.222, z + 0.056), mat=("glow-violet", "glow-magenta", "glow-cyan")[(i + row) % 3], seg=10)
        box((0.07, 0.03, 0.42), (0.265, -0.215, 0.98), mat="plate", bevel=0.008)
        for i in range(4):
            box((0.04, 0.02, 0.03), (0.265, -0.235, 0.86 + i * 0.08), mat="glow-violet")
        box((0.34, 0.03, 0.10), (-0.05, -0.215, 0.655), mat="dark", bevel=0.01)
        for z in (0.72, 0.84, 0.96, 1.08):
            box((0.44, 0.03, 0.03), (0, 0.215, z), (18, 0, 0), "steel")
    with part("head", (0, 0, 1.33)):
        cyl(0.09, 0.09, (0, 0, 1.345), mat="steel", seg=16, chamfer=0.01)
        box((0.46, 0.34, 0.26), (0, 0, 1.51), mat="plate", bevel=0.045)
        box((0.40, 0.04, 0.16), (0, -0.165, 1.51), mat="visor", bevel=0.012)
        for s in (-1, 1):
            box((0.11, 0.03, 0.036), (s * 0.088, -0.188, 1.515), (0, -s * 18, 0), "glow-violet", 0.006)
            cyl(0.07, 0.05, (s * 0.24, 0, 1.51), (0, 90, 0), "steel", 16, chamfer=0.01)
            ring(0.055, 0.009, (s * 0.267, 0, 1.51), (0, 90, 0), "glow-violet", 16)
        box((0.30, 0.03, 0.03), (0, -0.15, 1.655), mat="glow-magenta")
        box((0.38, 0.28, 0.03), (0, 0, 1.65), mat="steel", bevel=0.01)
    mirror_x(lambda s: (leg(s, 0.19, 0.52, 1.05, "violet"), arm(s, 0.41, 1.12, 0.56, 1.05, "violet")))
    with part("shield", (0, -0.44, 0.90)):
        for i in range(9):  # slats of the shutter
            box((0.86, 0.05, 0.098), (0, -0.44 - (0.02 if i % 2 else 0), 0.50 + i * 0.105), mat="plate" if i % 2 else "steel", bevel=0.012)
        for s in (-1, 1):
            box((0.07, 0.10, 1.04), (s * 0.45, -0.44, 0.92), mat="hull", bevel=0.018)
            box((0.02, 0.012, 0.90), (s * 0.45, -0.495, 0.92), mat="glow-violet")
        box((0.98, 0.12, 0.09), (0, -0.44, 1.44), mat="hull", bevel=0.025)
        box((0.98, 0.10, 0.07), (0, -0.44, 0.42), mat="hull", bevel=0.02)
        prism([(0, 0.17), (0.15, 0), (0, -0.17), (-0.15, 0)], 0.03, (0, -0.485, 0.94), mat="dark", bevel=0.006)
        prism([(0, 0.11), (0.095, 0), (0, -0.11), (-0.095, 0)], 0.03, (0, -0.497, 0.94), mat="glow-magenta")
        box((0.5, 0.05, 0.05), (0, -0.39, 1.08), mat="dark")


def brute() -> None:
    """Horned claw machine, almost twice as tall as the others. Its glass box is the weak point."""
    with part("body"):
        box((1.10, 0.86, 0.72), (0, 0, 1.22), mat="hull", bevel=0.07, taper=(1.08, 1.05))
        box((0.92, 0.70, 0.26), (0, 0, 0.80), mat="dark", bevel=0.05)
        prism([(-0.48, 0.26), (0.48, 0.26), (0.36, -0.30), (-0.36, -0.30)], 0.12, (0, -0.45, 1.26), mat="plate", bevel=0.03)
        cyl(0.17, 0.10, (0, -0.52, 1.27), (90, 0, 0), "steel", 24, chamfer=0.02)
        cyl(0.12, 0.12, (0, -0.52, 1.27), (90, 0, 0), "glow-red", 20)
        ring(0.205, 0.016, (0, -0.515, 1.27), (90, 0, 0), "glow-orange", 28)
        for s in (-1, 1):
            box((0.10, 0.03, 0.26), (s * 0.33, -0.525, 1.28), (0, s * 10, 0), "glow-orange", 0.01)
            box((0.34, 0.94, 0.16), (s * 0.55, 0, 1.60), (0, s * 14, 0), "plate", 0.045)
            box((0.05, 0.70, 0.03), (s * 0.72, 0, 1.62), (0, s * 14, 0), "glow-red")
            cyl(0.10, 0.34, (s * 0.26, 0.47, 1.36), mat="steel", seg=14, chamfer=0.02)
            cyl(0.07, 0.36, (s * 0.26, 0.47, 1.36), mat="glow-orange", seg=12)
        for z in (0.98, 1.08):
            box((0.62, 0.05, 0.045), (0, -0.43, z), mat="steel")
    with part("head", (0, 0, 1.62)):
        box((0.74, 0.62, 0.10), (0, 0, 1.68), mat="steel", bevel=0.025)
        box((0.58, 0.48, 0.44), (0, 0, 1.94), mat="visor", bevel=0.02)
        for sx in (-1, 1):
            for sy in (-1, 1):
                box((0.06, 0.06, 0.48), (sx * 0.30, sy * 0.25, 1.95), mat="plate", bevel=0.012)
        box((0.76, 0.64, 0.13), (0, 0, 2.22), mat="hull", bevel=0.035)
        box((0.50, 0.03, 0.045), (0, -0.325, 2.22), mat="glow-orange")
        for i, (x, z) in enumerate(((-0.19, 1.775), (-0.06, 1.79), (0.07, 1.775), (0.19, 1.785), (-0.125, 1.865), (0.0, 1.875), (0.13, 1.87))):
            ball(0.066, (x, -0.215, z), mat=("glow-orange", "glow-red", "glow-amber")[i % 3], seg=10)  # prizes
            ball(0.066, (-x, 0.215, z), mat=("glow-amber", "glow-orange", "glow-red")[i % 3], seg=8)
        for s in (-1, 1):
            box((0.17, 0.04, 0.05), (s * 0.125, -0.25, 2.035), (0, -s * 22, 0), "glow-red", 0.008)
            base = (s * 0.33, -0.04, 2.24)
            cyl(0.095, 0.10, base, (0, s * 50, 0), "steel", 16, chamfer=0.015)
            tube(curve(base, (s * 0.72, -0.10, 2.26), (s * 0.62, -0.22, 2.72), 9), [0.08, 0.08, 0.075, 0.068, 0.058, 0.046, 0.034, 0.02, 0.004], "horn", 12)
    mirror_x(lambda s: (leg(s, 0.32, 0.78, 1.75, "red"), arm(s, 0.76, 1.52, 0.98, 1.75, "red")))


BUILDERS = {"gacha": gacha, "guard": guard, "brute": brute}


def main() -> None:
    names = [a for a in sys.argv[1:] if a in BUILDERS] or list(BUILDERS)
    for name in names:
        reset()
        k.DETAIL_SCALE = 0.9
        k.WEAR_RADIUS = 0.014
        BUILDERS[name]()
        finish(MODELS / "volt-bow" / f"{name}.glb", 1024)


main()
