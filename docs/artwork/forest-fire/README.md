# Forest-fire source artwork

Original, code-native SVG artwork drawn on 2026-11-07. No image-generation service, raster conversion, dependency, or external artwork was used to produce the runtime strip. Quick Look raster thumbnails were used only for source inspection.

## Production chain

1. [01-fire-artwork.svg](01-fire-artwork.svg): original 2D concept, inspected before deriving the model. A single stepped copper/amber tongue establishes the shape and palette.
2. [02-fire-reference-model.svg](02-fire-reference-model.svg): neutral 64×64 model derived from the concept, inspected before projection. Three smaller tongues keep the contour vocabulary and palette; the bases share a neutral horizontal line.
3. [03-fire-isometric-base.svg](03-fire-isometric-base.svg): same three tongues placed along the front edge of the actual board projection. Inspected at 4× with the projected footprint before animation.
4. [04-fire-animation-source.svg](04-fire-animation-source.svg): four drawn frames derived from that base. Frame A is the base; B/C/D redraw contour steps and inner heat shapes. Three clusters change phase independently while their ground positions stay fixed. This is an ambient animation, with no invented attack/damage poses.
5. [Runtime fire-frames.svg](../../../src/assets/fire-frames.svg): an exact copy of the animation source. [contact-sheet.svg](contact-sheet.svg) adds separate preview-only diamond grounds. All four poses were inspected together through a Quick Look thumbnail.
6. [preview.html](preview.html): normal-scale animated composition with current soldier, kneeling soldier, house, and a smaller attached burn at 48/64/88 px. Open with the project browser server in Google Chrome. The integration task owns game verification; this artwork task did not control Chrome.

## Design references and instructions

The existing `src/assets/pieces-atlas.png` and `docs/artwork/isometric/unit-isometric-base.png` were visually inspected for color restraint, dark pixel contours, upright human silhouettes and relative scale. The reference screenshot `../../../../documents/my_request/graphical_reference/isometric_board/Capture d’écran 2026-11-07 à 13.45.22.png` was visually inspected for uncluttered projected footprints and foreground ordering. References inform rendering; no mech identity was copied. The current `src/style.css` map matrix `.5,.375,-.5,.375` determines the 4:3 diamond aspect.

Exact drawing brief:

> Draw an original compact pixel-style forest-fire effect in warm copper and amber. Begin with a single stepped 2D flame concept, derive a neutral three-tongue reference model, then place the same tongues along the foreground V of the existing 2D isometric cell. Keep the central unit/body area clear, retain transparent padding and a stable ground pivot, and avoid smoke, blur, glow, full-tile wash, or decorative particles. Derive exactly four coherent drawn animation frames by changing tongue contours and inner heat shapes rather than moving or scaling the whole effect. Keep the maximum flame height at 13 source pixels. Reuse the same frames at a smaller size for a subtle attached unit burn. Preserve all sources and document the dimensions, pivot, background positions and reduced-motion static frame.

Palette: copper outline `#71432b`, amber body `#d57b3e`, warm inner flame `#efb75c`, pale small core `#ffe0a0`. Original concept uses the same palette with slightly more contour resolution; reference/base/animation use identical production cluster geometry.

## Runtime geometry and CSS contract

- Transparent horizontal SVG strip: **256×64**, four **64×64** square cells; no baked background, shadow, grid, label, or CSS/SVG animation.
- Local frame center / ground pivot: **(32,32)**. Logical projected tile corners: **(0,32), (32,8), (64,32), (32,56)**. This matches the current screen-space `.tile-content` coordinate system; do not apply another map-plane skew to the artwork.
- Stable flame anchors: **(14,43), (32,54), (50,43)**. Each tongue is no more than 13 px tall. Lower front anchor is (32,54); lowest nontransparent source y is 55. The central rectangle x20–44, y0–40 stays completely transparent in every pose.
- Use a square element in upright `.tile-content`, covering that cell's square box. `background-size: 400% 100%`, no repeat. Frame x positions are **0%, 33.333333%, 66.666667%, 100%**, y 0. Hold each position with `step-end`; a restrained 920 ms loop is suggested. Do not interpolate between atlas columns.
- Suggested cell opacity .85. Foreground ordering belongs above the terrain/unit art but below health information. SVG has no opaque plane and does not receive pointer events on its own; set the effect element's `pointer-events: none`.
- A subtle unit burn can use the same square strip at **.42** scale, opacity .75. In the current 64 px unit wrapper, align source lower anchor (32,54) with the existing foot baseline (about 32,42); the isolated preview uses `transform: translateY(-19.5%) scale(.42); transform-origin: 50% 84.375%`. Derive the final offset from the runtime unit anchor when needed. This effect belongs inside the existing moving unit group.
- Reduced motion: stop the CSS loop and show frame A at x0%. Runtime status and HP-tick feedback remain controlled by game state and existing playback; this asset has no timing or damage logic.

## Checks and limits

[geometry-audit.json](geometry-audit.json) records a fresh XML/path-coordinate audit: exact atlas geometry, four frames, source/runtime equality, no frame boundary crossing, a stable anchor triplet, distinct drawn frame content, and the central clear rectangle. Transparent backgrounds follow from the SVG containing only flame paths/use nodes and metadata.

The concept, reference, base with footprint and four-pose contact sheet were visually inspected using Quick Look. Quick Look fills transparent image backgrounds with white in its thumbnail; that white is not in any source SVG. Actual browser animation, unit/building overlap, health/selection ordering, game zoom, narrow layouts, moving attachments and reduced motion need integrated Google Chrome verification.
