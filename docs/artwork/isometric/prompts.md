# Isometric unit artwork and animation sources

Generated with the built-in image generation tool on 2026-11-06. No CLI or API fallback was used.

## Production chain

1. Existing artwork identity: `../../../src/assets/pieces-atlas.png` (six soldiers) and `../../../src/assets/pusher-sprites.png` (two shield soldiers). These actual images were inspected and supplied as references.
2. Clean 2D reference model: [unit-reference-model.png](unit-reference-model.png), 1774×887 RGBA, four columns and two rows.
3. Isometric base: [unit-isometric-base.png](unit-isometric-base.png), derived using the actual reference model, 1774×887 RGBA.
4. Animation source: [unit-animation-source-v1.png](unit-animation-source-v1.png), derived using both actual model and base. All 48 poses were present, but its rectangular cells required layout repair.
5. Layout repair: [unit-animation-source-v2.png](unit-animation-source-v2.png), 1086×1448 RGBA, exact 181×181 cells. Rejected for Cutter thrust sword bleeding into the following cell.
6. Accepted padding repair: [unit-animation-source-v3.png](unit-animation-source-v3.png), 1086×1448 RGBA. Originally copied to the runtime atlas; its optimized runtime version is now [unit-animations.webp](../../../src/assets/unit-animations.webp). The original PNG source remains here.
7. In-game playback, damage triggers and reduced motion are verified by the renderer integration task.

The six isometric screenshots in `../../../../documents/my_request/graphical_reference/isometric_board/` were inspected for upright silhouettes, elevated perspective, restrained detail and outlines. Existing human characters remain the identity reference; reference-game mechs were not substituted.

## Runtime atlas contract

- Image: `src/assets/unit-animations.webp`, 1086×1448 pixels, transparent RGBA.
- Six columns × eight rows. Every cell is exactly 181×181 pixels.
- Row index: `teamID * 4 + unitID`.
- Rows: blue Cutter, blue Rifle, blue kneeling Grenade, blue shield Pusher, red Cutter, red Rifle, red kneeling Grenade, red shield Pusher.
- Columns: idle A, idle B, attack A, attack B, hurt A, hurt B.
- Two drawn frames per state; repeating a frame adds no artwork.
- Units face diagonally screen right. Preserve aspect ratio when using the atlas.
- The sword, rifle, kneeling long rifle and shield designs are retained. The Grenade gameplay class intentionally retains its existing long-rifle artwork identity.
- Idle articulates hands, arms and equipment subtly; attack articulates sword thrust, rifle recoil, kneeling long-rifle recoil and shield bash; hurt is a braced head/torso flinch and recovery.
- Attack and hurt poses/timing are implementation choices. The supplied animation reference does not demonstrate complete attack or hurt cycles.

## Geometry audit

[unit-animation-alpha-audit.json](unit-animation-alpha-audit.json) records per-cell visible pixel bounds using alpha >128. All 48 cells contain artwork and none crosses a cell boundary. No generated image was modified after generation except copying it to its project destination.

An additional all-alpha boundary check found only negligible generated fringe pixels, maximum alpha 4/255, on some cell boundaries. The visible silhouettes have transparent separation; the image retains the original generated alpha rather than applying destructive cleanup.

Foot baselines vary by row and by at most two source pixels within each animation sequence (less than one screen pixel at normal map scale). Align the row's idle ground anchor in the renderer when necessary:

| Row | Six per-frame lowest visible foot pixels |
| --- | --- |
| Blue Cutter | 169, 169, 169, 169, 170, 170 |
| Blue Rifle | 177, 177, 177, 177, 177, 177 |
| Blue Grenade | 169, 168, 168, 168, 169, 169 |
| Blue Pusher | 171, 172, 172, 173, 171, 173 |
| Red Cutter | 171, 171, 171, 171, 172, 172 |
| Red Rifle | 178, 178, 178, 178, 178, 178 |
| Red Grenade | 158, 158, 157, 157, 158, 158 |
| Red Pusher | 157, 157, 157, 156, 156, 157 |

Model/base sources preserve the production chain; v1/v2 are retained as rejected intermediate images, not runtime fallbacks.

## Prompt 1 — reference model

References: existing `pieces-atlas.png`, existing `pusher-sprites.png`.

