# Medic artwork

The built-in image generation tool produced each stage from the actual prior stage. Sources, prompts, and references are retained here; no CLI/API fallback was used.

- `01-artwork.png`: 2D concept, based on `../isometric/unit-isometric-base.png`.
- `02-reference-model.png`: team model, based on the concept and existing isometric base.
- `03-isometric-base.png`: neutral board-view poses, based on the model and existing base.
- `04-animation-source.png`: twelve drawn poses, based on the actual model and isometric base.
- `base-map-scale.png`, `contact-sheet.png`, `animation-preview.gif`: scale and motion comparisons with an existing Rifle. The GIF cycles all six states in sequence; game playback chooses the corresponding two-frame pair.
- `alpha-geometry-audit.json`: per-cell visible bounds and boundary alpha.
- `../../artwork-prompts.md`: exact prompts and references.

Runtime `src/assets/medic-animations.png` is 1086×362 RGBA: six 181×181 columns, two rows (blue, coral); columns are idle A/B, attack A/B, hurt A/B. The 2172×724 source uses 362×362 cells. Each complete source cell was uniformly resized to 156×156 and placed at (12, 26) inside its runtime cell; no poses were synthesized. Lowest visible pixels (alpha >32) are at local y=169 for all frames. All cell boundaries have alpha 0. Visible top pixels for blue: 37, 33, 41, 43, 36, 40; coral: 38, 34, 41, 43, 36, 40. Bounds are recorded with exclusive right/bottom edges.

The contact sheet and animation preview were inspected beside the existing Rifle at 40 px cells in Google Chrome. The cross and team colors are discernible. Idle, attack and hurt each have two drawn poses. The standing head changes height slightly between frames while the feet remain grounded. In-game action triggers, projection and reduced-motion behavior require integration verification.

## Self-heal

`06-self-heal-source.png` derives two separately drawn inward syringe poses for each team from `03-isometric-base.png`, `02-reference-model.png`, and `04-animation-source.png`. The exact prompt is in `../../artwork-prompts.md`. `self-heal-contact-sheet.png` compares idle and both poses at native and 40 px cell sizes. `self-heal-alpha-geometry-audit.json` records frame bounds and boundary transparency.

Runtime `src/assets/medic-self-heal.png` is 362×362 RGBA, two 181×181 columns and two rows (blue, coral). Source quadrants were uniformly resized to 145×146 and placed in cells with the visible bodies centered and feet at local y=169. Blue tops are 36 and 37; coral tops are 37 and 37 (alpha >32); all cell boundaries have alpha 0. Each frame holds the lowered launcher and draws a syringe toward the Medic's own torso. No pose was synthesized through transforms.
