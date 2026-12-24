# -*- coding: utf-8 -*-
"""Pick a cover scene from a poem title, lines and tags."""

# Cover files that exist in assets/covers. Aliases collapse onto these.
COVER_SCENES = (
    "plum", "moon", "snow", "spring", "waterfall", "bamboo", "willow", "lotus",
    "goose", "rain", "farewell", "boat", "river", "autumn", "landscape",
    "scholar", "dawn", "winter", "temple", "farm", "chrysanthemum", "peach",
    "frontier",
)

ALIAS = {
    "night": "moon",
    "mountain": "landscape",
    "pine": "landscape",
    "tower": "landscape",
    "study": "scholar",
    "homesick": "farm",
}

# Longer keys are checked first so 梅花 is not counted twice as 梅.
# title, body, tag weights are per distinct key.
RULES = (
    ("plum", ("梅花", "梅"), ("梅花", "暗香", "疏影", "梅"), 9, 3),
    ("waterfall", ("瀑布",), ("瀑布", "飞流", "观瀑"), 9, 4),
    ("goose", ("咏鹅", "鹅", "雁"), ("鹅", "雁"), 9, 3),
    ("lotus", ("荷", "莲", "采莲", "爱莲"), ("荷花", "莲叶", "莲", "荷", "藕"), 9, 4),
    ("bamboo", ("竹",), ("幽篁", "竹"), 8, 3),
    ("chrysanthemum", ("菊",), ("菊", "东篱"), 8, 3),
    ("peach", ("桃花", "桃"), ("桃花",), 8, 3),
    ("willow", ("柳", "杨柳"), ("杨柳", "柳"), 8, 3),
    ("pine", ("松",), ("松",), 7, 2),
    ("temple", ("寺",), ("寺",), 6, 2),
    ("frontier", ("出塞", "凉州", "从军", "塞"), ("羌笛", "胡马", "长城", "烽火", "边关", "塞上"), 7, 3),
    ("farm", ("悯农", "田家", "村居"), ("锄禾", "田家", "农人", "村居"), 8, 3),
    ("snow", ("江雪", "雪"), ("雪",), 8, 3),
    ("moon", ("静夜思", "明月", "月"), ("明月", "月光", "婵娟", "月"), 8, 3),
    ("rain", ("清明", "雨"), ("雨",), 8, 3),
    ("farewell", ("送", "别", "留别"), ("送君", "离别", "送别"), 8, 3),
    ("tower", ("楼",), ("楼",), 5, 2),
    ("boat", ("舟", "船", "泊船"), ("孤舟", "扁舟", "渔舟", "客船", "帆"), 6, 2),
    ("homesick", ("回乡", "思乡", "还乡"), ("故乡", "思乡", "还乡", "乡愁", "异乡"), 8, 3),
    ("study", ("读书",), ("读书",), 7, 2),
    ("autumn", ("秋",), ("秋", "枫", "枫林"), 6, 2),
    ("spring", ("春",), ("春", "莺", "燕"), 6, 2),
    ("river", ("江", "河", "湖"), ("江", "河", "湖"), 4, 2),
    ("mountain", ("山",), ("山", "峰"), 4, 2),
    ("night", ("夜",), ("夜",), 6, 2),
    ("winter", ("冬",), ("霜", "冬"), 5, 2),
    ("scholar", ("书",), ("书斋",), 3, 2),
)

# Poems whose title hides the real picture.
TITLE_SCENE = {
    "春晓": "spring",
    "梅花": "plum",
    "静夜思": "moon",
    "江雪": "snow",
    "咏鹅": "goose",
    "竹里馆": "bamboo",
    "望庐山瀑布": "waterfall",
    "清明": "rain",
    "芙蓉楼送辛渐": "farewell",
    "晓出净慈寺送林子方": "lotus",
    "小池": "lotus",
    "咏柳": "willow",
    "悯农": "farm",
    "村居": "farm",
    "送元二使安西": "farewell",
    "黄鹤楼送孟浩然之广陵": "farewell",
    "枫桥夜泊": "moon",
    "登鹳雀楼": "landscape",
    "出塞": "frontier",
    "凉州词": "frontier",
    "山行": "autumn",
}


MONTH_WORDS = (
    "正月", "二月", "三月", "四月", "五月", "六月",
    "七月", "八月", "九月", "十月", "十一月", "十二月",
    "冬月", "腊月", "岁月", "日月",
)


def _keys_hit(text, keys):
    hits = []
    for key in sorted(keys, key=len, reverse=True):
        haystack = text
        if key == "月":
            for word in MONTH_WORDS:
                haystack = haystack.replace(word, "")
        if key and key in haystack and not any(key in prev for prev in hits):
            hits.append(key)
    return hits


def _cover(scene):
    scene = ALIAS.get(scene, scene)
    return scene if scene in COVER_SCENES else "landscape"


def pick_scene(title, lines, tags=None):
    title = str(title or "")
    body = "".join(lines or [])
    tagblob = "".join(tags or [])
    if title in TITLE_SCENE:
        return _cover(TITLE_SCENE[title])

    scores = {}
    for scene, title_keys, body_keys, title_w, body_w in RULES:
        title_text = title
        body_text = body
        if scene == "lotus":
            title_text = title.replace("芙蓉楼", "")
            body_text = body.replace("芙蓉楼", "")
        score = len(_keys_hit(title_text, title_keys)) * title_w
        score += len(_keys_hit(body_text, body_keys)) * body_w
        score += len(_keys_hit(tagblob, title_keys)) * 2
        scores[scene] = scores.get(scene, 0) + score

    # A plum poem that mentions snow only to deny it should stay on plum.
    if "梅" in title + body and ("不是雪" in body or "疑是雪" in body or "似雪" in body):
        scores["snow"] = scores.get("snow", 0) - 8
        scores["plum"] = scores.get("plum", 0) + 6

    # Lotus lines are the subject even when the title says farewell or temple.
    if any(key in body for key in ("莲叶", "荷花", "莲叶何田田")):
        scores["lotus"] = scores.get("lotus", 0) + 8

    rank = {scene: index for index, (scene, _, _, _, _) in enumerate(RULES)}
    best = "landscape"
    best_score = 0
    for scene, score in scores.items():
        if score > best_score or (score == best_score and score > 0 and rank.get(scene, 99) < rank.get(best, 99)):
            best = scene
            best_score = score
    return _cover(best)


SCENE_IDS = list(COVER_SCENES)