Use case: identity-preserve. Asset type: clean 2D reference model sprite sheet for an existing tactical pixel-art game.
Input image 1 is the existing human soldier artwork identity and style reference. ONLY its six human soldiers in bottom two rows are relevant. Input image 2 is the existing shield Pusher artwork reference. Preserve these exact four unit identities, equipment, palette and proportions; do not make mechs or creatures.
Create a NEW clean reference-model sheet with exactly FOUR columns and TWO rows of equal square cells, ideally 1536x768, truly transparent RGBA background. No visible cell borders or text.
Top row left to right: teal-blue Cutter with steel sword; teal-blue standing Rifle soldier with compact black rifle; teal-blue kneeling Grenade class soldier with long rifle as in the source; teal-blue bulky Pusher with broad grey riot shield. Bottom row: the same four soldiers with muted coral-red helmet and uniform instead of blue.
All face diagonally to screen right in the same elevated three-quarter view as the source. Dark grey armor, boots, backpacks and weapons are identical between teams; only uniform colors change. Keep the distinctive kneeling pose and long rifle of class three, braced shield pose of class four, human faces partly hidden by helmets, and grounded heavy military stance. Clean neutral ready poses. Refine to compact crisp pixel clusters, dark thin outlines and restrained shading, no painterly blur.
Each entire figure must fit inside its cell with generous transparent padding. CONSISTENT FEET BASELINE: lowest foot at exactly 87.5% cell height, the same for every cell, all eight at the same apparent human scale (kneeling class naturally shorter). All figures centered over x=50% local cell center, weapon may extend right but fit within 90% cell width. No floor shadow or ground platforms. No scenery, swatches, labels, watermark, numbers, decorative elements or duplicate characters in a cell. This is a reference model, not an animation sheet. Exactly eight sprites, one per cell.

## Prompt 2 — isometric base

Reference: actual generated `unit-reference-model.png`.

Use case: identity-preserve. Asset type: isometric 2D base sprite sheet, derived from the attached clean unit reference model.
Input image 1 is the actual approved eight-unit reference model, not a loose inspiration. Make a production base sheet from this exact design with FOUR columns and TWO rows in the same ordering and equal square cells. Target 1536x768 pixels. Transparent RGBA background, no visible grid.
Preserve these eight exact human soldiers, no redesign: top row teal Cutter holding steel blade, teal standing Rifle holding compact black rifle, teal kneeling long-rifle Grenade, teal broad riot-shield Pusher; bottom row same equipment and poses in coral red. Keep their dark armor, backpacks, boots, helmet shapes, skin, weapon lengths and silhouettes. Same scale between teams and between classes, with naturally lower kneeling head.
Convert to compact crisp pixel-art base sprites suitable for a diamond-tile isometric tactical board at a fixed elevated three-quarter view, camera elevation about 35 degrees. Figures remain upright, all face diagonally screen right, restrained lighting from top left, dark thin outlines, hard pixel clusters without blurry illustration shading. No mech parts.
Stable ground pivot: local cell center at x50%, feet lowest pixels at local y87.5%, same row baseline for every sprite. Figures fit within x12%-90%, local y12%-87.5%; kneeling sprite should retain its shorter overall height. Exactly one complete figure inside each equal square cell. No shadows, ground tiles, platforms, numbers, text, labels, borders, stray particles or effects. This is one neutral ready pose per unit, not animation.

## Prompt 3 — animation source

References: actual generated `unit-isometric-base.png` and `unit-reference-model.png`.

Use case: identity-preserve. Asset type: production transparent animated human unit sprite atlas for a tactical isometric game.
Reference image 1 is the EXACT approved isometric base sprite sheet. Reference image 2 is its clean reference model. Derive every new pose from these exact human soldiers, same palette, equipment, apparent size, 35-degree elevated three-quarter camera, thin dark outline, crisp compact pixel clusters, light from upper left. No redesign.

OUTPUT MUST BE ONE perfectly regular atlas, exactly SIX columns and EIGHT rows, 48 equal square cells, target image 1536x2048 pixels, genuinely transparent RGBA. No gutters between cells, no outer border, no text, labels, grid lines, ground, shadows, platforms or UI.
ROW ORDER top to bottom:
1 blue Cutter, steel sword.
2 blue Rifle, standing compact rifle.
3 blue Grenade, KNEELING long-rifle soldier.
4 blue Pusher, broad steel riot shield.
5 red Cutter.
6 red Rifle.
7 red Grenade, kneeling long rifle.
8 red Pusher, broad steel riot shield.
The red variants have EXACT SAME equipment/poses as blue, change only teal uniform/helmet to muted coral. Keep armor charcoal/grey, blade/shield steel, backpacks dark.

SIX COLUMN POSES, same sequence for EVERY ROW:
Column 1 IDLE A: relaxed ready pose from base.
Column 2 IDLE B: same feet, subtle drawn forearm/shoulder/weapon adjustment, slight head/torso breathing, no steps or whole-body translation. Sword wrist slightly relaxes, rifle barrel shifts subtly, kneeling long rifle adjusts aim subtly, shield grip subtly tightens.
Column 3 ATTACK A: readable drawn anticipation, sword arm draws back while feet stay planted; rifle lifts firmly to aim; kneeling long rifle braces and angles barrel for firing; Pusher draws shield slightly toward chest to prepare a bash.
Column 4 ATTACK B: readable drawn action, sword arm thrusts blade toward screen right; Rifle recoil with bent elbows and shoulders; kneeling long rifle recoil with elbow and barrel articulation; Pusher pushes shield forward with extended forearms and leaning torso. Do not add external blast FX.
Column 5 HURT A: brief flinch, shoulders and head recoil slightly, elbows brace, weapons remain held; Pusher angles shield toward body; both feet keep the same ground contacts.
Column 6 HURT B: recovery from flinch, torso and arms recover partway toward ready position, same held equipment, same anchored feet. The hurt must be a newly drawn anatomy pose, NOT a color flash, death or whole sprite rotation.

