"""Export the original artwork into delivery formats and record file metadata."""

import hashlib
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
ASSETS = {
    "evidence-panel": {"width": 640, "role": "Preferred opaque evidence illustration", "transparent": False},
    "civic-atlas-hero": {"width": 960, "role": "Decorative landscape hero", "transparent": False},
    "evidence-lens": {"width": 640, "role": "Decorative evidence illustration", "transparent": True},
    "civic-atlas-portrait": {"width": 640, "role": "Decorative portrait cover", "transparent": False},
}


def main():
    records = []
    for name, spec in ASSETS.items():
        with Image.open(ROOT / f"{name}.png") as source:
            source.load()
            image = source.convert("RGBA" if spec["transparent"] else "RGB")
            image.save(ROOT / f"{name}.webp", quality=86, method=6)
            image.save(ROOT / f"{name}.avif", quality=60, speed=6)
            if not spec["transparent"]:
                image.save(ROOT / f"{name}.jpg", quality=90, optimize=True, progressive=True)
            width = spec["width"]
            height = round(image.height * width / image.width)
            small = image.resize((width, height), Image.Resampling.LANCZOS)
            small.save(ROOT / f"{name}-{width}.webp", quality=86, method=6)

        for file in sorted(ROOT.glob(f"{name}.*")) + [ROOT / f"{name}-{width}.webp"]:
            if file.suffix not in {".png", ".webp", ".avif", ".jpg"}:
                continue
            with Image.open(file) as exported:
                exported.load()
                alpha = exported.getchannel("A") if "A" in exported.getbands() else None
                alpha_range = list(alpha.getextrema()) if alpha is not None else None
                if spec["transparent"]:
                    assert alpha_range == [0, 255], f"Missing full alpha range: {file.name}"
                records.append({
                    "file": file.name,
                    "role": spec["role"],
                    "format": exported.format,
                    "width": exported.width,
                    "height": exported.height,
                    "bytes": file.stat().st_size,
                    "alpha_range": alpha_range,
                    "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
                    "illustrative_only": True,
                    "delivery_status": "review-alpha-edges" if spec["transparent"] else "ready-for-layout",
                })

    manifest = {
        "collection": "Datanyx Civic Atlas v1",
        "date": "2026-11-29",
        "geography": "Fictional decorative geography; not a crime or risk visualization.",
        "assets": records,
        "vector_companion": "contour-field.svg",
    }
    (ROOT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"raster_files": len(records), "files": records}, indent=2))


if __name__ == "__main__":
    main()
