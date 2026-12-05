#!/usr/bin/env python3
"""Builds the two self-contained pages (index.html, kids/index.html) from src/.

Each output page has its styles, scripts and icon inlined, so it renders
correctly when opened on its own, from any folder or host.
Run after editing anything in src/:  python3 build.py
"""
import base64
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
PAGES = ["index.html", "kids/index.html"]
# Raster photos stay as separate optimised files (inlining megabytes of base64
# would bloat the HTML); both pages reference them under assets/img/.
RASTER = (".jpg", ".jpeg", ".png", ".webp", ".avif")


def build(page):
    source = SRC / page
    html = source.read_text()

    def read(ref):
        return (source.parent / ref).resolve()

    def css(m):
        return "<style>\n" + read(m.group(1)).read_text() + "</style>"

    def js(m):
        return "<script>\n" + read(m.group(1)).read_text() + "</script>"

    def icon(m):
        data = base64.b64encode(read(m.group(1)).read_bytes()).decode()
        return '<link rel="icon" href="data:image/svg+xml;base64,' + data + '">'

    html = re.sub(r'<link rel="stylesheet" href="((?:\.\./)?assets/[^"]+)">', css, html)
    html = re.sub(r'<script src="((?:\.\./)?assets/[^"]+)"></script>', js, html)
    html = re.sub(r'<link rel="icon" href="((?:\.\./)?assets/[^"]+)"[^>]*>', icon, html)
    def img(m):
        data = base64.b64encode(read(m.group(1)).read_bytes()).decode()
        return '<img src="data:image/svg+xml;base64,' + data + '"'

    html = re.sub(r'<img src="((?:\.\./)?assets/[^"]+\.svg)"', img, html)
    html = html.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n<!-- Built from src/ by build.py. Edit the files in src/, then run: python3 build.py -->", 1)

    out = ROOT / page
    out.parent.mkdir(exist_ok=True)
    out.write_text(html)
    print("built", page)


def copy_images():
    src_img = SRC / "assets" / "img"
    if not src_img.is_dir():
        return
    out_img = ROOT / "assets" / "img"
    out_img.mkdir(parents=True, exist_ok=True)
    for f in sorted(src_img.iterdir()):
        if f.suffix.lower() in RASTER:
            shutil.copy2(f, out_img / f.name)
            print("copied", f.name)


for p in PAGES:
    build(p)
copy_images()
