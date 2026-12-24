# -*- coding: utf-8 -*-
"""Crop public-domain paintings into poem-scene covers."""
import os
from PIL import Image, ImageEnhance

ROOT = r"d:\projects\mini-poetry"
RAW = os.path.join(ROOT, "_raw", "paintings")
COVER = os.path.join(ROOT, "assets", "covers")

# scene -> source, optional keep-box (l, t, r, b), focus x, focus y
SCENES = {
    "landscape": ("traveler.jpg", None, 0.50, 0.38),
    "spring": ("spring.jpg", (0.00, 0.08, 0.78, 0.96), 0.42, 0.52),
    "river": ("river.jpg", None, 0.48, 0.50),
    "dawn": ("early.jpg", None, 0.50, 0.42),
    "scholar": ("listen.jpg", None, 0.50, 0.46),
    "snow": ("snow-scene.jpg", None, 0.48, 0.46),
    "plum": ("plum.jpg", (0.10, 0.08, 0.92, 0.92), 0.62, 0.46),
    "waterfall": ("waterfall-watch.jpg", (0.10, 0.24, 0.66, 0.86), 0.55, 0.62),
    "winter": ("winter.jpg", None, 0.50, 0.40),
    "autumn": ("autumn.jpg", (0.08, 0.04, 0.96, 0.96), 0.55, 0.52),
    "moon": ("moon.jpg", None, 0.46, 0.30),
    "bamboo": ("bamboo-scene.jpg", (0.00, 0.00, 0.70, 1.00), 0.42, 0.55),
    "willow": ("willow-xia.jpg", (0.00, 0.30, 1.00, 0.78), 0.48, 0.52),
    "lotus": ("lotus.jpg", (0.02, 0.06, 0.84, 0.96), 0.46, 0.48),
    "goose": ("goose.jpg", (0.00, 0.08, 1.00, 0.92), 0.34, 0.52),
    "rain": ("rain.jpg", (0.10, 0.10, 0.90, 0.90), 0.46, 0.58),
    "farewell": ("farewell.jpg", (0.00, 0.18, 0.92, 0.92), 0.38, 0.58),
    "boat": ("snow.jpg", None, 0.50, 0.55),
    "temple": ("temple.jpg", (0.02, 0.10, 0.98, 0.96), 0.38, 0.58),
    "farm": ("farm.jpg", (0.16, 0.26, 0.84, 0.82), 0.32, 0.55),
    "chrysanthemum": ("chrysanthemum.jpg", (0.48, 0.10, 0.90, 0.94), 0.48, 0.46),
    "peach": ("peach.jpg", (0.16, 0.42, 0.98, 0.98), 0.55, 0.62),
    "frontier": ("frontier.jpg", (0.20, 0.12, 0.90, 0.86), 0.52, 0.50),
}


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


def keep_box(im, box):
    if not box:
        return im
    w, h = im.size
    l, t, r, b = box
    return im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))


def save_jpg(im, path, quality):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = ImageEnhance.Color(im).enhance(0.94)
    im = ImageEnhance.Contrast(im).enhance(1.03)
    im.save(path, "JPEG", quality=quality, optimize=True, progressive=True)
    print("wrote", os.path.basename(path), os.path.getsize(path))


def build_covers():
    os.makedirs(COVER, exist_ok=True)
    missing = []
    for scene, (src, box, cx, cy) in SCENES.items():
        path = os.path.join(RAW, src)
        if not os.path.exists(path):
            missing.append(src)
            continue
        im = keep_box(Image.open(path), box)
        save_jpg(cover_crop(im, 750, 434, cx, cy), os.path.join(COVER, scene + ".jpg"), 48)
        save_jpg(cover_crop(im, 420, 280, cx, cy), os.path.join(COVER, scene + "-card.jpg"), 50)
    if missing:
        raise SystemExit("missing paintings: " + ", ".join(missing))

    spring = keep_box(Image.open(os.path.join(RAW, "spring.jpg")), (0.00, 0.08, 0.78, 0.96))
    save_jpg(cover_crop(spring, 960, 546, 0.42, 0.50), os.path.join(COVER, "banner.jpg"), 58)
    total = 0
    for name in os.listdir(COVER):
        total += os.path.getsize(os.path.join(COVER, name))
    print("covers total", total)


if __name__ == "__main__":
    build_covers()
