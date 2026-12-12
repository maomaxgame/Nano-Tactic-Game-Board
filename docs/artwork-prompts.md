# Original map artwork

## Élyra world map (2026-11-11)

Original static menu cartography, generated once with built-in ImageGen. Exact prompt, retained source, inspected capital positions and encoding command: [world-map artwork](artwork/world-map/README.md). Runtime `src/assets/world-map.webp`: 1280 × 800, 32,836 bytes. No new tactical sprites or animations; capital points, rings and cards use DOM/CSS.

The atlases in `src/assets/` were generated with the built-in image generation tool. The second image uses the first as a style reference.

## Mission objective characters (2026-11-09)

New civilian/escort and three human mini-boss identities follow the complete artwork → reference model → isometric base → animation chain. Sources, exact prompts, contact sheets, animated preview and geometry measurements are retained in [objective artwork documentation](artwork/objectives/README.md) and [generation prompts](artwork/objectives/generation-prompts.json). Runtime sheets are `civil-animations.webp`, `mini-boss-cutter-animations.webp`, `mini-boss-riffle-animations.webp` and `mini-boss-grenade-animations.webp`, each two columns × three rows, two drawn poses per state. Chrome artwork checks passed for all 24 poses. Gameplay and calibrated rendering are integrated on the mission-objectives branch; Chrome objective checks validate their mission context.

## `pieces-atlas.png`

> Create one original production-ready 2D pixel-art sprite atlas for a tactical board game inspired by the readable miniature battlefield look of Into the Breach, but with entirely original art and human soldiers, not mechs or its characters. The image is a perfectly regular 4 column by 4 row atlas: exactly 16 equally sized square slots in a square image, no gaps, no grid lines, no text, no labels, no decorative frame. Use the same slightly elevated top-down viewpoint, crisp pixel edges, muted blue-green military colors and consistent scale throughout. The slots must align exactly to the four equal columns and rows, with every object centered wholly within its own slot. Row 1: four complete square ground tiles filling their slots, in order: land with grass and subtle dirt, dark blue water, a dense green forest on land, a grey rocky mountain on land. Row 2: three isolated transparent-background building sprites, centered with generous padding, in order: a small tactical settlement house, a sturdy stone fortress, a short bridge suitable for overlaying water; leave the fourth slot transparent. Row 3: three distinct full-body allied soldier sprites, centered individually on transparent background, in order: close-combat soldier with blade, medium-range soldier with rifle, long-range soldier with long rifle; all have clear teal-blue uniforms and matching viewpoint; fourth slot transparent. Row 4: the same three distinct classes for the opposing team, in muted coral-red uniforms; fourth slot transparent. Buildings and soldiers are transparent around their silhouettes, with absolutely no embedded tile or other background. Avoid text, numbers, logos, UI, characters crossing slot boundaries, photographic textures, perspective mismatch and visual effects.

## `terrain-atlas.png`

> Using the attached image only as a style and palette reference, create a NEW single square 2D pixel-art terrain texture atlas for the same tactical board game. Exactly a 2 by 2 grid of four equally sized perfectly square textures, flush to the edges with no margins, no gaps, no separating lines, and no labels. TOP LEFT: grassy land with subtle dirt. TOP RIGHT: deep blue water with subtle waves. BOTTOM LEFT: dense green treetops / forest seen from directly above. BOTTOM RIGHT: grey rocky mountain texture seen from directly above. Each quadrant must fill every pixel of its square all the way to its straight boundaries, designed to tile when repeated. Strictly straight-down map texture, NOT isometric, NO diamonds, no floating platforms, no perspective sides and no three-dimensional tile thickness. Keep the restrained military palette, crisp pixels and level of detail of the reference. No buildings, no soldiers, no text, no logos, no interface.

## `pusher-sprites.png`

Generated with the built-in image generation tool, using `src/assets/pieces-atlas.png` as a style reference. The original atlas remains intact. The result has two equal square frames: blue Pusher on the left, red Pusher on the right, with transparent alpha. CSS aligns their baseline with the existing soldiers.

Exact generation prompt:

