# -*- coding: utf-8 -*-
"""Download public-domain paintings and prepare mini-program image assets."""
import os
import urllib.request
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter

ROOT = r"d:\projects\mini-poetry"
RAW = os.path.join(ROOT, "_raw", "paintings")
OUT = os.path.join(ROOT, "assets")
COVER = os.path.join(OUT, "covers")
TAB = os.path.join(OUT, "tab")

UA = "MiniPoetryEdu/1.0 (educational WeChat mini program; local build)"

PAINTINGS = {
    "spring.jpg": "https://upload.wikimedia.org/wikipedia/commons/c/c2/Ma_Yuan_Walking_on_Path_in_Spring.jpg",
    "river.jpg": "https://upload.wikimedia.org/wikipedia/commons/b/bc/Xia_Gui%2C_Streams_and_Mountains_with_a_Clear_Distant_View%2C_detail.jpg",
    "traveler.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Fan_Kuan_-_Travelers_Among_Mountains_and_Streams_-_Google_Art_Project.jpg/1280px-Fan_Kuan_-_Travelers_Among_Mountains_and_Streams_-_Google_Art_Project.jpg",
    "early.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Guo_Xi_-_Early_Spring_%28large%29.jpg/1280px-Guo_Xi_-_Early_Spring_%28large%29.jpg",
    "listen.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Ma_Lin_001.jpg/1280px-Ma_Lin_001.jpg",
    "snow.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Angler_on_a_Wintry_Lake%2C_by_Ma_Yuan%2C_1195.jpg/1280px-Angler_on_a_Wintry_Lake%2C_by_Ma_Yuan%2C_1195.jpg",
    "plum.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Ma_Yuan_-_Viewing_plum_blossoms_by_moonlight_-_1986.493.2_-_Metropolitan_Museum_of_Art.jpg/1280px-Ma_Yuan_-_Viewing_plum_blossoms_by_moonlight_-_1986.493.2_-_Metropolitan_Museum_of_Art.jpg",
    "waterfall.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Ma_Yuan_-_Scholar_viewing_a_waterfall_-_1973.120.9_-_Metropolitan_Museum_of_Art.jpg/1280px-Ma_Yuan_-_Scholar_viewing_a_waterfall_-_1973.120.9_-_Metropolitan_Museum_of_Art.jpg",
    "winter.jpg": "https://upload.wikimedia.org/wikipedia/commons/2/2c/Fishing_on_a_Snowy_River%2C_by_Xu_Daoning%2C_11th_century.jpg",
    "autumn.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Ma_Yuan_-_Water_Album_-_The_Waving_Surface_of_the_Autumn_Flood.jpg/1280px-Ma_Yuan_-_Water_Album_-_The_Waving_Surface_of_the_Autumn_Flood.jpg",
    "moon.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Attributed_to_Ma_Yuan_-_GENTLEMAN_VIEWING_THE_MOON_-_Google_Art_Project.jpg/1280px-Attributed_to_Ma_Yuan_-_GENTLEMAN_VIEWING_THE_MOON_-_Google_Art_Project.jpg",
}

# theme -> source file, crop focus (cx, cy) in 0-1, used as cover
THEMES = {
    "landscape": ("traveler.jpg", 0.50, 0.38),
    "spring": ("spring.jpg", 0.55, 0.48),
    "river": ("river.jpg", 0.48, 0.50),
    "dawn": ("early.jpg", 0.50, 0.42),
    "scholar": ("listen.jpg", 0.50, 0.46),
    "snow": ("snow.jpg", 0.50, 0.52),
    "plum": ("plum.jpg", 0.50, 0.45),
    "waterfall": ("waterfall.jpg", 0.52, 0.42),
    "winter": ("winter.jpg", 0.50, 0.40),
    "autumn": ("autumn.jpg", 0.50, 0.50),
    "moon": ("moon.jpg", 0.50, 0.36),
}


def download(name, url):
    os.makedirs(RAW, exist_ok=True)
    dest = os.path.join(RAW, name)
    if os.path.exists(dest) and os.path.getsize(dest) > 10000:
        print("cached", name, os.path.getsize(dest))
        return dest
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = resp.read()
    with open(dest, "wb") as f:
        f.write(data)
    print("downloaded", name, len(data))
    return dest


def cover_crop(im, tw, th, cx, cy):
    im = im.convert("RGB")
    w, h = im.size
    target_ratio = tw / th
    src_ratio = w / h
    if src_ratio > target_ratio:
        nh = h
        nw = int(h * target_ratio)
    else:
        nw = w
        nh = int(w / target_ratio)
    left = int(cx * w - nw / 2)
    top = int(cy * h - nh / 2)
    left = max(0, min(left, w - nw))
    top = max(0, min(top, h - nh))
    crop = im.crop((left, top, left + nw, top + nh))
    return crop.resize((tw, th), Image.Resampling.LANCZOS)


