"""Cover helpers that need no image model. Run with any Python that has Pillow (12+ reads the woff2 font).

    python scripts/build_covers.py layout out.png        # our own Cyber Blocks composition, used as --init
    python scripts/build_covers.py og render.png         # title + JPEG -> public/og-image.jpg
    python scripts/build_covers.py cover render.png NAME # JPEG -> public/games/NAME.jpg (1280x720)
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

PUBLIC = Path(__file__).resolve().parents[1] / "public"
CYAN, PINK, VIOLET, AMBER = (0, 245, 212), (255, 46, 151), (155, 93, 229), (255, 183, 3)


def glow(img: Image.Image, radius: int) -> Image.Image:
    return ImageChops.screen(img, img.filter(ImageFilter.GaussianBlur(radius)))


def cube(d: ImageDraw.ImageDraw, x: int, y: int, s: int, c: tuple[int, int, int]) -> None:
    dark = tuple(v // 3 for v in c)
    light = tuple(min(255, v + 90) for v in c)
    d.rectangle((x + 2, y + 2, x + s - 3, y + s - 3), fill=dark, outline=c, width=4)
    d.rectangle((x + 11, y + 11, x + s - 12, y + s - 12), fill=tuple(v * 2 // 3 for v in c), outline=light, width=2)


def layout() -> Image.Image:
    w, h, s = 1280, 720, 44
    img = Image.new("RGB", (w, h), (7, 6, 18))
    d = ImageDraw.Draw(img)
    for x, top in ((60, 0), (200, 90), (310, 150), (930, 150), (1040, 90), (1180, 0)):
        d.rectangle((x, top, x + 44, 420), fill=(62, 28, 120))
        d.rectangle((x, top, x + 8, 420), fill=VIOLET)
    d.rectangle((0, 420, w, h), fill=(5, 8, 20))
    for i in range(-30, 31):
        d.line((w // 2 + i * 45, 420, w // 2 + i * 190, h), fill=(0, 110, 120), width=2)
    y = 420.0
    step = 8.0
    while y < h:
        d.line((0, y, w, y), fill=(0, 110, 120), width=2)
        y += step
        step *= 1.45
    cols, x0, y0 = 9, w // 2 - 9 * s // 2, -14
    x1, y1 = x0 + cols * s, y0 + 15 * s
    d.rectangle((x0, 0, x1, y1), fill=(8, 12, 30))
    for i in range(cols + 1):
        d.line((x0 + i * s, 0, x0 + i * s, y1), fill=(28, 48, 84))
    for j in range(16):
        d.line((x0, y0 + j * s, x1, y0 + j * s), fill=(28, 48, 84))
    d.rectangle((x0 + 4 * s + 8, 5 * s, x0 + 5 * s - 8, y0 + 11 * s), fill=(0, 120, 130))
    rows = {14: "cacv.mpvc", 13: "vvcc.mmpa", 12: "a.cv..mpp", 11: "a......vp"}
    colors = {"c": CYAN, "a": AMBER, "v": VIOLET, "m": PINK, "p": (64, 150, 255)}
    for r, line in rows.items():
        for i, ch in enumerate(line):
            if ch in colors:
                cube(d, x0 + i * s, y0 + r * s, s, colors[ch])
    for c, cells in ((CYAN, ((3, 4), (4, 4), (5, 4), (4, 5))), (AMBER, ((0, 2), (1, 2), (1, 3), (0, 1))),
                     (PINK, ((7, 7), (8, 7), (7, 8), (7, 6))), (VIOLET, ((6, 1), (7, 1)))):
        for i, j in cells:
            cube(d, x0 + i * s, y0 + j * s, s, c)
    d.line((x0 - 8, 0, x0 - 8, y1 + 8, x1 + 8, y1 + 8, x1 + 8, 0), fill=CYAN, width=6)
    d.line((x0 - 22, 0, x0 - 22, y1 + 22, x1 + 22, y1 + 22, x1 + 22, 0), fill=PINK, width=6)
    return glow(img, 14)


def og(src: Path) -> Image.Image:
    img = Image.open(src).convert("RGB")
    w, h = img.size
    font = ImageFont.truetype(str(PUBLIC / "fonts/chakra-petch/chakra-petch-latin-700-normal.woff2"), 104)
    text = Image.new("RGB", img.size, (0, 0, 0))
    d = ImageDraw.Draw(text)
    x = w - 60 - max(d.textlength(t, font=font) for t in ("VR", "MINIGAMES"))
    d.text((x, h // 2 - 130), "VR", font=font, fill=(244, 245, 249))
    d.text((x, h // 2 - 20), "MINIGAMES", font=font, fill=CYAN)
    return ImageChops.screen(img, glow(text, 18))


def main() -> None:
    cmd, path = sys.argv[1], Path(sys.argv[2])
    if cmd == "layout":
        layout().save(path)
    elif cmd == "og":
        og(path).save(PUBLIC / "og-image.jpg", quality=90, optimize=True)
    elif cmd == "cover":
        img = Image.open(path).convert("RGB")
        if img.size != (1280, 720):
            raise SystemExit(f"{path}: expected 1280x720, got {img.size}")
        img.save(PUBLIC / "games" / f"{Path(sys.argv[3]).name}.jpg", quality=90, optimize=True)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
