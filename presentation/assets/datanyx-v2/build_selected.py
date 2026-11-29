"""Export the reviewed Civic Atlas v2 picks to web sizes for the frontend.

Run from the repo root:  .venv\\Scripts\\python presentation/assets/datanyx-v2/build_selected.py
Masters stay in presentation/assets/datanyx-v2/selected/; web copies go to frontend/public/atlas/.
Rejected candidates are listed in REVIEW.md with the reason, and are not exported.
"""
from pathlib import Path
import shutil

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PUBLIC = ROOT / "frontend" / "public" / "atlas"

# id -> (chosen candidate, web path relative to frontend/public/atlas, web width)
PICKS = {
    "stage-collect": ("test-collect.png", "stages/collect.webp", 320),
    "stage-merge": ("stage-merge-a.png", "stages/merge.webp", 320),
    "stage-place": ("stage-place-a.png", "stages/place.webp", 320),
    "stage-verify": ("stage-verify-a.png", "stages/verify.webp", 320),
    "stage-alert": ("stage-alert-a.png", "stages/alert.webp", 320),
    "empty-state": ("empty-state-a.png", "empty-state.webp", 360),
    "model-prism": ("model-prism-a.png", "headers/model.webp", 1100),
    "header-trends": ("header-trends-a.png", "headers/trends.webp", 1400),
    "header-alerts": ("header-alerts-a.png", "headers/alerts.webp", 1400),
}


def main() -> None:
    (HERE / "selected").mkdir(exist_ok=True)
    for asset_id, (src_name, web_rel, width) in PICKS.items():
        src = HERE / "candidates" / src_name
        if not src.exists():
            print(f"skip {asset_id}: {src_name} not generated yet")
            continue
        shutil.copy2(src, HERE / "selected" / f"{asset_id}.png")
        im = Image.open(src).convert("RGB")
        height = round(im.height * width / im.width)
        im = im.resize((width, height), Image.LANCZOS)
        out = PUBLIC / web_rel
        out.parent.mkdir(parents=True, exist_ok=True)
        im.save(out, "WEBP", quality=84, method=6)
        print(f"{asset_id}: {src_name} -> {out.relative_to(ROOT)} {width}x{height} {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
