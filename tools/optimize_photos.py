"""Genera miniaturas WebP a partir de las fotos ya existentes.
No modifica originales, no añade metadatos personales y no usa servicios externos.
"""
import json
import re
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1] / "fotos" / "monitores"
target = root / "thumbs"
target.mkdir(exist_ok=True)
names = json.loads((root / "index.json").read_text(encoding="utf-8"))
optimized = []
before = after = 0
for slug in names:
    if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9-]+", slug):
        raise ValueError("Nombre de recurso no válido")
    source = root / (slug + ".jpg")
    if not source.is_file():
        continue
    output = target / (slug + ".webp")
    tmp = target / (slug + ".tmp")
    with Image.open(source) as image:
        photo = ImageOps.exif_transpose(image).convert("RGB")
        photo.thumbnail((192, 192), Image.Resampling.LANCZOS)
        photo.save(tmp, format="WEBP", quality=82, method=6)
    if tmp.stat().st_size < source.stat().st_size:
        tmp.replace(output)
        optimized.append(slug)
        before += source.stat().st_size
        after += output.stat().st_size
    else:
        tmp.unlink()
        if output.exists():
            output.unlink()
manifest = {"version": 1, "slugs": optimized, "original_bytes": before, "thumbnail_bytes": after}
(target / "index.json").write_text(json.dumps(manifest, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Miniaturas: {len(optimized)}; originales: {before} bytes; derivados: {after} bytes.")
