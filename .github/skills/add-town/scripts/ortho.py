"""Orthophoto with a 10 m grid and the ids of the surveyed buildings.

python3 .github/skills/add-town/scripts/ortho.py <town> <out.png> x,z,half ...
Run from the root of the repository, after the import has filled data/ortho.
"""

import json
import sys
from itertools import accumulate

from PIL import Image, ImageDraw

SIZE, STEP = 1000, 10
town, out, *views = sys.argv[1:]
features = json.load(open(f"public/data/{'world' if town == 'gambara' else town}.json"))["features"]


def line(steps):
    """Undoes src/pack.ts."""
    xs, zs = (accumulate(steps[i::2]) for i in (0, 1))
    return [(x / 100, z / 100) for x, z in zip(xs, zs)]


def crop(x, z, half):
    i, j = int(x // 1000), int(z // 1000)
    photo = Image.open(f"data/ortho/{i}_{j}.jpg")
    # Tiles are square in metres, not in pixels.
    kx, kz = (n / 1000 for n in photo.size)
    left, top = x - half - i * 1000, z - half - j * 1000
    box = [left * kx, top * kz, (left + 2 * half) * kx, (top + 2 * half) * kz]
    image = photo.crop([int(v) for v in box]).resize((SIZE, SIZE), Image.LANCZOS)
    draw = ImageDraw.Draw(image)
    scale = SIZE / (2 * half)
    at = lambda p: ((p[0] - x + half) * scale, (p[1] - z + half) * scale)
    for f in features:
        if f["kind"] != "building":
            continue
        ring = [at(p) for p in line(f["polygons"][0][0])]
        if any(0 < a < SIZE and 0 < b < SIZE for a, b in ring):
            draw.line(ring, fill="cyan")
            draw.text(ring[0], f["id"], fill="yellow")
    for axis, middle in enumerate((x, z)):
        v = (int((middle - half) // STEP) + 1) * STEP
        while v < middle + half:
            s = (v - middle + half) * scale
            draw.line([(s, 0), (s, SIZE)] if axis == 0 else [(0, s), (SIZE, s)], fill="white")
            draw.text((s + 2, 2) if axis == 0 else (2, s + 2), str(v), fill="red")
            v += STEP
    return image


sheet = Image.new("RGB", (SIZE * len(views), SIZE))
for n, view in enumerate(views):
    sheet.paste(crop(*map(float, view.split(","))), (n * SIZE, 0))
sheet.save(out)
print(f"{out}: now open this image and look at it")
