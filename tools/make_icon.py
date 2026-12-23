#!/usr/bin/env python3
"""BundaCare Arunika launcher icon: anime heart held by hands, fetus inside.

Source: tools/logo-anime-source.png (full-bleed pastel pink). Zoomed out
with edge-color extension so adaptive-icon masking never crops it.
"""
import pathlib

import numpy as np
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
raw = Image.open(ROOT / "tools/logo-anime-source.png").convert("RGB")
a = np.array(raw)
pad = int(raw.width * 0.06)
padded = Image.fromarray(np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode="edge"))

fg = padded.resize((432, 432), Image.LANCZOS)
out = ROOT / "app/src/main/res/drawable-nodpi"
out.mkdir(parents=True, exist_ok=True)
fg.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(
    out / "ic_launcher_foreground.png", optimize=True)

legacy = padded.resize((512, 512), Image.LANCZOS).convert("RGBA")
m = Image.new("L", (512, 512), 0)
ImageDraw.Draw(m).rounded_rectangle([0, 0, 511, 511], radius=int(512 * 0.225), fill=255)
legacy.putalpha(m)
legacy.save(ROOT / "icon-512.png")
for name, size in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96),
                   ("xxhdpi", 144), ("xxxhdpi", 192)]:
    d = ROOT / "app/src/main/res" / f"mipmap-{name}"
    d.mkdir(parents=True, exist_ok=True)
    ic = legacy.resize((size, size), Image.LANCZOS).quantize(
        colors=256, method=Image.Quantize.FASTOCTREE)
    ic.save(d / "ic_launcher.png", optimize=True)
    ic.save(d / "ic_launcher_round.png", optimize=True)
print("anime icon ok")
