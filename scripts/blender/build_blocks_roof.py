"""Rooftop of Cyber Blocks after the game's cover: wet floor, railing, machines, the plinth of the board and its neon sign.

    python build_blocks_roof.py [OUT.glb]

In the game the player is at the origin and looks to -Z (+Y here); the board stands at z = -4.5, 3 m wide, from 0.35 to 4.35 m high.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hard_surface_kit as k  # noqa: E402
from hard_surface_kit import box, cyl, lathe, part, prism  # noqa: E402
import roof_parts as roof  # noqa: E402

BOARD_Y = 4.6


def plinth() -> None:
    """Base of the board: two steps with lights, and what holds the glass."""
    box((5.1, 2.9, 0.10), (0, BOARD_Y, 0.05), mat="hull", bevel=0.03)
    box((4.6, 2.4, 0.20), (0, BOARD_Y, 0.20), mat="plate", bevel=0.05)
    box((3.9, 1.7, 0.03), (0, BOARD_Y, 0.31), mat="dark", bevel=0.01)
    for y in (-1.21, 1.21):
        box((4.3, 0.025, 0.035), (0, BOARD_Y + y, 0.235), mat="glow-cyan")
    for x in (-2.31, 2.31):
        box((0.025, 2.1, 0.035), (x, BOARD_Y, 0.235), mat="glow-cyan")
    for y in (-1.46, 1.46):
        box((4.8, 0.022, 0.025), (0, BOARD_Y + y, 0.05), mat="glow-magenta")
    for x in (-2.56, 2.56):
        box((0.022, 2.6, 0.025), (x, BOARD_Y, 0.05), mat="glow-magenta")
    for i in range(9):
        box((0.26, 0.03, 0.07), (-1.76 + i * 0.44, BOARD_Y - 1.21, 0.165), mat="dark", bevel=0.008)
    for s in (-1, 1):
        # Clamps at the foot of the rails, and a cable box behind
        prism([(-0.22, 0.0), (0.22, 0.0), (0.13, 0.42), (-0.10, 0.42)], 0.5, (s * 1.86, BOARD_Y - 0.2, 0.31), mat="hull", bevel=0.03)
        box((0.03, 0.28, 0.05), (s * 2.02, BOARD_Y - 0.2, 0.42), mat="glow-magenta")
        box((0.5, 0.36, 0.5), (s * 1.6, BOARD_Y + 0.85, 0.55), mat="hull", bevel=0.03)
        roof.pipe([(s * 1.6, BOARD_Y + 1.03, 0.5), (s * 1.6, BOARD_Y + 1.9, 0.5), (s * 1.6, BOARD_Y + 1.9, 0.07), (s * 1.6, 8.6, 0.07)], 0.05)


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--"]
    out = Path(args[0]) if args else k.MODELS / "blocks" / "roof.glb"
    k.reset()
    with part("roof"):
        roof.wet_floor(9)
        roof.fence(9, "cyan")
        plinth()
        roof.neon_sign("CYBER", "BLOCKS", 0, 8.3, 6.95, 5.4, 2.7)
        roof.floor_ring(0, BOARD_Y - 0.3, 3.3, 2.2, "magenta", 0.022)
        roof.floor_ring(0, BOARD_Y - 0.4, 4.1, 2.9, "cyan", 0.022)
        roof.grating(-3.6, 1.7, 1.5, 2.6, 24)
        roof.grating(3.6, 1.7, 1.5, 2.6, -24)
        roof.cooler(-6.9, 5.4, 60)
        roof.cooler(-7.2, 3.2, 90, (1.9, 1.1, 1.2))
        roof.cooler(7.0, 5.9, -65)
        roof.cooler(6.6, -4.5, 180, (2.0, 1.2, 1.3))
        roof.cooler(-5.5, -6.5, 200)
        roof.pipe([(-8.5, 7.6, 0.16), (-3.6, 7.6, 0.16), (-3.6, 8.7, 0.16)], 0.07)
        roof.pipe([(-8.5, 7.85, 0.16), (-3.35, 7.85, 0.16), (-3.35, 8.7, 0.16)], 0.045)
        roof.pipe([(8.5, 7.7, 0.16), (3.5, 7.7, 0.16), (3.5, 8.7, 0.16)], 0.07)
        # Way down to the building, behind the player
        box((3.2, 2.6, 2.7), (2.4, -7.2, 1.35), mat="hull", bevel=0.05)
        box((3.5, 2.9, 0.14), (2.4, -7.2, 2.75), mat="plate", bevel=0.03)
        box((1.1, 0.08, 2.1), (2.4, -5.88, 1.05), mat="plate", bevel=0.02)
        for x in (1.76, 3.04):
            box((0.04, 0.04, 2.2), (x, -5.86, 1.1), mat="glow-cyan")
        box((1.32, 0.04, 0.04), (2.4, -5.86, 2.2), mat="glow-cyan")
        # Mushroom vents and a dish
        for x, y in ((-6.0, 7.0), (5.6, 7.1), (-7.6, 0.6), (7.7, 1.8), (-3, -7.4)):
            cyl(0.17, 0.5, (x, y, 0.25), mat="plate", seg=12)
            lathe([(0, 0.76), (0.2, 0.7), (0.33, 0.56), (0.33, 0.5), (0.17, 0.5)], (x, y, 0), mat="steel", seg=14)
        cyl(0.06, 1.5, (7.7, 7.6, 0.75), mat="plate", seg=8)
        lathe([(0, 0), (0.35, 0.05), (0.62, 0.2), (0.75, 0.38), (0.71, 0.38), (0.58, 0.23), (0.33, 0.09), (0, 0.04)], (7.7, 7.5, 1.6), (50, 0, 30), "steel", 20)
    metal = roof.metal_material()
    k.finish_tiled(out, {**{s: metal for s in ("hull", "plate", "steel", "dark")}, "rock": roof.floor_material()},
                   {"hull": 1.6, "plate": 1.2, "steel": 0.9, "dark": 0.9}, distance=0.9)


main()