FRAME GEOMETRY IS CRITICAL:
Each cell has the SAME local ground pivot x=50%, y=87.5%; lowest grounded foot pixels stay at y=87.5% in every pose. Uniform apparent scale within each row across all six frames; no magnification changes, no camera shifts, no foot or knee position changes. Standing soldiers occupy about 70% cell height and 70% cell width; naturally kneeling soldier shorter (about 57% cell height), long rifle fits horizontally. All equipment and pixels remain wholly within x=8%-94%, y=12%-88% of each local cell. Center bodies consistently, permit weapon articulation rightwards without clipping. All sprites face diagonally to screen right. Copy exact base silhouettes and details; only articulate the relevant anatomy or equipment. No missing sprites, extra sprites, duplicate rows, exchanged weapons, wandering anchors, checkerboard baked into pixels, painterly softness, text or watermark.

## Prompt 4 — square-cell layout repair

Reference: actual generated `unit-animation-source-v1.png`.

Use case: precise-object-edit. Asset type: regular transparent animation sprite atlas layout repair.
Input image is an existing complete 48-sprite animation atlas. It contains the CORRECT poses and row order. Preserve every one of the 48 exact characters and poses, their silhouettes, design, equipment, colors, size and shape. Change ONLY layout, empty transparent padding and pixel cleanup.
The current canvas is too narrow/tall and its cell geometry is wrong. Repack into a canvas whose width:height ratio is EXACTLY 3:4, with SIX columns and EIGHT rows of equal SQUARE cells. REQUIRED output 1536 pixels WIDE ×2048 pixels HIGH, 256×256 cells. Do NOT keep the old 1:2 canvas aspect ratio. Widen the canvas so that every cell is square; do NOT stretch character shapes.
Each row contains one unit's six poses, left to right idle A, idle B, attack A, attack B, hurt A, hurt B.
Top-to-bottom rows stay exactly: blue sword Cutter; blue standing Rifle; blue kneeling long-rifle Grenade; blue shield Pusher; red sword Cutter; red standing Rifle; red kneeling long-rifle Grenade; red shield Pusher.
Center the body of each sprite at local x=50%, and anchor all lowest foot pixels at y=87.5% of the SQUARE cell, one identical baseline. Both feet must stay at the same local positions across a row. Standing figures about 70% cell height; kneeling shorter. Use only TRANSPARENT empty padding to fill the square cells; no floor, shadow, grid, labels, checkerboard, borders or text. Preserve original natural body and weapon proportions, do not stretch skinny or squash short. Preserve subtle idle differences, attack articulation and flinch recovery. Exactly 48 sprites and no clipping.

## Prompt 5 — clipping/padding repair

Reference: actual generated `unit-animation-source-v2.png`.

Use case: precise-object-edit. Asset type: transparent production sprite-atlas padding fix.
Edit the supplied 1086x1448 transparent atlas. KEEP canvas aspect ratio 3:4, EXACT six columns by eight rows of equal SQUARE cells, identical ordering. Preserve all 48 existing human soldier designs and all poses exactly. Change only per-cell scale/padding and foot placement.
There is an actual clipping bug: column FOUR Cutter sword thrust extends past its cell's right boundary into column FIVE, in both blue row ONE and red row FIVE. Fix this by giving EVERY sprite about 15% more empty transparent padding: uniformly reduce every entire sprite to 85% of its current size, preserving natural proportions, and center each body on its own cell x50%. Do NOT shorten the sword or change the actual pose. Each whole figure including blade tip must be entirely inside its OWN cell, local x=12% to88%, with a truly transparent moat on ALL four sides. NO body, weapon, outline or stray pixels may cross a cell boundary.
Put lowest planted foot at exactly local y=87.5% for every cell. Maintain the same positions of feet across all six poses within each row; kneeling units keep the same ground baseline too. Preserve figure scale between poses and teams; kneeling soldiers remain shorter than standing. Keep sword, rifle, kneeling long-rifle and shield identities; do not swap weapons or introduce new poses.
Rows stay blue Cutter/Rifle/kneeling Grenade/Pusher then red Cutter/Rifle/kneeling Grenade/Pusher. Columns stay idle A/B, attack A/B, hurt A/B. Every pose must remain recognizably drawn and distinct; no effects, text, grid, labels, floor, shadow or background. True transparent alpha. Preserve all original pixel colors and hard edges.

