"""Puts photographs (left) and shots of the game (right) with one name together.
python3 .github/skills/add-town/scripts/compare.py <photos> <game> <out.png>"""

import sys
from pathlib import Path
from PIL import Image

photos, game, out = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
names = sorted(p.name for p in photos.glob("*.png") if (game / p.name).exists())
if not names:
    sys.exit("No name in common")
W, H = 800, 520
sheet = Image.new("RGB", (2 * W, H * len(names)))
for row, name in enumerate(names):
    for column, folder in enumerate((photos, game)):
        image = Image.open(folder / name).convert("RGB")
        image.thumbnail((W, H))
        sheet.paste(image, (column * W, row * H))
sheet.save(out)
print(", ".join(names))
print(f"{out}: now open this image and look at it")
