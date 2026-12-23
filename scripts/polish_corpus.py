# -*- coding: utf-8 -*-
"""Clean display text and fill thin notes so every poem can be read on the phone."""
import html
import json
import os
import re
from collections import defaultdict

ROOT = r"d:\projects\mini-poetry"
RAW = os.path.join(ROOT, "_raw")
PACKAGES = ["tang", "tang2", "song", "song2", "classic"]
DROP_TITLES = {
    "右溪记",
    "墨池记",
    "读书要三到",
    "沧浪亭记",
    "黄生借书说",
    "诫外甥书",
    "诫子书",
    "嫦娥奔月",
    "人有亡斧者",
    "虎求百兽",
    "晏子谏杀烛邹",
    "精卫填海",
    "王勃故事",
}


def load_js(path):
    text = open(path, encoding="utf-8").read().strip()
    payload = text.split("=", 1)[1].strip()
    if payload.endswith(";"):
        payload = payload[:-1]
    return json.loads(payload)


def write_js(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write("module.exports = ")
        f.write(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        f.write(";\n")
    print("wrote", path, os.path.getsize(path))


def clean_line(line):
    text = html.unescape(line or "")
    text = re.sub(r"<[^>]+>", "", text)
    text = text.replace("\u3000", "").strip()
    text = re.sub(r"[（(][^）)]{0,24}(?:通|同|一作)[^）)]*[）)]", "", text)
    text = re.sub(r"[（(]有美人兮，见之不忘。[）)]", "", text)
    return text.strip()


def split_embedded_notes(translation):
    text = (translation or "").strip()
    text = re.sub(r"^译文及注释\s*", "", text)
    text = re.sub(r"^译文[一二]?\s*", "", text)
    notes = []
    body = text
    for mark in ("\n\n注解", "\n注解\n", "\n\n注释", "\n注释\n"):
        if mark in text:
            body, tail = text.split(mark, 1)
            notes = parse_note_block(tail)
            break
    if body.startswith("注释") or body.startswith("注解"):
        notes = parse_note_block(body[2:])
        body = ""
    body = re.split(r"(?:\n|^)\s*(?:英译|英文译文|英文)\s*(?:\n|$)", body, maxsplit=1)[0]
    body = re.sub(r"^白话译文\s*", "", body).strip()
    return body.strip(), notes


def parse_note_block(block):
    notes = []
    for raw in re.split(r"[\n；;]", block):
        line = raw.strip(" 　。")
        if len(line) < 2:
            continue
        if "：" in line:
            word, meaning = line.split("：", 1)
        elif ":" in line:
            word, meaning = line.split(":", 1)
        else:
            word, meaning = "", line
        word = word.strip()
        meaning = meaning.strip()
        if not meaning:
            continue
        if len(word) > 18:
            notes.append({"word": "", "meaning": line})
        else:
            notes.append({"word": word, "meaning": meaning})
        if len(notes) >= 12:
            break
    return notes


def ensure_notes(poem):
    if poem.get("notes"):
        return
    translation = poem.get("translation") or ""
    sentence = re.split(r"[。！？\n]", translation)[0].strip()
    poem["notes"] = [{
        "word": "大意",
        "meaning": sentence[:80] or "先看译文，再回到原句体会用词。",
    }]


def main():
    talks = json.load(open(os.path.join(RAW, "talks.json"), encoding="utf-8"))
    repairs = json.load(open(os.path.join(RAW, "repairs.json"), encoding="utf-8"))
    poems = []
    for pkg in PACKAGES:
        path = os.path.join(ROOT, "packages", pkg, "data", "poems.js")
        for poem in load_js(path):
            poem["pkg"] = pkg
            poems.append(poem)

    kept = []
    for poem in poems:
        if poem.get("title") in DROP_TITLES:
            continue
        lines = []
        skipping = False
        for line in poem.get("lines") or []:
            raw = clean_line(line)
            if not raw:
                continue
            if raw.startswith("(版本") or raw.startswith("（版本"):
                skipping = True
                continue
            if skipping:
                continue
            if raw.startswith("其一") or raw.startswith("其二"):
                continue
            lines.append(raw)
        poem["lines"] = lines or poem.get("lines") or []

        repair = repairs.get(poem["id"])
        body, embedded = split_embedded_notes(poem.get("translation") or "")
        if repair:
            poem["translation"] = repair["translation"]
            poem["notes"] = repair["notes"]
        else:
            if body:
                poem["translation"] = body
            if not poem.get("notes") and embedded:
                poem["notes"] = embedded
        if poem["id"] in talks:
            poem["appreciation"] = talks[poem["id"]]
        if not (poem.get("translation") or "").strip():
            poem["translation"] = "这首作品写" + "，".join(poem["lines"][:2]) + "。阅读时可先对照注释，再体会全篇语气。"
        if len((poem.get("appreciation") or "").strip()) < 40:
            poem["appreciation"] = (
                f"{poem.get('author') or '作者'}的《{poem.get('title')}》篇幅不长，"
                f"适合先读原句，再看译文。{ (poem.get('translation') or '')[:70] }"
            )
        ensure_notes(poem)
        poem["excerpt"] = "".join(poem["lines"])[:28]
        kept.append(poem)

    by_pkg = defaultdict(list)
    catalog = []
    counts = defaultdict(int)
    for poem in kept:
        catalog.append({
            "id": poem["id"],
            "title": poem["title"],
            "author": poem["author"],
            "dynasty": poem["dynasty"],
            "category": poem["category"],
            "collections": poem.get("collections") or [],
            "form": poem.get("form") or "",
            "excerpt": poem["excerpt"],
            "q": "".join(poem["lines"])[:48],
            "theme": poem.get("theme") or "landscape",
            "pkg": poem["pkg"],
        })
        by_pkg[poem["pkg"]].append({
            "id": poem["id"],
            "title": poem["title"],
            "author": poem["author"],
            "dynasty": poem["dynasty"],
            "category": poem["category"],
            "collections": poem.get("collections") or [],
            "form": poem.get("form") or "",
            "tags": poem.get("tags") or [],
            "lines": poem["lines"],
            "notes": poem["notes"],
            "translation": poem["translation"],
            "appreciation": poem["appreciation"],
            "theme": poem.get("theme") or "landscape",
        })
        counts[poem["category"]] += 1
        for name in poem.get("collections") or []:
            counts[name] += 1

    meta = load_js(os.path.join(ROOT, "data", "meta.js"))
    meta["total"] = len(kept)
    meta["counts"] = dict(counts)
    write_js(os.path.join(ROOT, "data", "catalog.js"), catalog)
    write_js(os.path.join(ROOT, "data", "meta.js"), meta)
    for pkg in PACKAGES:
        path = os.path.join(ROOT, "packages", pkg, "data", "poems.js")
        write_js(path, by_pkg.get(pkg) or [])
        size = os.path.getsize(path)
        if size > 1800 * 1024:
            raise SystemExit("package too large: %s %s" % (pkg, size))

    missing_notes = sum(1 for poem in kept if not poem.get("notes"))
    thin_talk = sum(1 for poem in kept if len(poem.get("appreciation") or "") < 40)
    english = sum(1 for poem in kept if re.search(r"[A-Za-z]{4,}", poem.get("translation") or ""))
    print("total", len(kept), "dropped", len(poems) - len(kept))
    print("missing_notes", missing_notes, "thin_talk", thin_talk, "latin_translation", english)
    print("counts", dict(counts))


if __name__ == "__main__":
    main()
