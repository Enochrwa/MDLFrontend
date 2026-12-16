#!/usr/bin/env python3
"""
Draws the small AVIF and WebP copies of the two logos that the pages load (docs/25, Sprint 15, P2).

The originals (src/assets/mdl-wordmark.png, 640 px wide, and src/assets/mdl-logo-full.png, 900 px wide) stay as the
fallback and as the source. The header shows the wordmark about 100 px wide and the sign-in page shows the full logo
about 135 px wide, so a phone was downloading five to eight times the pixels it painted. Two widths per format cover
1x to 4x screens; the browser picks one from `srcset` (src/components/site/ResponsiveLogo.tsx).

    pip install pillow
    python3 frontend/scripts/make-brand-images.py            # rewrite src/assets/brand/
    python3 frontend/scripts/make-brand-images.py --check    # exit 1 if the committed files are out of date

Pillow 11.3 or newer is needed for AVIF. The check compares sizes and dimensions only, not bytes, because encoder
versions differ.
"""
import argparse
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(ROOT, "src", "assets")
OUT = os.path.join(ASSETS, "brand")

# name -> (source file, widths to draw). A width must not exceed the source width (never enlarge).
LOGOS = {
    "mdl-wordmark": ("mdl-wordmark.png", (204, 408)),
    "mdl-logo-full": ("mdl-logo-full.png", (270, 540)),
}
FORMATS = {
    "avif": {"quality": 55, "speed": 0},
    "webp": {"quality": 82, "method": 6, "alpha_quality": 100},
}


def expected():
    for name, (source, widths) in LOGOS.items():
        with Image.open(os.path.join(ASSETS, source)) as src:
            sw, sh = src.size
        for w in widths:
            assert w <= sw, f"{name}: {w} px is wider than the source ({sw} px)"
            for ext in FORMATS:
                yield name, source, w, round(sh * w / sw), ext


def draw():
    os.makedirs(OUT, exist_ok=True)
    for name, source, w, h, ext in expected():
        with Image.open(os.path.join(ASSETS, source)) as src:
            img = src.convert("RGBA").resize((w, h), Image.LANCZOS)
        path = os.path.join(OUT, f"{name}-{w}.{ext}")
        img.save(path, format=ext.upper(), **FORMATS[ext])
        print(f"{os.path.relpath(path, ROOT)}  {w}x{h}  {os.path.getsize(path) / 1024:.1f} KB")


def check():
    bad = []
    for name, _source, w, h, ext in expected():
        path = os.path.join(OUT, f"{name}-{w}.{ext}")
        if not os.path.exists(path):
            bad.append(f"missing {os.path.relpath(path, ROOT)}")
            continue
        try:
            with Image.open(path) as im:
                if im.size != (w, h):
                    bad.append(f"{os.path.relpath(path, ROOT)} is {im.size[0]}x{im.size[1]}, expected {w}x{h}")
        except Exception as e:  # unreadable or unsupported
            bad.append(f"{os.path.relpath(path, ROOT)} cannot be read: {e}")
    if bad:
        print("\n".join(bad), file=sys.stderr)
        sys.exit(1)
    print("brand images are present and the right size")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    check() if args.check else draw()
