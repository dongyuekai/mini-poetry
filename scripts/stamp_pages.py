# -*- coding: utf-8 -*-
import os
import shutil

ROOT = r"d:\projects\mini-poetry"
SRC = os.path.join(ROOT, "packages", "tang", "pages", "detail")
PACKAGES = ["tang", "tang2", "tang3", "song", "song2", "song3", "classic"]

for pkg in PACKAGES:
    dest = os.path.join(ROOT, "packages", pkg, "pages", "detail")
    os.makedirs(dest, exist_ok=True)
    if os.path.abspath(dest) != os.path.abspath(SRC):
        for name in os.listdir(SRC):
            shutil.copy2(os.path.join(SRC, name), os.path.join(dest, name))
    # depth is the same for every package: pages/detail -> package -> packages -> root
    print("stamped", pkg)
