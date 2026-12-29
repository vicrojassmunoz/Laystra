"""Prepara las imágenes y fuentes de web/ a partir de las capturas y de los recursos de la app.

Desde la raíz:  uv run --no-project --with pillow --with fonttools --with brotli python tools/visual/web_imagenes.py
"""

import shutil
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "web/public/laystra"
ASSETS = ROOT / "mobile/assets"
FIGURES = [
    "escena-atenea", "heracles-jabali", "greca", "palmeta", "rayo",
    *(f"atleta-{p}" for p in ("cuerpo", "pesas", "pecho", "espalda", "hombros", "biceps", "triceps", "piernas", "core")),
    *(f"medallon-{f}-oscuro" for f in ("atenea", "heracles", "aquiles", "ayax", "nike", "hermes", "corredor", "castor")),
]

for folder in ("capturas", "figuras", "fuentes"):
    (OUT / folder).mkdir(parents=True, exist_ok=True)

for mode in ("claro", "oscuro"):
    for shot in sorted((ROOT / "capturas/web" / mode).glob("*.png")):
        image = Image.open(shot).convert("RGB")
        image = image.resize((780, round(image.height * 780 / image.width)), Image.LANCZOS)
        image.save(OUT / "capturas" / f"{shot.stem}-{mode}.webp", quality=84, method=6)

for name in FIGURES:
    Image.open(ASSETS / "figuras" / f"{name}.png").convert("RGBA").save(
        OUT / "figuras" / f"{name}.webp", lossless=True, method=6
    )

for name in ("Piazzolla-Black", "SofiaSans-Medium", "SofiaSans-Bold"):
    font = TTFont(ASSETS / "fonts" / f"{name}.ttf")
    font.flavor = "woff2"
    font.save(OUT / "fuentes" / f"{name}.woff2")
for name in ("OFL-piazzolla.txt", "OFL-sofiasans.txt"):
    shutil.copy(ASSETS / "fonts" / name, OUT / "fuentes" / name)
shutil.copy(ASSETS / "favicon.png", OUT / "favicon.png")
Image.open(ASSETS / "icon.png").convert("RGB").resize((180, 180), Image.LANCZOS).save(OUT / "icono.png")

print("Peso:", sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file()) // 1024, "KB")
