"""A-Blast drone: horned robot head with wings and two thruster legs, after the game's cover.

    blender -b -P scripts/blender/build_ablast_drone.py      (or python, with the bpy package)

Moving parts: wing_*, fin_* (hinges at the sides), leg_* (thrusters), jaw, eye_*. Side `r` is +X.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hard_surface_kit import MODELS, ball, box, curve, cyl, finish, lathe, mirror_x, part, prism, reset, ring, shell, tube  # noqa: E402

R = 0.30


def side_name(side: int) -> str:
    return "r" if side > 0 else "l"


def build_body() -> None:
    with part("body"):
        ball(R * 0.93, mat="dark", seg=28)
        # Face: glossy visor inside a frame of armor
        shell([(-46, -20), (-30, -34), (30, -34), (46, -20), (50, 8), (34, 20), (0, 9), (-34, 20), (-50, 8)], R * 0.965, 0.03, "visor")
        shell([(-54, 12), (-36, 25), (0, 13), (36, 25), (54, 12), (60, 34), (34, 47), (0, 40), (-34, 47), (-60, 34)], R * 1.06, 0.045, "plate")
        shell([(-7, 15), (7, 15), (9, 38), (0, 42), (-9, 38)], R * 1.10, 0.05, "steel")
        shell([(-4, 44), (4, 44), (8, 66), (-8, 66)], R * 1.04, 0.03, "glow-magenta")

        def half(s: int) -> None:
            shell([(s * 55, 8), (s * 50, -22), (s * 74, -26), (s * 74, 24), (s * 62, 32)], R * 1.03, 0.04, "hull")
            shell([(s * 36, 50), (s * 62, 37), (s * 76, 28), (s * 112, 28), (s * 112, 60), (s * 60, 72)], R * 1.02, 0.04, "hull")
            shell([(s * 6, 69), (s * 60, 75), (s * 120, 63), (s * 178, 60), (s * 178, 86), (s * 6, 86)], R * 1.0, 0.03, "plate")
            shell([(s * 110, 24), (s * 110, -30), (s * 176, -30), (s * 176, 54), (s * 118, 54)], R * 1.01, 0.04, "hull")
            shell([(s * 50, -28), (s * 76, -31), (s * 176, -35), (s * 176, -64), (s * 40, -64)], R * 1.0, 0.03, "plate")
            # Ear: hinge of the wings
            cyl(0.105, 0.07, (s * R * 0.98, 0, 0), (0, 90, 0), "hull", 24, chamfer=0.015)
            ring(0.082, 0.013, (s * (R + 0.032), 0, 0), (0, 90, 0), "glow-magenta", 28)
            cyl(0.058, 0.05, (s * (R + 0.03), 0, 0), (0, 90, 0), "steel", 16, chamfer=0.012)
            # Horn with its socket
            base = (s * 0.155, -0.10, 0.225)
            lathe([(0.0, -0.02), (0.062, -0.02), (0.066, 0.012), (0.05, 0.03), (0, 0.03)], base, (24, s * 28, 0), "steel", 18)
            path = curve(base, (s * 0.245, -0.15, 0.36), (s * 0.185, -0.175, 0.50), 9)
            tube(path, [0.047, 0.047, 0.043, 0.041, 0.036, 0.032, 0.024, 0.014, 0.003], "horn", 12)
            for i in (2, 4):
                radius = [0, 0, 0.0445, 0, 0.0375][i]
                tube([path[i] - (path[i + 1] - path[i]) * 0.12, path[i] + (path[i + 1] - path[i]) * 0.12], radius + 0.003, "dark", 12)

        mirror_x(half)
        # Back: exhaust and spine
        cyl(0.10, 0.06, (0, R * 0.98, 0.02), (90, 0, 0), "steel", 20, chamfer=0.012)
        cyl(0.07, 0.07, (0, R * 0.99, 0.02), (90, 0, 0), "glow-orange", 16)
        for z in (0.14, -0.10):
            box((0.10, 0.05, 0.05), (0, R * 0.96, z), mat="plate", bevel=0.01)


def build_jaw() -> None:
    with part("jaw", (0, -0.10, -0.13)):
        shell([(-40, -36), (-26, -30), (-13, -24), (13, -24), (26, -30), (40, -36), (28, -60), (-28, -60)], R * 1.09, 0.05, "plate")
        shell([(-11, -27), (11, -27), (8, -40), (-8, -40)], R * 1.13, 0.03, "steel")
        box((0.055, 0.02, 0.012), (0, -R * 0.80, -R * 0.86), (45, 0, 0), "glow-magenta")


def build_eye(s: int) -> None:
    at = (s * 0.118, -0.262, 0.008)
    with part(f"eye_{side_name(s)}", at):
        # Angry eye: high outside, low inside
        shell([(s * 10, -5), (s * 13, -12), (s * 28, -13), (s * 37, -3), (s * 38, 9)], R * 1.0, 0.012, "glow-orange", step=9)
        shell([(s * 14, -6), (s * 17, -10), (s * 27, -10), (s * 33, -2)], R * 1.007, 0.008, "glow-amber", step=9)


def blade(s: int, reach: float, width: float, rot, at, tip: float) -> None:
    """One wing blade that points away from the body, with a colored tip."""
    k = 1 - tip
    prism([(s * 0.0, -0.028), (s * 0.05, -width * 0.55), (s * reach * k, -width * 0.42), (s * reach * k, width * 0.30),
           (s * 0.07, width * 0.55), (s * 0.0, 0.03)], 0.026, at, rot, "hull", bevel=0.005)
    prism([(s * 0.07, -width * 0.25), (s * reach * (k - 0.08), -width * 0.18), (s * reach * (k - 0.08), width * 0.12),
           (s * 0.09, width * 0.28)], 0.036, at, rot, "plate", bevel=0.005)
    prism([(s * reach * (k + 0.015), -width * 0.42), (s * reach, -width * 0.05), (s * reach * (k + 0.03), width * 0.30)],
          0.020, at, rot, "glow-magenta")


def build_wings(s: int) -> None:
    n = side_name(s)
    hinge = (s * (R + 0.055), 0, 0.02)
    with part(f"wing_{n}", hinge):
        cyl(0.032, 0.075, (hinge[0] + s * 0.01, 0, 0.03), (0, 0, 0), "steel", 12, chamfer=0.006)
        blade(s, 0.36, 0.115, (0, -s * 34, s * 14), (hinge[0], 0, 0.035), 0.20)
    low = (s * (R + 0.05), 0, -0.035)
    with part(f"fin_{n}", low):
        cyl(0.026, 0.06, (low[0] + s * 0.01, 0, -0.03), (0, 0, 0), "steel", 12, chamfer=0.006)
        blade(s, 0.31, 0.10, (0, s * 14, s * 20), (low[0], 0, -0.035), 0.18)
        box((0.045, 0.03, 0.035), (low[0] + s * 0.105, -0.012, -0.06), (0, s * 14, s * 20), "glow-orange", 0.004)


def build_leg(s: int) -> dict:
    hip = (s * 0.125, 0.02, -0.235)
    foot = (s * 0.175, 0.045, -0.345)
    with part(f"leg_{side_name(s)}", hip):
        ball(0.045, hip, mat="steel", seg=14)
        tube([hip, ((hip[0] + foot[0]) / 2 + s * 0.012, hip[1], (hip[2] + foot[2]) / 2), (foot[0], foot[1], foot[2] + 0.05)], 0.024, "dark", 10)
        lathe([(0, 0.055), (0.034, 0.055), (0.060, 0.030), (0.066, -0.015), (0.060, -0.045), (0.046, -0.075), (0.036, -0.075), (0.028, -0.045), (0, -0.04)],
              foot, (14, -s * 18, 0), "plate", 18)
        lathe([(0, 0.006), (0.034, 0.0), (0.030, -0.008), (0, -0.008)], (foot[0] - s * 0.012, foot[1] - 0.012, foot[2] - 0.045), (14, -s * 18, 0), "glow-amber", 14)
        ring(0.064, 0.007, (foot[0], foot[1], foot[2] + 0.004), (14, -s * 18, 0), "glow-orange", 18)
    return {f"nozzle_{side_name(s)}": (f"leg_{side_name(s)}", (foot[0] + s * -0.022, foot[1] - 0.018, foot[2] - 0.075))}


def main() -> None:
    reset()
    build_body()
    build_jaw()
    nozzles: dict = {}

    def half(s: int) -> None:
        build_eye(s)
        build_wings(s)
        nozzles.update(build_leg(s))

    mirror_x(half)
    out = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else MODELS / "ablast" / "drone.glb"
    finish(out, 1024, empties=nozzles)


main()
