# -*- coding: utf-8 -*-
"""Build WeChat mini-program poetry corpus from public datasets."""
import json
import os
import re
from collections import defaultdict

import zhconv

ROOT = r"d:\projects\mini-poetry"
RAW = os.path.join(ROOT, "_raw")

PROSE_TAGS = {"古文观止", "初中文言文", "高中文言文", "文言文", "诸子百家", "历史"}
SKIP_DYNASTY = {"近代", "现代", "当代", "近现代"}
CI_HINTS = ("词", "宋词", "婉约", "豪放")

THEME_RULES = [
    ("moon", ("月", "婵娟", "蟾", "夜")),
    ("snow", ("雪", "寒江", "冰")),
    ("winter", ("冬", "霜", "冷")),
    ("plum", ("梅", "暗香")),
    ("spring", ("春", "花", "燕", "莺", "桃", "柳")),
    ("autumn", ("秋", "枫", "菊", "雁", "落叶")),
    ("waterfall", ("瀑", "泉", "溪")),
    ("river", ("江", "河", "湖", "舟", "船", "帆", "水")),
    ("scholar", ("书", "酒", "琴", "友", "客")),
    ("dawn", ("山", "峰", "岭", "云")),
    ("landscape", ("塞", "关", "城", "楼")),
]


def simp(text):
    if text is None:
        return ""
    return zhconv.convert(str(text), "zh-cn")


def clean(text):
    text = simp(text or "")
    text = text.replace("\r", "")
    text = text.replace("\u3000", "")
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def load_json(name):
    with open(os.path.join(RAW, name), "r", encoding="utf-8") as f:
        return json.load(f)