> Use case: stylized-concept. Asset type: production pixel-art soldier sprite sheet for the existing Nano Tactic browser game. The attached atlas is a STYLE REFERENCE ONLY: match its original human soldiers' elevated three-quarter viewpoint, dark thin outlines, chunky crisp pixel clusters, restrained military palette, lighting, proportions, and full-body scale. Create a NEW transparent sprite sheet containing exactly TWO sprites in a perfectly regular horizontal 2-column by 1-row layout, ideally 1536 by 768 pixels, with equal square frames, no margins between frames. LEFT FRAME: allied teal-blue Pusher soldier. RIGHT FRAME: the exact same soldier design and pose in muted coral-red enemy uniform. Each sprite must be centered wholly within its half, full body including feet, roughly 70% of frame width and 76% of frame height, equal baseline, even transparent padding. Design: sturdy human soldier, helmet, compact heavy shoulder armor, braced forward pushing stance, carrying a broad integrated plain steel riot shield in both hands / forearm, no blade, no rifle. Shield is physical equipment held by the soldier, perspective matches body, its shape creates a distinctive bulky silhouette readable when scaled to 32–64 pixels. The shield must look like elegant military equipment, not a flat UI icon, and must leave the helmet and legs visible. Soldier faces diagonally right as in the reference. Distinguish class by actual silhouette and equipment; preserve blue versus red solely as team identity. Transparent alpha background with no ground tile, no cast floor shadow, no tile pedestal, no frame or border around sprite. No arrows, symbols, text, badges, logos, labels, UI panels, glowing magic, sci-fi effects, or other sprites. Keep the two figures visually consistent and aligned so CSS can display either half as one game unit.

## `pusher-shield-sprites.png`

The existing `pusher-sprites.png` is the approved artwork and isometric base for this existing unit, and `docs/artwork/isometric/unit-reference-model.png` is the retained soldier reference model. The action uses the same class and equipment rather than introducing a new unit. Built-in image generation derived the planting and planted poses from the existing Pusher image, with both teams paired in each source. The raw pose sources, a 64-pixel-per-frame contact sheet enlarged with nearest-neighbor pixels, and a looping scale preview are retained under `docs/artwork/pusher-shield/`.

Planted pose prompt (image 1: existing Pusher sheet):

> Use case: precise-object-edit. Asset type: transparent game sprite sheet. Image 1 is the actual production asset and is the edit target. Produce exactly two full-body soldiers in exactly the same 2-column arrangement as image 1: blue left, red right. Preserve the characters, clothes, equipment, proportions, three-quarter angle, pixel art style and static ground pivot. Change their pose to crouch and drive the same steel riot shield firmly down into the ground in front of their feet, the shield visibly lower than in the input; its bottom edge is grounded at the exact same baseline as their boots. Give the shield a little sturdy dark angled metal ground spur at its foot. No extra people, frames, labels, letters, special effects, terrain, or shadows. Completely transparent background. Match input crop and positioning closely.

Intermediate pose prompt (image 1: original sheet; image 2: planted pose):

> Use case: precise-object-edit. Asset type: transparent game animation frame. Image 1 is the initial production Pusher stance; Image 2 is the final planted-shield pose. Create precisely one intermediate pose halfway from image 1 to image 2, using the same two-column blue-left and red-right arrangement. Keep the two boots anchored at their positions and baseline from image 1 and 2. Soldiers bend down and start pressing their shields downward: helmet and torso partway between reference poses, hand shifts toward the top of the same steel shield, shield tip still slightly above ground. Keep each soldier's exact color, scale, face, pixel outlines, equipment, isometric camera, lighting and crop; no text, terrain, motion graphics or extra characters. Transparent background. Match reference frame dimensions.

The source atlas has three 887×887 frames across and two rows, allied blue above enemy red. Column 0 is the original base, column 1 presses down, and column 2 is the planted pose held throughout protection. The shared foot baseline is about y=758–768 of 887. The runtime atlas uses 443×443 frames sampled with nearest-neighbor scaling for crisp pixels and a smaller download. Play shield contact on entry to column 2 at 240 ms, then hold the pose until protection expires. Reduced-motion playback shows the planted pose and contact immediately.


## Isometric unit animation atlas (2026-11-06)

