"""Generate app icon and splash images for the Android project.

Icon style matches the in-app brand mark: gold gradient rounded square with a dark '王' glyph.
"""
import math
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
ASSETS = os.path.join(ROOT, "assets")
FONT = r"C:\Windows\Fonts\msyhbd.ttc"
INK = (32, 23, 8, 255)  # #201708, same as .brand-mark color


def radial_bg(size, cx_ratio=0.5, cy_ratio=0.35, r_ratio=0.75):
    img = Image.new("RGB", (size, size))
    px = img.load()
    c0 = (37, 48, 74)
    c1 = (11, 15, 24)
    cx, cy, r = size * cx_ratio, size * cy_ratio, size * r_ratio
    for y in range(size):
        for x in range(size):
            t = min(1.0, math.hypot(x - cx, y - cy) / r)
            px[x, y] = tuple(int(c0[i] * (1 - t) + c1[i] * t) for i in range(3))
    return img


def gold_gradient(size):
    img = Image.new("RGBA", (size, size))
    px = img.load()
    a, b = (247, 224, 175), (201, 153, 76)
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size)
            px[x, y] = tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)
    return img


def draw_glyph(base, size, ratio=0.56, y_center=0.5):
    font = ImageFont.truetype(FONT, int(size * ratio))
    d = ImageDraw.Draw(base)
    box = d.textbbox((0, 0), "王", font=font)
    x = (size - (box[2] - box[0])) / 2 - box[0]
    y = size * y_center - (box[3] - box[1]) / 2 - box[1]
    d.text((x, y), "王", font=font, fill=INK)
    return base


def make_icon(size, shape="square"):
    """Full-bleed gold icon; launcher applies its own mask."""
    base = gold_gradient(size)
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rim)
    inset = int(size * 0.045)
    if shape == "circle":
        rd.ellipse((inset, inset, size - inset, size - inset), outline=(255, 246, 220, 110), width=max(2, size // 90))
    else:
        rd.rounded_rectangle((inset, inset, size - inset, size - inset), radius=int(size * 0.19),
                             outline=(255, 246, 220, 110), width=max(2, size // 90))
    base.alpha_composite(rim)
    draw_glyph(base, size, ratio=0.56, y_center=0.50)
    if shape == "circle":
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
        out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        out.paste(base, (0, 0), mask)
        return out
    return base


def make_foreground(size):
    """Adaptive-icon foreground: dark glyph on transparent, over gold background color."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    return draw_glyph(img, size, ratio=0.46, y_center=0.50)


def make_splash(w, h):
    img = radial_bg(max(w, h)).convert("RGBA")
    if img.size != (w, h):
        img = img.resize((w, h), Image.Resampling.LANCZOS)
    icon_size = int(min(w, h) * 0.32)
    icon = make_icon(1024).resize((icon_size, icon_size), Image.Resampling.LANCZOS)
    img.alpha_composite(icon, ((w - icon_size) // 2, int(h * 0.36)))
    return img.convert("RGB")


def main():
    os.makedirs(ASSETS, exist_ok=True)
    make_icon(1024).convert("RGB").save(os.path.join(ASSETS, "icon.png"))
    make_splash(1280, 1920).save(os.path.join(ASSETS, "splash.png"))
    make_icon(512).convert("RGB").save(os.path.join(ROOT, "www", "icon.png"))

    for folder in sorted(os.listdir(RES)):
        if folder.startswith("mipmap-"):
            path = os.path.join(RES, folder)
            for fn in ("ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"):
                target = os.path.join(path, fn)
                if not os.path.exists(target):
                    continue
                w, h = Image.open(target).size
                if fn == "ic_launcher_foreground.png":
                    out = make_foreground(max(w, h)).resize((w, h), Image.Resampling.LANCZOS)
                elif fn == "ic_launcher_round.png":
                    out = make_icon(max(w, h), "circle").resize((w, h), Image.Resampling.LANCZOS)
                else:
                    out = make_icon(max(w, h)).resize((w, h), Image.Resampling.LANCZOS)
                out.save(target)
        elif folder.startswith("drawable-") and folder.endswith(("-mdpi", "-hdpi", "-xhdpi", "-xxhdpi", "-xxxhdpi")):
            target = os.path.join(RES, folder, "splash.png")
            if os.path.exists(target):
                w, h = Image.open(target).size
                make_splash(w, h).save(target)

    bg = os.path.join(RES, "values", "ic_launcher_background.xml")
    with open(bg, "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
                '    <color name="ic_launcher_background">#E2BE7A</color>\n</resources>\n')
    print("icons and splash generated (gold background + dark 王)")


if __name__ == "__main__":
    main()
