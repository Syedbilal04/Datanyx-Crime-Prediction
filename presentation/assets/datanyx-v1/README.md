# Datanyx Civic Atlas asset pack

Original artwork for introductory, methodology and presentation surfaces. Palette: ivory, pale slate and cobalt. All terrain is fictional decoration, not mapped crime data or a representation of Telangana.

Open [preview.html](preview.html) locally to browse the assets, download alternate formats and inspect transparent edges on light/dark surfaces. The browser connection used during preparation could not reach the local preview server; the gallery's browser rendering remains unverified. The images themselves were inspected directly and their formats/dimensions decoded locally.

## Asset plan and selected files

| Asset | Original size | Formats | Intended use |
|---|---|---|---|
| [Civic Atlas hero](civic-atlas-hero.png) | 1536 × 1024 | PNG, WebP, AVIF, JPEG; 960 × 640 WebP | Wide introductory artwork with quiet space for live HTML copy |
| [Evidence panel](evidence-panel.png) | 1254 × 1254 | PNG, WebP, AVIF, JPEG; 640 × 640 WebP | Preferred finished evidence/methodology illustration on ivory |
| [Evidence lens](evidence-lens.png) | 1254 × 1254 | Transparent PNG, WebP, AVIF; 640 × 640 WebP | Optional cutout; fine colored/white alpha fringes remain, particularly visible on dark surfaces |
| [Civic Atlas portrait](civic-atlas-portrait.png) | 1024 × 1536 | PNG, WebP, AVIF, JPEG; 640 × 960 WebP | Portrait cover with space above the illustration |
| [Contour field](contour-field.svg) | 1600 × 900 viewBox | Native editable SVG | Decorative background curves; transparent canvas |

The opaque evidence panel is the deployment recommendation. The cutout is included for experimentation with light backgrounds, not as a claim of flawless compositing. Transparency is genuine alpha, but alpha-channel validation alone does not establish clean edges.

## Format choices

- **PNG:** original raster masters. Preserve these for later revisions.
- **WebP:** practical web delivery, including alpha for the evidence lens.
- **AVIF:** compact alternative, with WebP/PNG fallback through a `picture` element.
- **JPEG:** opaque illustrations for slide tools and conventional image workflows. No JPEG cutout is supplied because it would lose transparency.
- **SVG:** scalable curves that can be edited or animated as paths. It does not contain embedded raster artwork.

Responsive WebP variants preserve the original aspect ratio. No upscaling, fake SVG wrapping, raster-to-Lottie conversion or 3D mesh generation is included.

## Usage and motion

Keep page copy and factual content outside the image. Use the real application map for incidents. Do not overlay data markers on the fictional terrain, label the sculpture as a real place, or use it as evidence of geographic coverage.

Use `alt=""` when the image is purely decorative and adjacent text explains the section. For a standalone illustration, describe the visible subject: “Ivory document sculptures around a blue glass lens.” Do not describe it as verified evidence or a real map.

A subtle reveal or user-triggered transform can work around the image. Keep the hero still while people read it. Respect reduced motion and provide a static alternative to any future shader. The preview's hover transform is only a demonstration; these raster files contain no animation.

Do not auto-crop the portrait into a wide hero: choose the landscape file. Use `object-fit: contain` for the cutout and reserve its intrinsic dimensions to avoid layout shifts.

## Delivery example

After copying selected exports into the frontend's approved public asset directory, adapt the URL prefix to that location:

```html
<picture>
  <source srcset="/assets/datanyx/civic-atlas-hero.avif" type="image/avif">
  <source
    srcset="/assets/datanyx/civic-atlas-hero-960.webp 960w,
            /assets/datanyx/civic-atlas-hero.webp 1536w"
    sizes="(max-width: 960px) 100vw, 1200px"
    type="image/webp">
  <img src="/assets/datanyx/civic-atlas-hero.png"
       width="1536" height="1024" alt="">
</picture>
```

This is an integration example; those public URLs have not been created in the application. In JSX, use `srcSet`, `className` and other React attribute forms where applicable.

## Reproducibility and verification

- [prompts.json](prompts.json) contains the prompts for the landscape, transparent cutout and portrait artwork.
- [evidence-panel-prompt.txt](evidence-panel-prompt.txt) contains the opaque variant prompt.
- [build_exports.py](build_exports.py) performs format encoding and proportional resizing with Pillow, preserving original PNGs.
- [manifest.json](manifest.json) records file formats, dimensions, byte sizes, SHA-256 checksums and alpha ranges. Re-run the export script from any working directory to rebuild derivatives.
- The vector is separately authored SVG source. The original raster artwork is not taken from a third-party design catalog.

Review the [catalog research and integration plan](../../../docs/motion-catalogs-and-asset-plan.md) before selecting a reference or library.
