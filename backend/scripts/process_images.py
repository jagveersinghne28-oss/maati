"""Convert the raw phone photos into web-optimised WebP renditions (480w + 1100w, EXIF-rotated).
Run:  python backend/scripts/process_images.py
"""
from pathlib import Path
from PIL import Image, ImageOps
from catalog_data import all_image_ids

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "images" / "large"
OUT = ROOT / "frontend" / "public" / "img"
SIZES = {"w480": (480, 76), "w1100": (1100, 80)}

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for i in all_image_ids():
        f = SRC / f"IMG_{i}.jpg"
        if not f.exists():
            print("missing", f); continue
        im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
        for name, (w, q) in SIZES.items():
            r = im.copy(); r.thumbnail((w, w * 2), Image.LANCZOS)
            r.save(OUT / f"p{i}-{name}.webp", "WEBP", quality=q, method=6)
    print("done", len(all_image_ids()), "images")

if __name__ == "__main__":
    main()
