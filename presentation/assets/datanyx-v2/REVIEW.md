# Civic Atlas v2: generation and review log

Generated 29 Nov 2026 with the Codex CLI image tool from [brief.md](brief.md), two variants per asset where the run produced them. Every candidate was opened and reviewed by eye. Picks are copied to `selected/` and exported to `frontend/public/atlas/` by [build_selected.py](build_selected.py).

Review criteria: matches the v1 Civic Atlas look (ivory paper and cobalt glass), same 3/4 isometric camera across the pipeline set, plain background close to the app paper colour (#F4F5F2), no text, numbers, logos or anything that reads as real data.

Measured candidate background: RGB (241–243, 242–244, 239–242). The app paper is (244, 245, 242), so the art sits on the page without a visible box.

| Asset | Kept | Discarded | Why |
|---|---|---|---|
| stage-collect | `test-collect.png` (first test render) | `stage-collect-b.png` | Both are good; the kept one has a cleaner stack and stronger cobalt edges at small size |
| stage-merge | `stage-merge-a.png` | `stage-merge-b.png` | In b the middle glass channel crosses the others; a reads clearly as three reports becoming one |
| stage-place | `stage-place-a.png` | `stage-place-b.png` | b is top-down and breaks the shared isometric camera |
| stage-verify | `stage-verify-a.png` | `stage-verify-b.png` | b is top-down; a matches the set |
| stage-alert | `stage-alert-a.png` | (no b rendered) | Clear signal ripple; fine at 64 px |
| empty-state | `empty-state-a.png` | (no b rendered) | Quiet empty tray; front-on view is acceptable for a standalone empty state |
| model-prism | `model-prism-a.png` | `model-prism-b.png` | a has cleaner, evenly spaced strips |
| header-trends | `header-trends-a.png` | `header-trends-b.png` | a keeps the subject fully in the right half, leaving room for the page title |
| header-alerts | `header-alerts-a.png` | `header-alerts-b.png` | a is wider and calmer; b crowds the right edge |

All artwork is fictional decoration. The rising columns in `header-trends` and the ripple in `header-alerts` are not data and must never carry labels, numbers or map markers.