def save_jpg(im, path, quality=72):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = ImageEnhance.Color(im).enhance(0.92)
    im = ImageEnhance.Contrast(im).enhance(1.04)
    im.save(path, "JPEG", quality=quality, optimize=True, progressive=True)
    print("wrote", path, os.path.getsize(path))


def make_covers():
    os.makedirs(COVER, exist_ok=True)
    for theme, (src, cx, cy) in THEMES.items():
        im = Image.open(os.path.join(RAW, src))
        banner = cover_crop(im, 900, 520, cx, cy)
        save_jpg(banner, os.path.join(COVER, theme + ".jpg"), 70)
        card = cover_crop(im, 480, 320, cx, cy)
        save_jpg(card, os.path.join(COVER, theme + "-card.jpg"), 68)

    # home banner from spring path, wider
    im = Image.open(os.path.join(RAW, "spring.jpg"))
    banner = cover_crop(im, 1125, 640, 0.52, 0.46)
    save_jpg(banner, os.path.join(COVER, "banner.jpg"), 72)

    # rice-paper texture
    paper = Image.new("RGB", (64, 64), (246, 240, 228))
    px = paper.load()
    for y in range(64):
        for x in range(64):
            n = ((x * 17 + y * 31) % 9) - 4
            px[x, y] = (246 + n, 240 + n, 228 + n)
    paper = paper.resize((256, 256), Image.Resampling.NEAREST).filter(ImageFilter.SMOOTH)
    paper.save(os.path.join(OUT, "paper.jpg"), "JPEG", quality=60)


def font(size):
    for p in [
        r"C:\Windows\Fonts\STKAITI.TTF",
        r"C:\Windows\Fonts\simkai.ttf",
        r"C:\Windows\Fonts\STSONG.TTF",
        r"C:\Windows\Fonts\simsun.ttc",
        r"C:\Windows\Fonts\msyh.ttc",
    ]:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def make_logo():
    im = Image.new("RGB", (256, 256), (246, 240, 228))
    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle((28, 28, 228, 228), radius=18, fill=(168, 52, 42))
    draw.rounded_rectangle((40, 40, 216, 216), radius=12, outline=(246, 226, 196), width=3)
    f = font(92)
    text = "诗"
    bbox = draw.textbbox((0, 0), text, font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((256 - tw) / 2 - bbox[0], (256 - th) / 2 - bbox[1] - 6), text, font=f, fill=(255, 244, 230))
    im.save(os.path.join(OUT, "logo.png"), "PNG")
    print("logo", os.path.getsize(os.path.join(OUT, "logo.png")))


def icon(draw_fn, active=False):
    im = Image.new("RGBA", (81, 81), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    color = (168, 52, 42, 255) if active else (120, 104, 86, 255)
    draw_fn(d, color)
    return im


def make_tabs():
    os.makedirs(TAB, exist_ok=True)

    def home(d, c):
        d.polygon([(40, 16), (66, 38), (58, 38), (58, 64), (22, 64), (22, 38), (14, 38)], outline=c)
        d.line([(40, 16), (66, 38)], fill=c, width=3)
        d.line([(40, 16), (14, 38)], fill=c, width=3)
        d.rectangle((33, 46, 47, 64), outline=c, width=3)
        d.line([(22, 38), (22, 64), (58, 64), (58, 38)], fill=c, width=3)

    def library(d, c):
        d.rounded_rectangle((18, 16, 40, 66), radius=3, outline=c, width=3)
        d.rounded_rectangle((42, 20, 64, 66), radius=3, outline=c, width=3)
        d.line([(24, 28), (34, 28)], fill=c, width=2)
        d.line([(48, 32), (58, 32)], fill=c, width=2)

    def mine(d, c):
        d.ellipse((30, 14, 52, 36), outline=c, width=3)
        d.arc((18, 40, 64, 78), 200, 340, fill=c, width=3)

    pairs = [("home", home), ("library", library), ("mine", mine)]
    for name, fn in pairs:
        icon(fn, False).save(os.path.join(TAB, name + ".png"))
        icon(fn, True).save(os.path.join(TAB, name + "-active.png"))
        print("tab", name)


def main():
    for name, url in PAINTINGS.items():
        download(name, url)
    make_covers()
    make_logo()
    make_tabs()
    total = 0
    for dirpath, _, files in os.walk(OUT):
        for fn in files:
            total += os.path.getsize(os.path.join(dirpath, fn))
    print("assets total", total)


if __name__ == "__main__":
    main()
