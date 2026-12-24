# -*- coding: utf-8 -*-
"""Retag anthology collections by matching poem text, and drop a leftover stock closing."""
import json
import os
import re
from collections import defaultdict

import zhconv

ROOT = r"d:\projects\mini-poetry"
PACKAGES = ["tang", "tang2", "tang3", "song", "song2", "song3", "classic"]
VARIANT = str.maketrans({
    "阑": "栏",
    "馀": "余",
    "峯": "峰",
    "裏": "里",
    "於": "于",
    "鍾": "钟",
    "锺": "钟",
    "烽": "峰",
    "馀": "余",
})


def author_key(name):
    return zhconv.convert(name or "", "zh-cn").replace("馀", "余").strip()


def load_js(path):
    text = open(path, encoding="utf-8").read().strip()
    return json.loads(text.split("=", 1)[1].strip().rstrip(";"))


def write_js(path, data):
    with open(path, "w", encoding="utf-8") as f:
        f.write("module.exports = ")
        f.write(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        f.write(";\n")


def canon(text):
    text = zhconv.convert(text or "", "zh-cn").translate(VARIANT)
    return re.sub(r"[\s，。！？、；：,.!?;:·・“”\"'《》（）()]", "", text)


def anthology():
    tang = []
    raw = json.load(open(os.path.join(ROOT, "_raw", "tang300.json"), encoding="utf-8"))
    for group in raw["content"]:
        for poem in group["content"]:
            author = zhconv.convert(poem["author"].replace("唐代：", "").strip(), "zh-cn")
            tang.append((author, canon("".join(poem["paragraphs"]))))
    song = []
    for poem in json.load(open(os.path.join(ROOT, "_raw", "song300.json"), encoding="utf-8")):
        song.append((zhconv.convert(poem["author"], "zh-cn"), canon("".join(poem["paragraphs"]))))
    return tang, song


def matched(poem, items):
    body = canon("".join(poem["lines"]))
    author = author_key(poem["author"])
    for other, text in items:
        other = author_key(other)
        anonymous = other in ("无名氏", "佚名", "")
        same = anonymous or author == other or other in author or author in other
        if not same or len(text) < 8 or len(body) < 8:
            continue
        windows = (text[:6], text[2:8], text[4:10], text[8:14])
        if text[:4] in body and any(window and window in body for window in windows):
            return True
        if body[:6] in text:
            return True
    return False


def main():
    tang, song = anthology()
    catalog = load_js(os.path.join(ROOT, "data", "catalog.js"))
    poems_by_id = {}
    for pkg in PACKAGES:
        path = os.path.join(ROOT, "packages", pkg, "data", "poems.js")
        poems = load_js(path)
        for poem in poems:
            talk = poem.get("appreciation") or ""
            poem["appreciation"] = talk.replace("把眼前所写与心中所念对读，层次便会清楚起来。", "").strip()
            keep = [name for name in poem.get("collections") or [] if name not in ("唐诗三百首", "宋词三百首")]
            if matched(poem, tang):
                keep.append("唐诗三百首")
            if matched(poem, song):
                keep.append("宋词三百首")
            poem["collections"] = keep
            poems_by_id[poem["id"]] = poem
        write_js(path, poems)

    for row in catalog:
        row["collections"] = poems_by_id[row["id"]]["collections"]
        row.pop("excerpt", None)

    counts = defaultdict(int)
    for row in catalog:
        counts[row["category"]] += 1
        for name in row["collections"]:
            counts[name] += 1
    meta = load_js(os.path.join(ROOT, "data", "meta.js"))
    meta["total"] = len(catalog)
    meta["counts"] = dict(counts)
    write_js(os.path.join(ROOT, "data", "catalog.js"), catalog)
    write_js(os.path.join(ROOT, "data", "meta.js"), meta)
    print("total", meta["total"])
    print("counts", meta["counts"])


if __name__ == "__main__":
    main()
