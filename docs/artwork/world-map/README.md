# Élyra world map

Static screen-space menu illustration, generated once with built-in ImageGen on 2026-11-11. This is cartography for mission selection, not a tactical map object: the isometric sprite/animation stages of the tactical artwork workflow do not apply. Existing tactical maps remain isometric.

Reference: workspace `documents/my_request/Capture d’écran 2026-11-11 à 09.41.03.png`, inspected before generation. Original geography; six separate regions, restrained land colors, dark teal ocean, no baked-in labels or capital dots. The generated source was visually inspected; all six normalized capital positions in `src/world-map.ts` are inside land.

- Retained generation source: `source.png` (not shipped by Vite).
- Runtime asset: `src/assets/world-map.webp`, 1280 × 800, **32,836 bytes**.
- Encoding: `cwebp -quiet -q 85 -m 6 -resize 1280 800 docs/artwork/world-map/source.png -o src/assets/world-map.webp`.
- No CLI/API image-generation fallback, no runtime generation and no image variants. Markers, labels and glow are native DOM/CSS.
- The world screen and its image are imported only after activating “test map-monde”. Its image element is retained across visits.

## Complete-map display

The runtime bitmap stays unchanged. Presentation crops 48 source pixels of empty ocean above and 56 below, showing source rows 48–744 in a 1280 × 696 frame. Decoded-pixel inspection found land bounds x35–1254 and y60–724; the crop preserves all continents and outer islands. The original image and capital coordinates remain together on their 1280 × 800 layer, preserving alignment and proportions.

The cropped frame scales proportionally to fit both available width and height. No map scrolling, dragging, new raster version or runtime generation is required.

## Generation prompt

Create ONE original production-ready 2D world-map BACKGROUND image for a browser tactical game. Landscape aspect ratio 8:5. This is a flat geographic overview for a mission-selection MENU, NOT a tactical battlefield, not isometric, not 3D. Style: beautiful ultra-clean minimalist modern pixel art with a very subtle futuristic cartographic feel, crisp stepped pixel coastlines, flat restrained colors, no painterly noise. Inspired by simple classic strategy-game world maps: large colored land silhouettes on a uniform dark blue-teal ocean, plenty of empty water and clear readable geography. Match a muted military teal/moss/ochre game palette, use darker ocean #16353e with six land territories in desaturated sage, warm sand, muted clay, moss, slate blue and soft olive. ORIGINAL geography. Compose SIX distinct large land regions spread across the picture, with empty interior space to overlay interactive capital dots and small labels later: northwest land center approximately x22% y32%; southwest land x28% y64%; small northern-central island x51% y23%; central-southern continent x56% y62%; northeast continent x78% y31%; southeast island x81% y71%. Each indicated center MUST be solid interior land well away from the shore, with generous spacing for UI markers. Some original island groups and simple bays around these main regions are welcome, but keep six broad main land shapes clearly identifiable. Clean thin coast edging and very minimal interior region linework, large flat fills, no detailed terrain, no mountains or illustrated buildings, no noise, no gradients, no shadow or 3D relief, no blur, no glow. Pixel shapes visibly deliberate. NO text, NO names, NO letters, NO numbers, NO logo, NO watermark, NO border, NO mission dots, NO markers, NO UI cards or icons; these are separate interactive HTML overlays. This must remain legible when reduced to 768x480 and compress extremely well below 1 megabyte. Fully opaque image.
