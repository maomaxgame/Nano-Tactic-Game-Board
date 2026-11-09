# Civilian and mini-boss artwork

Original artwork for workspace request `documents/my_request/request_model.md`, created with the built-in image-generation tool. Runtime sheets and calibrated sprite geometry are integrated. Source geometry and animation QA are recorded below; mission-flow verification uses tests/objectives.html.

## References and production chain

- Style/identity neighborhood: `../isometric/unit-isometric-base.png` and existing Medic art.
- Board/style reference inspected: `../../../../documents/my_request/graphical_reference/isometric_board/Capture d’écran 2026-11-06 à 21.39.19.png` (relative to this document).
- Original human characters; reference-game mechs do not replace them.
- Each folder (`civil`, `cutter`, `rifle`, `grenade`) retains `01-artwork.png` → `02-reference-model.png` → `03-isometric-base.png` → `04-animation-source.png`.
- Every stage was generated from the actual preceding image, inspected before proceeding, and kept with the full prompts in `generation-prompts.json`.
- Civilian and escort share the same unarmed civilian artwork. Their objective roles are distinguished by gameplay/context, without inventing another character design.
- Existing building artwork is retained and enlarged in the renderer on its one-tile footprint. Extraction uses the existing projected tactical-overlay conventions rather than introducing a physical map object.

## Runtime sheets

All four animation sheets are 1024 × 1536 RGBA, **2 columns × 3 rows of 512 px square cells**. Runtime copies in `src/assets/` are byte-identical to source artwork.

| Source folder | Runtime asset | Identity |
| --- | --- | --- |
| `civil` | `civil-animations.webp` | Cream hood, teal civilian jacket, ochre scarf, shoulder bag; no armor or weapon |
| `cutter` | `mini-boss-cutter-animations.webp` | Coral enemy, heavy cleaver, torn waist cloth |
| `rifle` | `mini-boss-riffle-animations.webp` | Coral enemy, long rifle, high shoulder armor and charcoal cape |
| `grenade` | `mini-boss-grenade-animations.webp` | Coral enemy, grenade launcher, large canister backpack |

Rows: idle A/B, attack A/B, hurt A/B. Two separately drawn poses per animation, below the four-frame limit. Attacks change articulated arms and equipment; hurt changes head/shoulder pose. No baked projectile, tile, shadow or HUD.

## Geometry and visual QA — 2026-11-09

Open `http://127.0.0.1:5174/docs/artwork/objectives/preview.html` after `pnpm test:browser`. The page displays full contact sheets plus animated 64 px previews against a common ground line and checks actual decoded pixels.

Observed Google Chrome result: **PASS — 4 personnages, 24 poses, alpha, marges et pieds vérifiés**.

Checks: exact square-cell grid; transparent background in every cell; substantial opaque character pixels; alpha-bound silhouettes clear of cell edges; distinct drawn pixel content in each animation pair; paired foot baselines within 2.5% of the source frame. Visual inspection confirms readable, distinct silhouettes and articulated movement at 64 px. Actual generated-map boss rendering, objective deployment and mobile escort rendering have been inspected in Google Chrome. The objective scenario additionally checks sprite loading and reduced-motion CSS; full browser regression is recorded in the implementation validation notes.

Measured average alpha foot baseline per state (threshold 16, source frame height 512):

| Identity | Idle | Attack | Hurt |
| --- | --- | --- | --- |
| Civil | 471.5 | 472 | 472 |
| Cutter | 449 | 464.5 | 450 |
| Rifle | 483 | 466 | 469 |
| Grenade | 468 | 468 | 468 |

Use these **state-specific anchors** during renderer integration. A single baseline per character would introduce an unintended vertical jump, particularly for Cutter and Rifle. Preserve source cell geometry; CSS anchoring calibrates the shared ground pivot. Do not change sprites into color flashes or transform-only replacement animations.

The independent pre-change Chrome mission baseline also passed: **All 10 mission browser checks passed** at `/tests/missions.html`.
