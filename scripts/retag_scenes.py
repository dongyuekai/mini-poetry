# -*- coding: utf-8 -*-
"""Rewrite each poem theme from its title and lines."""
import json
import os
import sys

ROOT = r"d:\projects\mini-poetry"
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from poem_scene import pick_scene

PACKAGES = ("tang", "tang2", "tang3", "song", "song2", "song3", "classic")


def load_js(path):
    text = open(path, encoding="utf-8").read().strip().rstrip(";")
    return json.loads(text.split("=", 1)[1])


def write_js(path, data):
    with open(path, "w", encoding="utf-8") as f:
        f.write("module.exports = ")
        f.write(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        f.write(";\n")
    print("wrote", path, os.path.getsize(path))


def main():
    scenes = {}
    for name in PACKAGES:
        path = os.path.join(ROOT, "packages", name, "data", "poems.js")
        poems = load_js(path)
        for poem in poems:
            scene = pick_scene(poem.get("title"), poem.get("lines"), poem.get("tags"))
            poem["theme"] = scene
            scenes[poem["id"]] = scene
        write_js(path, poems)

    catalog_path = os.path.join(ROOT, "data", "catalog.js")
    catalog = load_js(catalog_path)
    missing = 0
    for item in catalog:
        scene = scenes.get(item["id"])
        if not scene:
            missing += 1
            continue
        item["theme"] = scene
    write_js(catalog_path, catalog)
    print("retagged", len(scenes), "missing", missing)


if __name__ == "__main__":
    main()
