"""The young of the Hive Mother and the web she throws. Each kind is told apart by its belly.

    python scripts/blender/build_ablast_spiders.py [hopper|weaver|bomb|spitter|nurse|web] [OUT_DIR]
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hard_surface_kit import MODELS, ball, box, curve, cyl, finish, lathe, part, reset, ring, shell, tube  # noqa: E402

BELLY = (0, 0.22, 0.09)


def ribs(r: float, scale, every: int = 45) -> None:
    """Dark cage around a glowing belly."""
    shell([(-178, 60), (178, 60), (178, 86), (-178, 86)], r + 0.013, 0.025, "plate", BELLY, scale, step=30)
    shell([(-176, -30), (176, -30), (176, -72), (-176, -72)], r + 0.010, 0.025, "hull", BELLY, scale, step=30)
    for az in range(0, 360, every):
        shell([(az - 5, -32), (az + 5, -32), (az + 5, 62), (az - 5, 62)], r + 0.011, 0.022, "hull", BELLY, scale, step=16)


def hopper_belly() -> None:
    k = (1, 1.1, 0.95)
    ball(0.165, BELLY, mat="glow-orange", seg=20, scale=k)
    ribs(0.165, k)


def weaver_belly() -> None:
    """Long and pointed, with the spool of its thread."""
    lathe([(0, -0.16), (0.085, -0.14), (0.125, -0.05), (0.12, 0.04), (0.07, 0.16), (0.025, 0.25), (0, 0.26)], (0, 0.24, 0.09), (-78, 0, 0), "hull", 16)
    for d, r in ((-0.06, 0.128), (0.02, 0.129), (0.10, 0.102)):
        ring(r, 0.016, (0, 0.24 + d * 0.98, 0.09 + d * 0.2), (-78, 0, 0), "glow-blue", 20)
    ball(0.032, (0, 0.50, 0.145), mat="glow-blue", seg=12)


def bomb_belly() -> None:
    """Swollen and about to burst, with a cap and a fuse."""
    at = (0, 0.26, 0.15)
    ball(0.225, at, mat="glow-red", seg=24)
    for rot in ((90, 0, 0), (90, 0, 60), (90, 0, 120)):
        ring(0.226, 0.013, at, rot, "dark", 28)
    ring(0.228, 0.022, at, (0, 0, 0), "plate", 28)
    lathe([(0, 0), (0.075, 0), (0.07, 0.04), (0.035, 0.055), (0.03, 0.09), (0, 0.09)], (0, 0.26, 0.365), mat="steel", seg=14)
    ball(0.032, (0, 0.26, 0.47), mat="glow-amber", seg=12)


def spitter_belly() -> None:
    """White silk sacs."""
    ball(0.13, BELLY, mat="dark", seg=18, scale=(1, 1.15, 0.9))
    for x, y, z, r in ((-0.085, 0.17, 0.15, 0.085), (0.085, 0.17, 0.15, 0.085), (0, 0.27, 0.19, 0.095), (-0.09, 0.31, 0.10, 0.075), (0.09, 0.31, 0.10, 0.075)):
        ball(r, (x, y, z), mat="glow-white", seg=14)
        ring(r * 0.98, 0.010, (x, y, z - r * 0.15), (0, 0, 0), "steel", 18)


def nurse_belly() -> None:
    """Flask of green medicine with a cross on top."""
    k = (1, 1.05, 0.9)
    ball(0.155, BELLY, mat="glow-green", seg=20, scale=k)
    ribs(0.155, k, 90)
    for size in ((0.15, 0.05, 0.035), (0.05, 0.15, 0.035)):
        box(size, (0, 0.21, 0.255), (8, 0, 0), "bone", 0.006)


BELLIES = {"hopper": hopper_belly, "weaver": weaver_belly, "bomb": bomb_belly, "spitter": spitter_belly, "nurse": nurse_belly}
EYES = {"hopper": "glow-red", "weaver": "glow-blue", "bomb": "glow-amber", "spitter": "glow-white", "nurse": "glow-green"}


def spider(kind: str) -> None:
    eyes = EYES[kind]
    with part("body"):
        c, k = (0, -0.02, 0), (1, 1.1, 0.75)
        ball(0.12, c, mat="dark", seg=16, scale=k)
        shell([(-80, 8), (80, 8), (110, 30), (60, 74), (-60, 74), (-110, 30)], 0.135, 0.025, "plate", c, k, step=20)
    with part("head", (0, -0.13, 0.01), "body"):
        c = (0, -0.17, 0.015)
        ball(0.085, c, mat="dark", seg=16)
        shell([(-75, 30), (0, 20), (75, 30), (90, 76), (-90, 76)], 0.096, 0.018, "plate", c, step=20)
        for s in (1, -1):
            for az, el, r in ((22, 4, 0.030), (56, 12, 0.019), (16, -24, 0.012)):
                a, e = math.radians(az * s), math.radians(el)
                ball(r, (c[0] + math.sin(a) * math.cos(e) * 0.082, c[1] - math.cos(a) * math.cos(e) * 0.082, c[2] + math.sin(e) * 0.082), mat=eyes, seg=10)
            tube(curve((s * 0.05, -0.19, 0.09), (s * 0.10, -0.20, 0.13), (s * 0.08, -0.23, 0.19), 6), [0.018, 0.016, 0.014, 0.010, 0.006, 0.002], "horn", 8)
        if kind == "spitter":
            # A barrel for a mouth
            cyl(0.034, 0.10, (0, -0.275, -0.03), (80, 0, 0), "steel", 12, chamfer=0.006)
            cyl(0.022, 0.01, (0, -0.327, -0.039), (80, 0, 0), "glow-white", 10)
    for s in (1, -1):
        side = "r" if s > 0 else "l"
        with part(f"fang_{side}", (s * 0.035, -0.23, -0.02), "head"):
            tube(curve((s * 0.035, -0.23, -0.03), (s * 0.06, -0.28, -0.05), (s * 0.015, -0.28, -0.11), 6), [0.015, 0.016, 0.014, 0.010, 0.006, 0.002], "steel", 8)
    with part("abdomen", (0, 0.08, 0.03), "body"):
        cyl(0.035, 0.08, (0, 0.09, 0.035), (75, 0, 0), "steel", 10)
        BELLIES[kind]()
    for s in (1, -1):
        for i, deg in enumerate((-42, 2, 46)):
            n, a = f"{'r' if s > 0 else 'l'}{i}", math.radians(deg)
            out = (s * math.cos(a), math.sin(a))
            hip = (s * 0.09, -0.02 + math.sin(a) * 0.09, 0)
            knee = (hip[0] + out[0] * 0.17, hip[1] + out[1] * 0.17, 0.17)
            foot = (hip[0] + out[0] * 0.33, hip[1] + out[1] * 0.33, -0.20)
            mid = tuple(p + (q - p) * 0.5 for p, q in zip(knee, foot))
            with part(f"leg_{n}", hip, "body"):
                ball(0.032, hip, mat="steel", seg=10)
                tube([hip, knee], [0.024, 0.024], "hull", 7)
            with part(f"claw_{n}", knee, f"leg_{n}"):
                ball(0.032, knee, mat="steel", seg=10)
                tube([knee, mid], [0.024, 0.030], "hull", 7)
                tube([mid, foot], [0.026, 0.003], "steel", 7)
                ring(0.029, 0.007, mid, (0, s * 20, s * deg), eyes, 10)


def web(spokes: int = 10, radius: float = 0.5, turns: int = 6) -> None:
    """Flat net that bulges towards the player (-Y), with a glowing weight at each corner."""
    def at(angle: float, r: float) -> tuple:
        return (math.cos(angle) * r, 0.22 * (r / radius) ** 2 * radius, math.sin(angle) * r)

    with part("body"):
        ball(0.035, (0, -0.01, 0), mat="glow-white", seg=10)
        for i in range(spokes):
            a, b = i / spokes * math.tau, (i + 1) / spokes * math.tau
            tube([at(a, radius * t / 5) for t in range(6)], [0.009] * 6, "glow-white", 5)
            ball(0.030, at(a, radius), mat="glow-cyan", seg=10)
            for k in range(1, turns + 1):
                r = radius * k / (turns + 0.3)
                tube([at(a + (b - a) * u / 4, r * (1 - 0.16 * math.sin(math.pi * u / 4))) for u in range(5)], [0.006] * 5, "glow-white", 4)


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--"]
    kinds = [*BELLIES, "web"]
    names = [a for a in args if a in kinds] or kinds
    folder = next((Path(a) for a in args if a not in kinds), MODELS / "ablast")
    for name in names:
        reset()
        web() if name == "web" else spider(name)
        finish(folder / f"spider-{name}.glb", 1024)


main()
