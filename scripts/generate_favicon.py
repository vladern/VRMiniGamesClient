"""Draw the site icon (a neon VR visor, original artwork) and write public/favicon.ico.

Run with any Python that has Pillow:
    python scripts/generate_favicon.py [--preview out.png]
"""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SIZE = 1024
BG = (9, 10, 16, 255)
CYAN = (0, 245, 212, 255)
PINK = (255, 46, 151, 255)


def draw_icon() -> Image.Image:
    icon = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(icon).rounded_rectangle((0, 0, SIZE - 1, SIZE - 1), 220, fill=BG)

    art = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(art)
    # Head strap, visor shell, nose notch and two lenses. Shapes are bold so they survive at 16 px.
    d.arc((190, 150, 834, 700), 180, 360, fill=PINK, width=76)
    d.rounded_rectangle((110, 370, 914, 800), 150, fill=CYAN)
    d.polygon([(400, 801), (470, 660), (554, 660), (624, 801)], fill=BG)
    d.ellipse((225, 455, 435, 665), fill=BG)
    d.ellipse((589, 455, 799, 665), fill=BG)

    glow = art.filter(ImageFilter.GaussianBlur(40))
    mask = icon.getchannel("A")
    icon = Image.alpha_composite(icon, glow)
    icon = Image.alpha_composite(icon, art)
    icon.putalpha(mask)
    return icon


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", type=Path, help="also write a PNG preview")
    args = ap.parse_args()
    icon = draw_icon()
    out = Path(__file__).resolve().parents[1] / "public/favicon.ico"
    icon.resize((256, 256), Image.LANCZOS).save(out, sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
    if args.preview:
        sheet = Image.new("RGB", (640, 300), (222, 225, 230))
        x = 20
        for px, scale in ((256, 1), (32, 4), (16, 8)):
            im = icon.resize((px, px), Image.LANCZOS).resize((px * scale, px * scale), Image.NEAREST)
            sheet.paste(im, (x, 20), im)
            x += px * scale + 20
        sheet.save(args.preview)


if __name__ == "__main__":
    main()
