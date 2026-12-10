#!/usr/bin/env python3
"""Draw the share card (1200x630) from the site's own design, not a screenshot.

Same palette and type as the page: jet black, one pale ink, a hairline frame, a
faint three-hue nebula and seeded stars. Run from the pages root:

    python3 og/build-og.py

Writes ../og.png. The strings mirror the landing card in src/App.tsx; if the
card copy changes, change it here too.
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
INK = (230, 232, 236)
HERE = os.path.dirname(os.path.abspath(__file__))

NAME = "Anshul Ashish Krishnaswamy"
DEGREE = "B.Tech (Hons), Computer Science and Cyber Security"
SCHOOL = "RV University, Bengaluru \u00b7 2023 - 2027"
PLACE = "Bengaluru, India"
WORLDS = ["KERAVNOS-7b", "TALOS-3c", "DAIDALOS-9b", "MNEMOSYNE-4a",
          "PAIDEIA-2c", "AKADEMIA-5b", "KRYOS-6d"]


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


def tracked(draw, xy, text, fnt, fill, tracking):
    """Letter-spaced text, drawn glyph by glyph."""
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill)
        x += draw.textlength(ch, font=fnt) + tracking
    return x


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
            a = (1 - d) ** 2 * peak
            r0, g0, b0 = px[x, y]
            px[x, y] = (int(r0 + rgb[0] * a), int(g0 + rgb[1] * a), int(b0 + rgb[2] * a))


def main():
    img = Image.new("RGB", (W, H), (6, 6, 7))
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

    draw.rectangle([48, 48, W - 49, H - 49], outline=INK + (26,))

    f_eye = font("GTAmerica-Medium.ttf", 14)
    f_name = font("Aime-Regular.ttf", 82)
    f_deg = font("GTAmerica-Regular.ttf", 24)
    f_sch = font("GTAmerica-Regular.ttf", 19)
    f_world = font("GTAmerica-Regular.ttf", 13)

    left = 96
    tracked(draw, (left, 118), PLACE.upper(), f_eye, INK + (110,), 2.6)

    # fit the name to the frame rather than clipping it
    size = 82
    while draw.textlength(NAME, font=f_name) > W - left * 2 and size > 40:
        size -= 2
        f_name = font("Aime-Regular.ttf", size)
    draw.text((left - 3, 158), NAME, font=f_name, fill=INK)

    y = 158 + size + 34
    draw.text((left, y), DEGREE, font=f_deg, fill=INK + (205,))
    draw.text((left, y + 38), SCHOOL, font=f_sch, fill=INK + (128,))

    draw.line([left, y + 108, W - left, y + 108], fill=INK + (46,))

    f_foot = font("GTAmerica-Regular.ttf", 15)
    tracked(draw, (left, H - 116), "ANSHULKRISHNASWAMY100@GMAIL.COM", f_foot, INK + (72,), 1.4)
    tracked(draw, (left, H - 92), "IN/ANSHULKRISH   ANSHULKRISHNASWAMY", f_foot, INK + (72,), 1.4)

    x = left
    for w in WORLDS:
        x = tracked(draw, (x, y + 140), w.upper(), f_world, INK + (95,), 1.8) + 26
        if x > W - left - 60:
            break

    img.save(os.path.join(HERE, os.pardir, "og.png"), optimize=True)
    print("wrote og.png", img.size)


if __name__ == "__main__":
    main()
