# Final BOSS artwork

Original human commander created with the built-in ImageGen tool on 2026-11-13. No CLI/API fallback, new dependency, stand-in vector, gameplay mechanic or extra animation state.

## Brief and inspected references

The final BOSS has 50 HP, movement 3 and one logical tile. Its equipment visually supports the existing Cutter, Rifle and Grenade attacks. The identity stays human: visible mouth/chin, military helmet, armor, backpack and boots. Ivory angular armor, brass-edged broad squared pauldrons, a high crimson collar and crimson undersuit distinguish it from the three coral/silver mini-bosses. The integrated black rifle, drum launcher and cleaver bayonet make all three existing attack roles readable without inventing another weapon rule.

Inspected before generation:

- `../isometric/unit-isometric-base.png`: existing original human soldiers, perspective, palette and rendering.
- `../../../src/assets/mini-boss-cutter-animations.webp`, `mini-boss-riffle-animations.webp`, `mini-boss-grenade-animations.webp`: actual three neighboring identities and atlas layout.
- Workspace `documents/my_request/graphical_reference/isometric_board/Capture d’écran 2026-11-07 à 13.45.22.png`: board projection, compact silhouettes and visual hierarchy.
- Workspace `documents/my_request/graphical_reference/animation/review_0.1s_first_3s/idle-mech-humanoid-detail.jpg`: reference motion/style only; its mechs do not replace human characters.
- Workspace `documents/my_request/request_model.md` and `readme_flow_artwork.md`.

## Retained production chain

1. `01-artwork.png`: original 2D concept, inspected before deriving the model.
2. `02-reference-model.png`: neutral identity derived from the actual concept, inspected before deriving the sprite.
3. `03-isometric-base.png`: crisp pixel-art isometric sprite derived from the actual model and existing soldier reference. Inspected at 72 px in `base-map-scale.png` before animation generation.
4. `04-animation-source.png`: six separately drawn poses derived from the actual base and model. Inspected as a full sheet and at actual map scale.

Exact prompts and input references for every stage are retained in `generation-prompts.json`. Sources are unmodified ImageGen outputs. No synthesized transforms replace drawn animation poses. The concept/model use cleaner illustration to fix the identity; the base/atlas resolve it into stepped pixel-art rendering.

## Runtime and geometry

Runtime: `../../../src/assets/final-boss-animations.webp` (350,682 bytes), encoded from the source using installed `cwebp -q 92 -alpha_q 100 -m 6 -sharp_yuv -exact`. Lossy RGB; all alpha bytes unchanged, verified against a `dwebp` decode.

1024 × 1536 RGBA, two columns × three rows, 512 px square cells. Row 0 idle A/B, row 1 attack A/B, row 2 hurt A/B. Two drawn frames per animation, below the four-frame limit. Idle changes shoulders/forearms, attack articulates arms/weapon/torso, hurt recoils head/shoulders and recovers. Both supporting feet stay at the same ground line in all states. The BOSS faces diagonally screen right, upright in the 2D isometric board camera; no tile, floor shadow, HUD or text is baked in.

Alpha threshold 16. Bounds are inclusive; baseline below is the exclusive bottom (`maxY + 1`). Full per-frame audit: `alpha-geometry-audit.json`.

| State | A top | B top | Average top | Baseline A/B |
| --- | ---: | ---: | ---: | ---: |
| Idle | 18 | 15 | 16.5 | 479 / 479 |
| Attack | 15 | 37 | 26 | 479 / 479 |
| Hurt | 17 | 38 | 27.5 | 479 / 479 |

Use the same baseline convention as the renderer when calibrating unit 10. At 72 px displayed cell size, the visible figure is approximately 65 px tall; the common foot baseline is 67.36 px. Per-frame outlines clear every border. Attack B has the smallest right margin (10 source pixels, approximately 1.4 px at 72 px display); do not crop source cells or apply an additional equipment crop. Its complete bayonet remains visible.

## Verification

- `contact-sheet.png`: half-size contact sheet, all six complete silhouettes inspected.
- `animation-preview.gif`: three states stacked, each displayed at 72 px; two drawn frames per state.
- `preview-0.png`, `preview-1.png`: exact-size playback frame snapshots.
- `preview.html`: 72 px live playback, neighboring mini-boss comparison at 64 px, source contact sheet, reduced-motion static frame and decoded-pixel assertions. Run through the existing browser fixture server in Google Chrome.
- Native decoded-pixel audit passed: square-cell layout, six different poses, transparent padding, no alpha-bound clipping, all state foot baselines identical, runtime alpha byte-identical to source.
- Google Chrome observed result at `http://127.0.0.1:5174/docs/artwork/final-boss/preview.html`: **PASS — BOSS : 6 poses, alpha runtime, marges et pivot vérifiés**. Visual inspection confirms complete weapons and boots, aligned ground pivots, clean transparency and a taller/broader pale commander clearly distinct beside all three mini-bosses. Native CUA screenshots were displayed in the conversation; no screenshot file was saved.

The HTML comparison previews artwork scale; final board size, occlusion, combat triggers/cancellation and accessibility are verified by the parent implementation's game tests and Chrome integration checks.
