"""Draw the Nekovolt cat as public/favicon.ico and public/apple-touch-icon.png.

Same drawing as public/favicon.svg and the brand-mark component. Needs Pillow.
"""

import math
from pathlib import Path

from PIL import Image, ImageDraw

PUBLIC = Path(__file__).resolve().parent.parent / "public"
NIGHT = (19, 26, 58, 255)
YELLOW = (255, 225, 77, 255)
UNITS = 64
SCALE = 16


def corner(cx: float, cy: float, start: int) -> list[tuple[float, float]]:
    """A quarter circle of radius 18, from `start` degrees."""
    return [
        (cx + 18 * math.cos(math.radians(start + step)), cy + 18 * math.sin(math.radians(start + step)))
        for step in range(0, 91, 3)
    ]


FACE = [(8, 8), (22, 19), (42, 19), (56, 8), *corner(38, 38, 0), *corner(26, 38, 90)]
BOLT = [(24, 25), (17, 36), (22, 36), (20, 44), (27, 33), (22, 33)]
NOSE = [(28.5, 45), (35.5, 45), (32, 49)]


def draw(rounded: bool) -> Image.Image:
    """The cat on a night blue tile. iOS rounds the corners of its icon by itself."""
    image = Image.new("RGBA", (UNITS * SCALE, UNITS * SCALE), (0, 0, 0, 0))
    pen = ImageDraw.Draw(image)
    size = UNITS * SCALE - 1
    pen.rounded_rectangle((0, 0, size, size), radius=14 * SCALE if rounded else 0, fill=NIGHT)

    def place(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
        return [((6.4 + 0.8 * x) * SCALE, (6.4 + 0.8 * y) * SCALE) for x, y in points]

    face = place(FACE)
    pen.polygon(face, fill=YELLOW)
    edge = 2 * 0.8 * SCALE
    for (x1, y1), (x2, y2) in zip(face, face[1:] + face[:1]):
        pen.line((x1, y1, x2, y2), fill=YELLOW, width=round(edge * 2))
        pen.ellipse((x1 - edge, y1 - edge, x1 + edge, y1 + edge), fill=YELLOW)
    for shape in (BOLT, [(UNITS - x, y) for x, y in BOLT], NOSE):
        pen.polygon(place(shape), fill=NIGHT)
    return image


if __name__ == "__main__":
    draw(rounded=True).resize((256, 256), Image.LANCZOS).save(
        PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (256, 256)]
    )
    draw(rounded=False).convert("RGB").resize((180, 180), Image.LANCZOS).save(PUBLIC / "apple-touch-icon.png")
