"""Turn the supplied CIVIS emblem into app-ready assets (transparent PNG + icons)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageChops

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / ".cloud-attachments/ca9e95af7ee065984b742e21e958158677c3d4b248ff6d23c2ecadd2bf265562.webp"
OUT_DIR = ROOT / "mobile-frontend/assets/images"

img = Image.open(SRC).convert("RGBA")
# The screenshot has a dark frame along its edges; drop it before looking for the badge.
img = img.crop((8, 8, img.size[0] - 8, img.size[1] - 8))
px = img.load()
w, h = img.size

# Find the drawn content so the circle is tight, not padded by the screenshot margin.
left, top, right, bottom = w, h, 0, 0
for y in range(h):
    for x in range(w):
        r, g, b, _ = px[x, y]
        if min(r, g, b) < 235:
            left, top = min(left, x), min(top, y)
            right, bottom = max(right, x), max(bottom, y)

content = img.crop((left, top, right + 1, bottom + 1))
cw, ch = content.size
side = max(cw, ch)

# Square canvas the size of the circle, emblem centred.
square = Image.new("RGBA", (side, side), (255, 255, 255, 255))
square.paste(content, ((side - cw) // 2, (side - ch) // 2))

# White -> transparent, with a soft ramp so the anti-aliased edges stay smooth.
data = square.load()
for y in range(side):
    for x in range(side):
        r, g, b, _ = data[x, y]
        v = min(r, g, b)
        if v >= 246:
            alpha = 0
        elif v <= 232:
            alpha = 255
        else:
            alpha = int(round((246 - v) / 14 * 255))
        data[x, y] = (r, g, b, alpha)

# Keep only the round badge, everything outside the ring is dropped.
mask = Image.new("L", (side * 4, side * 4), 0)
ImageDraw.Draw(mask).ellipse((2, 2, side * 4 - 3, side * 4 - 3), fill=255)
mask = mask.resize((side, side), Image.LANCZOS)
alpha = square.getchannel("A")
square.putalpha(ImageChops.multiply(alpha, mask))

mark = square.resize((512, 512), Image.LANCZOS)
mark.save(OUT_DIR / "logo-mark.png")

CREAM = (251, 246, 238, 255)

# Round badge on cream, for the launcher icon / splash.
def on_cream(size, scale):
    canvas = Image.new("RGBA", (size, size), CREAM)
    inner = int(size * scale)
    badge = Image.new("RGBA", (inner, inner), CREAM)
    art = square.resize((inner - 8, inner - 8), Image.LANCZOS)
    badge.paste(art, (4, 4), art)
    canvas.paste(badge, ((size - inner) // 2, (size - inner) // 2))
    return canvas

on_cream(1024, 0.82).convert("RGB").save(OUT_DIR / "icon.png")
on_cream(512, 0.9).convert("RGB").save(OUT_DIR / "splash-icon.png")
on_cream(256, 0.94).convert("RGB").save(OUT_DIR / "favicon.png")

fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
art = square.resize((620, 620), Image.LANCZOS)
fg.paste(art, (202, 202), art)
fg.save(OUT_DIR / "android-icon-foreground.png")

print("logo-mark", mark.size, "content box", (left, top, right, bottom))
