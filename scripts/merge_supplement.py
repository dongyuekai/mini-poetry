# -*- coding: utf-8 -*-
"""Add annotated anthology poems that were missing from the learning corpus."""
import json
import os
import re
from collections import defaultdict

ROOT = r"d:\projects\mini-poetry"
RAW = os.path.join(ROOT, "_raw")
LIMIT = 1800 * 1024

THEME_RULES = [
    ("moon", ("月", "婵娟", "夜")),
    ("snow", ("雪", "寒")),
    ("plum", ("梅",)),
    ("spring", ("春", "花", "燕", "柳")),
    ("autumn", ("秋", "雁")),
    ("river", ("江", "舟", "水")),
    ("dawn", ("山", "云")),
]

DROP_TALK = (
    "尤能牵动",
    "作者不靠激烈呼喊",
    "这种含蓄并不等于淡",
    "结句一出，前文的景物便都有了方向",
    "收束处往往不把话说尽",
    "全篇由近景推向远情",
    "篇幅或长或短",
    "若只看热闹或只看典故",
)


def load_js(path):
    text = open(path, encoding="utf-8").read().strip()
    return json.loads(text.split("=", 1)[1].strip().rstrip(";"))


def write_js(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write("module.exports = ")
        f.write(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        f.write(";\n")
    print("wrote", path, os.path.getsize(path))


def canon(text):
    return re.sub(r"[\s，。！？、；：,.!?;:·・“”\"'《》（）()]", "", text or "")


def clean_talk(text):
    parts = re.split(r"(?<=[。！？])", text or "")
    kept = [part for part in parts if part and not any(mark in part for mark in DROP_TALK)]
    return "".join(kept).strip()


def pick_theme(title, lines):
    blob = title + "".join(lines)
    for theme, keys in THEME_RULES:
        if any(key in blob for key in keys):
            return theme
    return "landscape"


def main():
    absent = json.load(open(os.path.join(RAW, "absent.json"), encoding="utf-8"))
    notes = {}
    for item in json.load(open(os.path.join(RAW, "supplement_notes.json"), encoding="utf-8"))["items"]:
        notes.setdefault((item["kind"], item["title"], item["author"]), []).append(item)
    catalog = load_js(os.path.join(ROOT, "data", "catalog.js"))
    meta = load_js(os.path.join(ROOT, "data", "meta.js"))
    existing = set()
    for row in catalog:
        existing.add((row["author"], canon(row.get("q") or row.get("excerpt") or "")[:8]))

    next_id = max(int(row["id"][1:]) for row in catalog) + 1
    added = {"tang": [], "song": []}
    skipped = 0
    for kind, collection, category, dynasty, pkg in (
        ("tang", "唐诗三百首", "tang", "唐代", "tang3"),
        ("song", "宋词三百首", "songci", "宋代", "song3"),
    ):
        for poem in absent[kind]:
            bucket = notes.get((kind, poem["title"], poem["author"])) or []
            if not bucket:
                raise SystemExit("missing notes for %s %s" % (poem["author"], poem["title"]))
            note = bucket.pop(0)
            talk = clean_talk(note["appreciation"])
            if len(talk) < 40:
                talk = note["appreciation"]
            theme = pick_theme(poem["title"], poem["lines"])
            poem_id = "p%04d" % next_id
            next_id += 1
            record = {
                "id": poem_id,
                "title": poem["title"],
                "author": poem["author"],
                "dynasty": dynasty,
                "category": category,
                "collections": [collection],
                "form": poem.get("form") or (poem["title"].split("·")[0] if "·" in poem["title"] else ""),
                "tags": [collection],
                "lines": poem["lines"],
                "notes": note["notes"],
                "translation": note["translation"],
                "appreciation": talk,
                "theme": theme,
            }
            added[kind].append(record)
            catalog.append({
                "id": poem_id,
                "title": poem["title"],
                "author": poem["author"],
                "dynasty": dynasty,
                "category": category,
                "collections": [collection],
                "form": poem.get("form") or (poem["title"].split("·")[0] if "·" in poem["title"] else ""),
                "excerpt": "".join(poem["lines"])[:28],
                "q": "".join(poem["lines"])[:48],
                "theme": theme,
                "pkg": pkg,
            })

    leftover = sum(len(bucket) for bucket in notes.values())
    if leftover:
        raise SystemExit("unused notes: %s" % leftover)

    meta["total"] = len(catalog)
    counts = defaultdict(int)
    for row in catalog:
        counts[row["category"]] += 1
        for name in row.get("collections") or []:
            counts[name] += 1
    meta["counts"] = dict(counts)

    write_js(os.path.join(ROOT, "data", "catalog.js"), catalog)
    write_js(os.path.join(ROOT, "data", "meta.js"), meta)
    for pkg, kind in (("tang3", "tang"), ("song3", "song")):
        path = os.path.join(ROOT, "packages", pkg, "data", "poems.js")
        write_js(path, added[kind])
        if os.path.getsize(path) > LIMIT:
            raise SystemExit("package too large: " + pkg)
    print("added", {k: len(v) for k, v in added.items()}, "total", meta["total"])
    print("counts", meta["counts"])
    print("skipped", skipped)


if __name__ == "__main__":
    main()