The eight existing human unit/team variants now have two drawn frames for each idle, attack and hurt state. The runtime atlas is `src/assets/unit-animations.webp` (1086×1448 RGBA; six columns × eight rows; 181×181 cells). Actual artwork → reference model → isometric base → animation sources, full prompts, grid mapping and alpha-bound geometry audit are retained in [docs/artwork/isometric/prompts.md](artwork/isometric/prompts.md). Generated with the built-in image generation tool; no CLI/API fallback.

## Forest fire and unit burn (2026-11-07)

Original code-native SVG, drawn directly rather than generated as a raster image. The artwork follows `../readme_flow_artwork.md` in sequence: original 2D concept → derived neutral 2D reference model → isometric base → four coherent drawn poses. Existing human identities and terrain are retained.

Exact drawing instructions, visually inspected references, palette, source inspection results, runtime geometry and CSS integration notes are recorded in [docs/artwork/forest-fire/README.md](artwork/forest-fire/README.md).

Exact drawing brief:

> Draw an original compact pixel-style forest-fire effect in warm copper and amber. Begin with a single stepped 2D flame concept, derive a neutral three-tongue reference model, then place the same tongues along the foreground V of the existing 2D isometric cell. Keep the central unit/body area clear, retain transparent padding and a stable ground pivot, and avoid smoke, blur, glow, full-tile wash, or decorative particles. Derive exactly four coherent drawn animation frames by changing tongue contours and inner heat shapes rather than moving or scaling the whole effect. Keep the maximum flame height at 13 source pixels. Reuse the same frames at a smaller size for a subtle attached unit burn. Preserve all sources and document the dimensions, pivot, background positions and reduced-motion static frame.

Actual visual sources inspected: `src/assets/pieces-atlas.png`, `docs/artwork/isometric/unit-isometric-base.png`, and `../documents/my_request/graphical_reference/isometric_board/Capture d’écran 2026-11-07 à 13.45.22.png`. The existing map projection matrix determines the tile footprint.

Retained results in `docs/artwork/forest-fire/`: `01-fire-artwork.svg`, `02-fire-reference-model.svg`, `03-fire-isometric-base.svg`, `04-fire-animation-source.svg`, `contact-sheet.svg`, `preview.html`, `geometry-audit.json`, and `README.md`. Runtime: `src/assets/fire-frames.svg`, 256×64 transparent strip, four 64×64 square frames, local ground pivot (32,32); source and runtime are identical. No more than four frames are used for terrain or unit burn.

## Medic (2026-11-09)

Built-in image generation, no CLI/API fallback. Four successive derived stages, the runtime atlas, contact sheet, playback preview and alpha audit are retained in [docs/artwork/medic](artwork/medic/README.md). All paths below are relative to `docs/artwork/medic/`. Prompts are reproduced verbatim.

### 1. Artwork

Reference: `../isometric/unit-isometric-base.png`. Output: `01-artwork.png`.

> Use case: stylized-concept. Asset type: original 2D concept artwork for a tactical isometric game's human Medic. Input image is the existing human soldier style and scale reference. Design ONE human battlefield Medic with a clearly visible bold RED CROSS on a pale white patch on the helmet, teal blue uniform, dark grey armor, boots and backpack, and a compact dart launcher and medical satchel. Match the reference's compact soldier proportions, hard outlines, restrained muted military palette, pixel-cluster shading and elevated three-quarter view. Full body, neutral ready stance, facing diagonally screen right; isolated on transparent background. No text, no scenery, no floor, no effects, no extra characters.

### 2. Reference model

References: `01-artwork.png`, `../isometric/unit-isometric-base.png`. Output: `02-reference-model.png`.

> Use case: identity-preserve. Asset type: neutral 2D reference model for a tactical game's Medic. Input image 1 is the actual concept and defines the exact human soldier, helmet red cross on white patch, compact dart launcher, medical satchel, dark armor and blue uniform; input image 2 defines the neighboring soldier scale and palette. Derive a clean neutral ready pose reference sheet of EXACTLY TWO equal square cells side by side, one whole Medic per cell, blue left and the same design in muted coral uniform right. Same equipment, proportions, red cross on white helmet patch, apparent size, crisp dark outlines and lighting. Both stand upright facing diagonally screen right, 35-degree elevated three-quarter view. Generous transparent padding and identical foot baseline. Transparent RGBA, no background, ground, shadow, border, grid or text.

### 3. Isometric base

