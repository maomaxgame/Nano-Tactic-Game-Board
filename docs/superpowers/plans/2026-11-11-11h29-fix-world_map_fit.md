# Fit the Complete World Map Without Panning

**Branch:** `maxime_a/2026_11_11/11h29_fix_world_map_fit`

**Base commit:** `4cfb495d5d1bb113a057718251dfeb9bd13663c0`

**Request:** Reduce the world map's vertical footprint, trim surplus water above and below, and show every geographic edge without moving the map. This supersedes the previous request for panning.

**Approach:** Keep the generated 1280 × 800 image unchanged. Crop only its displayed empty-water margins (48 source pixels above, 56 below), then proportionally contain the 1280 × 696 visible frame inside the available viewport. Image and capitals remain on the same original coordinate layer. Pixel inspection found land bounds x35–1254 / y60–724, so the crop preserves all land and islands. No generation, raster changes, distortion, dependency or new asset is needed.

## Scope and steps

1. Establish `pnpm test`, `pnpm lint`, `pnpm build` baseline.
2. Replace the superseded panning fixture with `tests/world-map-viewport.html`, preserving screen bounds, capital/interaction/keyboard and stable-offer checks. Add assertions for all coastline bounds, shared image/marker coordinates, proportional fit, no internal scroll range and no drag behavior. Observe the existing viewport fail before implementation.
3. In `src/world-map-screen.ts`, remove panning import, state, listeners, capture and instructions. Add a cropped display frame, leaving capital data and mission/card behavior unchanged.
4. In `src/world-map.css`, use the available container dimensions to contain and center the cropped frame. Remove minimum map width and grabbing cursors. Keep header, instructions, legend and mission cards readable on desktop, portrait and landscape layouts.
5. Update `tests/browser-checks.html`, artwork display documentation and focused validation notes. No changes to game logic, tactical views, manual Test or background bytes.
6. Run `pnpm test`, `pnpm lint`, `pnpm build`, `git diff --check`; verify `/tests/browser-checks.html?world` in Google Chrome and visually inspect full-map rendering and mission cards.
7. Commit on the plan branch, integrate latest local `main`, squash locally per `readme_flow_implement.md`, retain branch and verify final `main`.

## Acceptance

- Full useful geography, including outer islands, remains visible at 1280 × 720, 1024 × 600, 640 × 360 and 320 × 480.
- No page or map scrolling, dragging, hidden geographic edges or stretched continents.
- Six capital points stay aligned with the image and visible; exactly three random offers remain stable during consultation and resizing.
- Hover, click/touch, keyboard, Escape, team and mission launch behavior remain available and their existing assertions stay intact.
- Background remains 32,836 bytes; only presentation crops empty water.

## Added user request: HQ mission transmissions

User also requests more elegant mission cards styled as headquarters information transmissions, a distinctive element per objective, and green/orange/red difficulty borders. Continue on this related presentation branch and preserve the complete-map requirement.

- Reuse existing difficulty colors from `src/style.css`: easy `#83cf91`, medium `#eeae51`, hard `#eb7e75`.
- Give the card a compact “QG / TRANSMISSION” header, region identification, a small native SVG emblem for the objective family, its mode, clearly grouped primary/secondary orders and the existing launch action. Timed/unlimited variants remain distinguished by the displayed mode.
- Keep difficulty level and label explicit, so the border color is supplementary. Preserve hover, click/touch, keyboard, Escape and exact mission parameters.
- No image assets, animation loops or dependencies. All presentation remains flat and lightweight.
- Add `tests/world-map-card-fixture.html` and `tests/world-map-cards.html`: exercise seven objective variants × three difficulty levels at desktop and 320 × 480, including the longest secondary label, visible controls, three computed border colors and distinct emblem/mode combinations. Confirm a failing card test before styling, then verify all 42 cases and the existing browser suite.
