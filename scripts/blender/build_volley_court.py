"""Rooftop court of Cyber Volley after the game's cover: wet floor with its lines, stands, light towers and railing.

    python build_volley_court.py [OUT.glb]

The player is at the origin and looks to -Z (+Y here); the table is centered at z = -1.22. The steps of the stands must
match `buildArenaLayout` (volley-arena-layout.ts), which seats the crowd on them.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import box, cyl, part, prism  # noqa: E402
import roof_parts as roof  # noqa: E402

CENTER_Y = 1.22
FIRST_R, DEPTH, RISE, TIERS, ARC = 7.2, 0.9, 0.34, 4, 290.0
HALF = 12.0


def polar(r: float, deg: float, z: float = 0.0) -> tuple:
    """Angle 0 is in front of the player."""
    a = math.radians(deg)
    return (r * math.sin(a), CENTER_Y + r * math.cos(a), z)


def arc(r0: float, r1: float, z0: float, z1: float, mat: str, span=ARC, middle=0.0, bevel=0.0, seg=58, gap=0.0) -> None:
    n = max(1, round(seg * span / ARC))
    for i in range(n):
        a = middle - span / 2 + span * (i + 0.5) / n
        r = r1 if r1 - r0 > 0.2 else (r0 + r1) / 2
        wide = 2 * r * math.tan(math.radians(span / n) / 2) - gap
        box((wide, r1 - r0, z1 - z0), polar((r0 + r1) / 2, a, (z0 + z1) / 2), (0, 0, -a), mat, bevel)


def stands() -> None:
    for t in range(TIERS):
        r, z = FIRST_R + t * DEPTH, 0.35 + t * RISE
        arc(r, r + DEPTH, z - 0.09, z, "plate")
        arc(r + 0.05, r + 0.11, (z - RISE if t else 0), z - 0.09, "hull")
        arc(r - 0.012, r + 0.02, z - 0.062, z - 0.034, "glow-cyan" if t % 2 == 0 else "glow-magenta")
    top = 0.35 + (TIERS - 1) * RISE
    outer = FIRST_R + TIERS * DEPTH
    arc(outer, outer + 0.14, 0, top + 0.55, "hull")
    arc(outer - 0.02, outer + 0.18, top + 0.55, top + 0.62, "steel")
    arc(outer - 0.05, outer - 0.03, top + 0.50, top + 0.53, "glow-violet")
    # Ends of the stands
    for s in (-1, 1):
        for t in range(TIERS):
            r, z = FIRST_R + (t + 0.5) * DEPTH, 0.35 + t * RISE
            box((0.1, DEPTH, z), polar(r, s * (ARC / 2 + 0.35), z / 2), (0, 0, -s * ARC / 2), "hull")
    # Wall between the court and the stands: panels with LED strips
    arc(FIRST_R - 0.46, FIRST_R - 0.30, 0.0, 0.62, "hull", bevel=0.015, gap=0.02)
    arc(FIRST_R - 0.50, FIRST_R - 0.26, 0.62, 0.68, "steel", bevel=0.012)
    arc(FIRST_R - 0.475, FIRST_R - 0.455, 0.555, 0.58, "glow-cyan")
    arc(FIRST_R - 0.475, FIRST_R - 0.455, 0.06, 0.08, "glow-cyan")
    for i in range(29):
        a = -ARC / 2 + ARC * (i + 0.5) / 29
        box((0.12, 0.10, 0.62), polar(FIRST_R - 0.47, a + ARC / 58, 0.31), (0, 0, -a - ARC / 58), "plate", 0.015)
        color = ("magenta", "cyan", "violet")[i % 3]
        for j in range(5):  # LED sign: bars of different lengths
            w = 0.95 - ((i * 7 + j * 5) % 5) * 0.16
            box((w, 0.012, 0.045), polar(FIRST_R - 0.468, a, 0.17 + j * 0.078), (0, 0, -a), f"glow-{color}")


def court() -> None:
    y = CENTER_Y
    for hx, y0, y1, w in ((3.4, -2.6, 5.4, 0.055), (1.5, y - 1.75, y + 1.75, 0.03)):
        color = "glow-white" if hx > 2 else "glow-cyan"
        for x in (-hx, hx):
            box((w, y1 - y0, 0.012), (x, (y0 + y1) / 2, 0.006), mat=color)
        for yy in (y0, y1):
            box((hx * 2 + w, w, 0.012), (0, yy, 0.006), mat=color)
    for s in (-1, 1):  # service line at each side of the table
        box((1.9 - 0.05, 0.04, 0.012), (s * 2.45, y, 0.006), mat="glow-white")
    roof.floor_ring(0, y, 5.6, 5.6, "magenta", 0.022)
    # Bollards at the corners of the court
    for x in (-3.4, 3.4):
        for yy in (-2.6, 5.4):
            prism([(-0.13, 0), (0.13, 0), (0.09, 0.55), (-0.09, 0.55)], 0.2, (x, yy, 0), mat="hull", bevel=0.02)
            box((0.2, 0.22, 0.035), (x, yy, 0.45), mat="glow-cyan")
            box((0.26, 0.28, 0.05), (x, yy, 0.57), mat="plate", bevel=0.012)
    # Base under the table
    box((1.5, 2.0, 0.05), (0, y, 0.025), mat="hull", bevel=0.02)
    for x in (-0.76, 0.76):
        box((0.02, 1.9, 0.02), (x, y, 0.03), mat="glow-cyan")


def lamps(deg: float, height: float) -> None:
    x, y, _ = polar(FIRST_R + TIERS * DEPTH + 0.45, deg)
    roof.truss(x, y, 0, height, 0.5)
    box((1.9, 0.12, 1.0), (x, y, height + 0.35), (12, 0, 180 - deg), "hull", 0.03)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    for i in range(4):
        for j in range(2):
            u, z = (i - 1.5) * 0.44, height + 0.12 + j * 0.44
            # In front of the panel, that looks at the table
            px, py = x + u * c - s * 0.13, y - u * s - c * 0.13
            cyl(0.17, 0.12, (px, py, z), (90 - 12, 0, -deg), "steel", 14, chamfer=0.02)
            cyl(0.135, 0.02, (px - s * 0.065, py - c * 0.065, z), (90 - 12, 0, -deg), "glow-white", 14)


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--"]
    out = Path(args[0]) if args else k.MODELS / "volley" / "court.glb"
    k.reset()
    with part("court"):
        roof.wet_floor(HALF, 0.6)
        roof.fence(HALF, "cyan", 2.0)
        stands()
        court()
        for deg, h in ((-34, 5.2), (34, 5.2), (-98, 4.6), (98, 4.6)):
            lamps(deg, h)
        roof.cooler(-3.6, -9.8, 180, (2.0, 1.2, 1.3))
        roof.cooler(3.4, -10.2, 180)
        roof.cooler(-1.2, -10.6, 180, (1.4, 0.9, 0.8))
    metal = roof.metal_material()
    k.finish_tiled(out, {**{s: metal for s in ("hull", "plate", "steel", "dark")}, "rock": roof.floor_material()},
                   {"hull": 1.6, "plate": 1.2, "steel": 0.9, "dark": 0.9}, distance=0.9)


main()