References: `02-reference-model.png`, `../isometric/unit-isometric-base.png`. Output: `03-isometric-base.png`.

> Use case: identity-preserve. Asset type: production isometric 2D base sprite reference for an existing tactical board game. Image 1 is the actual Medic reference model: preserve its exact human identity, launcher, satchel, red cross on white helmet patch, dark armor and blue/coral team colors. Image 2 shows the target existing soldiers' 35-degree elevated three-quarter perspective, crisp pixel-cluster treatment, scale and lighting. Create exactly two complete matching Medic sprites side by side, blue left coral right, in identical neutral ready stance facing diagonally right. Square equal cells, transparent padding, stable matching feet baseline. Match the neighboring soldiers' compact crouched ready stance and silhouette without changing Medic identity. Keep helmet cross large and legible at 40px displayed cell size. Transparent RGBA background; no tile, floor, shadow, text, border, grid, effects or additional figures.

### 4. Animation

References: `03-isometric-base.png`, `02-reference-model.png`. Output: `04-animation-source.png`.

> Use case: identity-preserve. Asset type: production transparent animation atlas for a tactical isometric game. Image 1 is the exact approved Medic isometric base, image 2 is the actual Medic model: derive every pose from these same human soldiers, preserve the red cross on the white helmet patch, blue/coral uniform, compact dart launcher, satchel, armor, helmet, scale, 35 degree perspective, dark outlines and pixel-cluster rendering. OUTPUT ONE REGULAR ATLAS exactly SIX columns by TWO rows of equal SQUARE cells, aspect ratio 3:1. Top row blue Medic, bottom row same Medic in coral. Exactly one complete sprite per cell. The six columns left-to-right are: idle A ready, idle B subtle shoulder and forearm breathing; attack A arm draws launcher back; attack B arm and launcher extend forward in a clear action; hurt A head and shoulders recoil; hurt B partially recover. Each pose is separately drawn articulated anatomy, never just translation or color change. Both feet remain in the same planted positions in all six poses, stable local baseline 87% and body centered x50%. Full figure including launcher fits inside its own square cell with generous transparent padding and no clipping. The arm action should read for a dart shot or close touch. No visual projectile, no ground, pedestal, floor shadow, scenery, text, border, lines, checkerboard or UI. True transparent RGBA.

### 5. Self-heal animation

References: `03-isometric-base.png`, `02-reference-model.png`, `04-animation-source.png`. Output: `06-self-heal-source.png`.

> Use case: identity-preserve. Asset type: production transparent self-heal animation sheet for an existing isometric tactical game. Image 1 is the exact approved Medic isometric base, image 2 the Medic reference model, image 3 is the existing six-pose animation sheet. Preserve the exact HUMAN Medic identity, blue/coral uniforms, white helmet patch with bold red cross, medical satchel, dark armor, backpack, body proportions, 35-degree elevated three-quarter view, dark outlines, crisp pixel clusters and lighting. Create exactly FOUR distinctly drawn full-body sprites in a perfectly regular TWO columns by TWO rows grid of equal SQUARE cells. Top row blue Medic; bottom row same Medic in coral. LEFT column self-heal A: one hand brings a small syringe toward the Medic's OWN upper arm or chest, the dart launcher is lowered or held against the body. RIGHT column self-heal B: the hand applies the syringe or first aid to the Medic's OWN upper arm or chest, with visibly articulated elbow and hand; launcher remains lowered or held against the body. Both frames must unmistakably show treatment directed inward at self, not aiming or reaching outward. Feet stay planted in same positions and local baseline 87%; same body size and camera, clear helmet cross, generous padding. Each complete figure and equipment fits wholly within its own cell. Transparent RGBA background: no floor, shadows, pedestal, text, border, grid, extra objects, floating effects or other characters.

## Runtime compression — 2026-11-09

Seven runtime PNGs above 1,000,000 bytes were converted to WebP using `cwebp -q 92 -alpha_q 100 -m 6 -sharp_yuv -exact`. Filenames retain their basenames with a `.webp` extension. Dimensions, frame layout and all alpha values are unchanged; RGB compression is lossy. Historical PNG references above describe generation inputs. Original artwork sources remain in this documentation and Git history. No new artwork or animation frames were generated.

## Barracks world-map marker — 2026-11-11

