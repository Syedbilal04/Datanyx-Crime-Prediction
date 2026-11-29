# ADR 0009: Civic Atlas visual system for the demo

- **Status:** Accepted
- **Date:** 2026-11-29
- **Amends:** ADR 0005 (typeface and neutral palette only; everything else in 0005 stands)

## Context
ADR 0005 set a light civic dashboard with Inter and Tailwind's default slate. For the demo the site needs a recognisable identity without leaving the light civic direction. The team already had an original asset pack (`presentation/assets/datanyx-v1`, "Civic Atlas": ivory paper terrain and cobalt glass).

## Decision
- **Typefaces (weights 400–600, no heavier):** Schibsted Grotesk for headings and large figures (a grotesque drawn for a news publisher, which fits a news-evidence product), Public Sans for body and UI text (designed for government and civic interfaces). Both from Google Fonts. Inter is dropped.
- **Neutrals:** the Tailwind slate scale is re-tuned in `frontend/src/index.css` to cool atlas paper (`#f4f5f2`) through navy ink (`#0f1b2d`). Existing `slate-*` classes keep working.
- **Accent and status:** unchanged in meaning. Cobalt `#1d4ed8` stays the only accent; green, amber and red still mean confirmed, likely and unverified (or high/medium alerts).
- **Artwork:** Civic Atlas v1 hero and evidence panel, plus v2 pipeline, header and empty-state pieces (`presentation/assets/datanyx-v2`, reviewed in its `REVIEW.md`), served from `frontend/public/atlas/`. Artwork is decorative and never carries data, labels or map markers.
- **Motion:** one load sequence per page (hero rise, contour lines drawing in, the weekly brief rising into the hero), user-triggered transitions for the drawer and navigation, and a single soft pulse on the live-data dot. No count-up animation on statistics. `prefers-reduced-motion` turns all of it off.

## Consequences
The interface reads as one product across pages and on a projector. Any new colour beyond the status set still needs a reason (ADR 0005). New artwork must follow `presentation/assets/datanyx-v2/brief.md` and be reviewed before use.
