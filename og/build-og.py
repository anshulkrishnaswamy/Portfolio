#!/usr/bin/env python3
"""Draw the share card (1200x630) from the site's own design, not a screenshot.

Same palette and type as the page: the page's own base tone, one pale ink, a
faint three-hue nebula and seeded stars, and nothing else.

What the card carries is deliberate: the name, the degree and the school, and
nothing to read. No paragraph, no planet names, no label above the name, no
email or handles (the link is the link), and no hairline frame. Run from the
pages root:

    python3 og/build-og.py

Writes ../og.png.
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
INK = (233, 236, 242)      # the page's own ink, one hue
BASE = (4, 5, 10)          # the page's own base
HERE = os.path.dirname(os.path.abspath(__file__))

NAME = "Anshul Krishnaswamy"
DEGREE = "B.Tech (Hons), Computer Science and Engineering"
SCHOOL = "RV University \u00b7 2023 - 2027"


def font(path, size):
    """Load a site font, converting the shipped woff2 to a ttf the first time."""
    ttf = os.path.join(HERE, path)
    if not os.path.exists(ttf):
        from fontTools.ttLib import TTFont
        woff2 = {'Aime-Regular.ttf': 'KZYIEKM3.woff2',
                 'GTAmerica-Regular.ttf': '2L3TNOC4.woff2',
                 'GTAmerica-Medium.ttf': 'GWBPHQBQ.woff2'}[path]
        f = TTFont(os.path.join(HERE, os.pardir, 'assets', woff2))
        f.flavor = None
        f.save(ttf)
    return ImageFont.truetype(ttf, size)


def nebula(img, cx, cy, r, rgb, peak):
    """One soft radial wash, added in float space so it never clips."""
    px = img.load()
    x0, x1 = max(0, cx - r), min(W, cx + r)
    y0, y1 = max(0, cy - r), min(H, cy + r)
    for y in range(y0, y1):
        for x in range(x0, x1):
            d = math.hypot(x - cx, y - cy) / r
            if d >= 1:
                continue
            # eased falloff: no hard edge where the wash ends
            t = 1 - d
            a = (t * t * (3 - 2 * t)) * peak
            r0, g0, b0 = px[x, y]
            px[x, y] = (int(r0 + rgb[0] * a), int(g0 + rgb[1] * a), int(b0 + rgb[2] * a))


def main():
    img = Image.new("RGB", (W, H), BASE)
    nebula(img, 980, 120, 560, (96, 116, 190), 0.10)
    nebula(img, 140, 600, 460, (196, 132, 96), 0.055)
    nebula(img, 640, 330, 520, (92, 164, 150), 0.035)

    draw = ImageDraw.Draw(img, "RGBA")

    rnd = random.Random(7)
    for _ in range(240):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        a = rnd.choice([28, 34, 40, 48, 56, 64])
        s = 1 if rnd.random() < 0.9 else 2
        draw.ellipse([x, y, x + s, y + s], fill=INK + (a,))
        if rnd.random() < 0.06:
            arm = rnd.uniform(3, 6)
            draw.line([x - arm, y, x + arm, y], fill=INK + (26,))
            draw.line([x, y - arm, x, y + arm], fill=INK + (26,))

    f_name = font("Aime-Regular.ttf", 92)
    f_deg = font("GTAmerica-Regular.ttf", 25)
    f_sch = font("GTAmerica-Regular.ttf", 20)

    left = 96

    # fit the name to the frame rather than clipping it
    size = 92
    while draw.textlength(NAME, font=f_name) > W - left * 2 and size > 40:
        size -= 2
        f_name = font("Aime-Regular.ttf", size)

    y_name = 286 - size // 2
    draw.text((left - 4, y_name), NAME, font=f_name, fill=INK)

    y = y_name + int(size * 1.34)
    draw.text((left, y), DEGREE, font=f_deg, fill=INK + (214,))
    draw.text((left, y + 40), SCHOOL, font=f_sch, fill=INK + (150,))

    img.save(os.path.join(HERE, os.pardir, "og.png"), optimize=True)
    print("wrote og.png", img.size)


if __name__ == "__main__":
    main()