The user approved the world-map composition showing two black military tents to the right of Hélion. Built-in image generation produced the concept from `../documents/my_request/previews/world-map-clinic-preview-v2.png`; no CLI/API fallback was used. The approved result is retained as `docs/artwork/barracks/01-approved-world-map.png` (original workspace preview: `../documents/my_request/previews/world-map-caserne-preview-v2.png`).

Final concept prompt:

> Use case: compositing. EDIT TARGET: the supplied screenshot of the game's existing Élyra world-map screen. This is a design preview, not a redesign. Preserve the complete screenshot's layout, map coastline shapes, island colors, ocean, header, wallet, instructions, all existing city markers and labels, clinic marker and legend. Add ONLY one new small black barracks pictogram and its label, on the gold Hélion landmass to the RIGHT of the existing Hélion marker, at approximately x=1295,y=386 in this 1608x978 screenshot, separated enough to avoid its dot or label. The new pictogram must clearly depict TWO MILITARY CANVAS TENTS, NOT two plain filled triangles: two compact triangular A-frame tent silhouettes, slightly staggered, with visible negative-space triangular entrances and short ridge/side geometry suggesting pitched tents. One front-left tent and one slightly smaller behind-right tent. Both black, flat minimalist 2D cartographic icon. Overall group about 38–42 pixels wide and 26–30 pixels tall at screenshot scale, comparable to the existing clinic marker, never a large illustration. Entrances show the gold map color through them. Keep these two triangle-based tents legible and recognizable as a small military camp/barracks. No weapons, no extra buildings, no emoji, no giant badge, no decorative circle, no white tile behind the pictogram, no 3D rendering. Directly below this pictogram add the exact label 'Caserne' in the same white text and small dark rectangular label style as the existing 'Hélion' label, with its baseline matching nearby place labels. Keep the existing Hélion label and marker intact. Do not add an inset, arrows, callouts or presentation titles. Final output must show the complete world map screen with this unobtrusive barracks marker on it.

The 2D reference model was traced as `docs/artwork/barracks/02-reference-model.svg`. Its runtime base, `src/assets/barracks-marker.svg`, uses the same geometry. This screen-space cartographic marker remains flat; it adds no tactical building or unit. The reveal uses native opacity/scale animation and zero additional drawn frames. Browser verification: `tests/services.html`; final captures and acceptance evidence: `docs/validation/2026-11-11-barracks-campaign.md`.


## Final BOSS human commander (2026-11-13)

Built-in ImageGen, four successive retained stages: original 2D artwork → actual derived neutral 2D reference model → isometric pixel-art base → coherent six-pose animation atlas. The ivory/crimson heavy human commander is distinct from all three coral/silver mini-bosses; his rifle, underbarrel grenade drum and cleaver bayonet represent only their existing attacks. Runtime: `src/assets/final-boss-animations.webp`, 1024 × 1536 RGBA, 2 × 3 square 512 px cells, two drawn frames each for idle, attack and hurt. Sources, exact prompts, references, alpha geometry, contact sheet and actual-scale playback: [final BOSS artwork](artwork/final-boss/README.md), [verbatim generation prompts](artwork/final-boss/generation-prompts.json). No CLI/API fallback. Runtime alpha is unchanged by WebP encoding; the six foot baselines are identical.

## Shop world-map marker — 2026-11-13

Original vector artwork, matching the established cartographic service icons. Brief: a small black storefront silhouette with a striped awning, open facade and clear doorway; restrained detail, transparent cutouts showing the map, no weapons, text or badge inside the runtime icon. No new tactical building or unit.

Production order: `docs/artwork/shop/01-artwork.svg` establishes the silhouette and palette on a map-colored swatch; `docs/artwork/shop/02-reference-model.svg` derives the neutral 40 × 36 design from that artwork; `src/assets/shop-marker.svg` retains exactly the same geometry as the runtime base. These sources were constructed locally as SVG, following the existing vector marker system.

As with the barracks marker, this cartographic interface marker remains flat and screen-aligned. It does not change the isometric tactical board. The native service-reveal animation reuses the runtime base, with zero additional drawn frames and reduced-motion support. Browser verification: `tests/services.html`, `tests/upgrades.html`; captures and acceptance evidence under `../documents/verification/2026-11-13-22h54-shop_upgrades/`.