def load_jsonl(name):
    rows = []
    with open(os.path.join(RAW, name), "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    return rows


def tags_of(item):
    t = item.get("type") or []
    if isinstance(t, str):
        return [simp(t)]
    return [simp(x) for x in t if x]


def compact_len(text):
    return len(re.sub(r"\s+", "", text or ""))


def first_clause(text, n=10):
    t = re.sub(r"\s+", "", clean(text))
    t = re.sub(r"[（(].*?[）)]", "", t)
    return t[:n]


def norm_title(title):
    t = clean(title)
    t = re.sub(r"[（(].*?[）)]", "", t)
    t = t.replace(" ", "").replace("·", "·")
    t = t.split("/")[0].strip()
    return t


def parse_notes(remark):
    notes = []
    for line in clean(remark).split("\n"):
        line = line.strip(" ；;。")
        if not line or len(line) < 2:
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
        if len(notes) >= 16:
            break
    return notes


def split_lines(content):
    text = clean(content)
    text = re.sub(r"[（(][^）)]{0,40}一作[^）)]*[）)]", "", text)
    raw_lines = []
    for para in text.split("\n"):
        para = para.strip()
        if not para:
            continue
        # keep short poetic lines; split very long prose-like lines on sentence punctuation
        if len(para) > 42 and para.count("。") >= 2:
            parts = re.split(r"(?<=[。！？])", para)
            raw_lines.extend([p.strip() for p in parts if p.strip()])
        else:
            raw_lines.append(para)
    return raw_lines or [text]


def pick_theme(title, content, tags):
    blob = title + content + "".join(tags)
    for theme, keys in THEME_RULES:
        if any(k in blob for k in keys):
            return theme
    return "landscape"


def category_of(dynasty, title, tags, content):
    tagset = set(tags)
    if "诗经" in tagset or (dynasty == "先秦" and "国风" in title):
        return "shijing"
    if "楚辞" in tagset or dynasty == "先秦" and any(k in title for k in ("离骚", "九歌", "天问", "九章")):
        return "chuci"
    if dynasty == "先秦":
        if "诗经" in tagset:
            return "shijing"
        return "shijing" if compact_len(content) < 220 else "chuci"
    if "乐府" in tagset or title.endswith("行") and dynasty in ("两汉", "魏晋", "南北朝"):
        if dynasty in ("两汉", "魏晋", "南北朝", "隋代"):
            return "yuefu"
    if dynasty in ("两汉", "魏晋", "南北朝", "隋代"):
        return "yuefu"
    if dynasty == "唐代":
        return "tang"
    if dynasty in ("宋代", "五代"):
        joined = "".join(tags) + title
        if "宋词" in joined or "·" in title or any(h in joined for h in ("浣溪沙", "蝶恋花", "念奴娇", "水调歌头", "菩萨蛮", "西江月", "清平乐", "如梦令", "满江红", "沁园春", "虞美人", "卜算子", "鹧鸪天", "临江仙", "渔家傲", "江城子", "浪淘沙", "采桑子", "忆江南", "诉衷情", "踏莎行", "青玉案", "永遇乐", "贺新郎", "摸鱼儿", "水龙吟", "扬州慢", "声声慢", "醉花阴", "一剪梅", "武陵春", "鹊桥仙", "钗头凤")):
            return "songci"
        # ci often has irregular line lengths
        lines = split_lines(content)
        lens = [compact_len(x) for x in lines if compact_len(x) > 0]
        if lens and (max(lens) - min(lens) >= 3 or "宋词三百首" in tagset):
            return "songci"
        return "songshi"
    if dynasty == "元代":
        return "yuanqu"
    if dynasty in ("明代", "清代", "金朝"):
        if "·" in title or "词" in "".join(tags):
            return "qingci"
        return "mingqing"
    return "mingqing"


PKG = {
    "tang": "tang",
    "songci": "song",
    "songshi": "song",
    "shijing": "classic",
    "chuci": "classic",
    "yuefu": "classic",
    "yuanqu": "classic",
    "qingci": "classic",
    "mingqing": "classic",
}

LONG_OK = ("长恨歌", "琵琶行", "琵琶引", "连昌宫词", "圆圆曲", "离骚", "木兰诗", "木兰辞", "孔雀东南飞", "春江花月夜")
VARIANT = str.maketrans({
    "阑": "栏",
    "馀": "余",
    "峯": "峰",
    "裏": "里",
    "於": "于",
    "祇": "只",
    "昇": "升",
    "羣": "群",
    "喫": "吃",
})


def canon(text):
    t = simp(text)
    t = re.sub(r"[（(].*?[）)]", "", t)
    t = t.translate(VARIANT)
    return re.sub(r"[\s，。！？、；：,.!?;:\·・“”\"'《》]", "", t)


def js_module(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    body = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    with open(path, "w", encoding="utf-8") as f:
        f.write("module.exports = ")
        f.write(body)
        f.write(";\n")
    print("wrote", path, os.path.getsize(path))


def anthology_index():
    tang = {}
    data = load_json("tang300.json")
    for group in data["content"]:
        form = simp(group["type"])
        for poem in group["content"]:
            title = norm_title(poem["chapter"])
            author = simp(poem["author"]).replace("唐代：", "").strip()
            tang[(title, author)] = form
            tang[(title, "")] = form
    song = set()
    for poem in load_json("song300.json"):
        author = simp(poem["author"])
        fl = first_clause("".join(poem["paragraphs"]), 8)
        song.add((author, fl))
    primary = set()
    # qianjiashi titles as extra school canon
    qj = load_json("qianjiashi.json")
    school = set()
    for group in qj["content"]:
        for poem in group["content"]:
            school.add(norm_title(poem["chapter"]))
    shijing_titles = {norm_title(x["title"]) for x in load_json("shijing.json")}
    return tang, song, school, shijing_titles


def main():
    rows = []
    for name in ["guwen0-1000.json", "guwen1001-2000.json", "guwen2001-3000.json", "guwen3001-4000.json"]:
        rows.extend(load_jsonl(name))

    tang_idx, song_idx, school_titles, shijing_titles = anthology_index()

    poems = []
    seen = set()
    for item in rows:
        dynasty = simp(item.get("dynasty") or "")
        if dynasty in SKIP_DYNASTY:
            continue
        tags = tags_of(item)
        if PROSE_TAGS.intersection(tags):
            continue
        translation = clean(item.get("translation") or "")
        appreciation = clean(item.get("shangxi") or "")
        remark = clean(item.get("remark") or "")
        content = clean(item.get("content") or "")
        if not translation or not (appreciation or remark):
            continue
        if compact_len(content) < 12 or compact_len(content) > 2400:
            continue
        title = norm_title(item.get("title") or "")
        author = clean(item.get("writer") or "佚名")
        key = (title, author, first_clause(content, 12))
        if key in seen:
            continue
        seen.add(key)

        cat = category_of(dynasty, title, tags, content)
        if title in shijing_titles:
            cat = "shijing"
        collections = []
        form = ""
        if (title, author) in tang_idx or (title, "") in tang_idx and cat == "tang":
            collections.append("唐诗三百首")
            form = tang_idx.get((title, author)) or tang_idx.get((title, "")) or ""
        if (author, first_clause(content, 8)) in song_idx:
            collections.append("宋词三百首")
            cat = "songci"
        if "小学古诗" in tags or "早教古诗100首" in tags or title in school_titles:
            collections.append("小学必背")
        if "唐诗三百首" in tags and "唐诗三百首" not in collections:
            collections.append("唐诗三百首")
        if "宋词三百首" in tags and "宋词三百首" not in collections:
            collections.append("宋词三百首")
            cat = "songci"

        notes = parse_notes(remark)
        if not notes and remark:
            notes = [{"word": "", "meaning": remark[:240]}]
        if not appreciation:
            appreciation = remark

        # keep appreciation readable on phone, preserve full text up to a generous cap
        if len(appreciation) > 1600:
            appreciation = appreciation[:1600].rstrip() + "……"
        if len(translation) > 1200:
            translation = translation[:1200].rstrip() + "……"

        lines = split_lines(content)
        if len(lines) >= 28 and not any(k in title for k in LONG_OK):
            continue
        excerpt = "".join(lines)[:28]
        theme = pick_theme(title, content, tags)
        poem_id = "p%04d" % (len(poems) + 1)
        poems.append({
            "id": poem_id,
            "title": title,
            "author": author,
            "dynasty": dynasty,
            "category": cat,
            "collections": collections,
            "form": form,
            "tags": tags[:8],
            "lines": lines,
            "notes": notes,
            "translation": translation,
            "appreciation": appreciation,
            "excerpt": excerpt,
            "theme": theme,
            "pkg": PKG[cat],
        })

    # retag anthologies by full text, tolerating common variant characters
    tang_raw = load_json("tang300.json")
    tang_bodies = []
    for group in tang_raw["content"]:
        form = simp(group["type"])
        for poem in group["content"]:
            tang_bodies.append((simp(poem["author"]).replace("唐代：", "").strip(), canon("".join(poem["paragraphs"]))[:10], form))
    song_bodies = []
    for poem in load_json("song300.json"):
        song_bodies.append((simp(poem["author"]), canon("".join(poem["paragraphs"]))[:10]))

    for p in poems:
        body = canon("".join(p["lines"]))
        author = p["author"].replace("馀", "余")
        for ta, tb, form in tang_bodies:
            if tb and tb in body and (ta == author or ta in author or author in ta):
                if "唐诗三百首" not in p["collections"]:
                    p["collections"].append("唐诗三百首")
                if not p["form"]:
                    p["form"] = form
                break
        for sa, sb in song_bodies:
            if sb and sb in body and (sa == author or sa in author or author in sa):
                if "宋词三百首" not in p["collections"]:
                    p["collections"].append("宋词三百首")
                p["category"] = "songci"
                p["pkg"] = "song"
                break

    # stable pleasant order: famous collections first inside each package, then title
    def sort_key(p):
        famous = 0 if p["collections"] else 1
        return (famous, p["author"], p["title"])

    poems.sort(key=sort_key)
    for i, p in enumerate(poems, 1):
        p["id"] = "p%04d" % i

    catalog = []
    buckets = defaultdict(list)
    for p in poems:
        catalog.append({
            "id": p["id"],
            "title": p["title"],
            "author": p["author"],
            "dynasty": p["dynasty"],
            "category": p["category"],
            "collections": p["collections"],
            "form": p["form"],
            "q": "".join(p["lines"])[:48],
            "theme": p["theme"],
            "pkg": p["pkg"],
        })
        buckets[p["pkg"]].append({
            "id": p["id"],
            "title": p["title"],
            "author": p["author"],
            "dynasty": p["dynasty"],
            "category": p["category"],
            "collections": p["collections"],
            "form": p["form"],
            "tags": p["tags"],
            "lines": p["lines"],
            "notes": p["notes"],
            "translation": p["translation"],
            "appreciation": p["appreciation"],
            "theme": p["theme"],
        })

    counts = defaultdict(int)
    for p in poems:
        counts[p["category"]] += 1
        for c in p["collections"]:
            counts[c] += 1

    meta = {
        "total": len(poems),
        "counts": dict(counts),
        "categories": [
            {"id": "tang", "name": "唐诗", "desc": "盛唐气象，诗国高峰", "theme": "dawn"},
            {"id": "songci", "name": "宋词", "desc": "长短句里的婉约与豪放", "theme": "river"},
            {"id": "songshi", "name": "宋诗", "desc": "理趣与日常中的宋调", "theme": "scholar"},
            {"id": "shijing", "name": "诗经", "desc": "风雅颂，先秦歌谣", "theme": "spring"},
            {"id": "chuci", "name": "楚辞", "desc": "香草美人，楚地奇文", "theme": "autumn"},
            {"id": "yuefu", "name": "乐府古诗", "desc": "汉魏风骨，乐府遗音", "theme": "landscape"},
            {"id": "yuanqu", "name": "元曲", "desc": "散曲小令，本色当行", "theme": "plum"},
            {"id": "qingci", "name": "清词", "desc": "清空婉转，词心未远", "theme": "moon"},
            {"id": "mingqing", "name": "明清诗词", "desc": "明清诗人的家国与日常", "theme": "winter"},
        ],
        "collections": [
            {"id": "唐诗三百首", "name": "唐诗三百首", "theme": "dawn"},
            {"id": "宋词三百首", "name": "宋词三百首", "theme": "river"},
            {"id": "小学必背", "name": "小学必背", "theme": "spring"},
        ],
    }

    # keep each subpackage safely under WeChat's 2MB limit
    split_buckets = {}
    catalog_pkg = {}
    for pkg, items in buckets.items():
        chunks = [[]]
        size = 0
        for item in items:
            piece = len(json.dumps(item, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
            if chunks[-1] and size + piece > 1800 * 1024:
                chunks.append([])
                size = 0
            chunks[-1].append(item)
            size += piece
        for idx, chunk in enumerate(chunks):
            name = pkg if idx == 0 else "%s%d" % (pkg, idx + 1)
            split_buckets[name] = chunk
            for item in chunk:
                catalog_pkg[item["id"]] = name
    for row in catalog:
        row["pkg"] = catalog_pkg[row["id"]]

    js_module(os.path.join(ROOT, "data", "catalog.js"), catalog)
    js_module(os.path.join(ROOT, "data", "meta.js"), meta)
    pkg_root = os.path.join(ROOT, "packages")
    if os.path.isdir(pkg_root):
        for name in os.listdir(pkg_root):
            data_file = os.path.join(pkg_root, name, "data", "poems.js")
            if os.path.exists(data_file) and name not in split_buckets:
                os.remove(data_file)
    for pkg, items in split_buckets.items():
        js_module(os.path.join(ROOT, "packages", pkg, "data", "poems.js"), items)

    # coverage report
    tang300 = sum(1 for p in poems if "唐诗三百首" in p["collections"])
    song300 = sum(1 for p in poems if "宋词三百首" in p["collections"])
    missing_notes = sum(1 for p in poems if not p["notes"])
    print("total", len(poems))
    print("counts", dict(counts))
    print("tang300 matched", tang300, "song300 matched", song300)
    print("missing notes", missing_notes)
    print("packages", {k: len(v) for k, v in split_buckets.items()})
    # sample
    for p in poems:
        if p["title"] == "静夜思":
            print("sample", p["id"], p["author"], p["lines"], p["notes"][:2], p["translation"][:40])
            break


if __name__ == "__main__":
    main()
