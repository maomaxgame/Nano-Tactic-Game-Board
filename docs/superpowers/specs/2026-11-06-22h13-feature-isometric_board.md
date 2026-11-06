# Isometric board and unit animations

Update the existing game in `nano-tactic-game-board-front/` to display the in-game board in a 2D isometric view and give every unit three animation states: idle, attack, and hurt.

## Context and scope

- Read the applicable `AGENTS.md` instructions and inspect the existing board rendering, interaction, and combat playback before editing code.
- The board currently uses DOM elements and SVG overlays. “Canvas” means the visible game board area; an HTML `<canvas>` migration is not required. Reuse the current rendering approach where practical.
- Treat this as a presentation change. Preserve map data, logical row/column coordinates, movement rules, targeting, damage, turn order, AI, and win/loss conditions.
- After this conversion, the playable map must always remain **2D isometric**, including future content, zooming, resizing, and narrow layouts. This becomes the permanent map presentation; do not add a top-down display mode or fallback.
- Preserve **all existing functionality**, controls, settings, gameplay information, and feedback. The board, HUD, and UI may be visually restyled and reorganized to match the references' clean presentation while keeping every capability accessible. Use the smallest maintainable change; reuse existing assets where they fit this direction and extend existing animation helpers before adding new ones.

## Graphical reference

Open and inspect all six PNG screenshots in `documents/my_request/graphical_reference/isometric_board/` before implementing the visual changes. This path is relative to the workspace root, outside the front-end repository.

- Use these images as the visual target for the board: a fixed, elevated three-quarter view with diamond-shaped tiles. Match the visible tile proportions and camera angle rather than imposing a generic, flatter isometric projection.
- Give the board visible thickness, with continuous shaded vertical faces along its exposed front edges. Ground textures sit on the top surface; buildings and units rise above it.
- Aim for crisp pixel art: hard pixel edges, compact textures, restrained colors, darker outlines, and simple directional shading. Preserve sharp edges when scaling the artwork.
- Use upright sprites with readable silhouettes and volume for units, buildings, and terrain obstacles. Anchor each object's base to its tile, use small grounding shadows, and draw nearer objects in front of farther objects.
- Keep terrain colors relatively subdued so units, health indicators, and tactical overlays stand out. Adapt this treatment to the terrain types already present in the game.
- Match the references' tactical readability: visible tile boundaries, translucent highlighted tiles, clear selection outlines, directional attack paths, and compact health bars. Preserve the game's existing color meanings and accessible feedback.
- Use the references for board presentation. The screenshots' portraits, side panels, weather, special terrain, and mission mechanics do not expand the requested scope.
- These still images establish the board's art direction. Use the video reference below for the animation behavior it visibly demonstrates.

## Clean presentation without feature loss

- Before implementation, inventory the existing features, controls, settings, information displays, and feedback from the current game. Use this inventory for the before/after verification; do not assume this prompt's examples are exhaustive.
- Keep every current capability: gameplay actions, previews, enemy intentions, objectives, turn and match status, map navigation, settings, sound feedback, and accessibility behavior. Change their presentation without deleting or weakening their behavior.
- Follow the references' restrained visual treatment: clear hierarchy, compact panels, consistent spacing, thin separators, subdued backgrounds, and color accents reserved for meaningful states. Reduce decorative clutter and competing emphasis while keeping the board central.
- Group related information and use existing selection, hover, and keyboard-focus interactions for contextual detail where appropriate. Keep essential status and actionable warnings visible when needed; no information or action may become inaccessible as part of simplification.
- Keep the game's own content and mechanics. The references guide visual clarity and composition; they do not require copying their interface or adding their features.

## Animation reference

Inspect the MOV recording in `documents/my_request/graphical_reference/animation/`. The supplied clip lasts 13.65 seconds. Review frames every **0.5 seconds**, from 0.0s through 13.5s (28 samples); timestamped contact sheets and an enlarged idle comparison are saved in its `review_0.5s/` subdirectory.

For finer idle analysis, also inspect `review_0.1s_first_3s/`: 30 full-resolution PNG frames cover the first three seconds at **0.1s intervals**, from 0.0s through 2.9s. Five overview sheets and enlarged comparisons cover the creatures and all three mechs while they stay on their tiles.

- Use the idle behavior as a reference: small repeated changes in appendage poses and body position keep units alive without changing their identity or moving them to a different tile. The purple tentacled unit provides a clear example throughout the clip.
- Inspect `idle-mech-artillery.jpg`: the long-barreled artillery mech makes small changes to its cannon pose while its supporting chassis and legs remain planted. Animate the articulated weapon rather than bouncing the whole unit.
- Inspect `idle-mech-tank.jpg`: the assault tank's turret and barrel subtly oscillate while its tracked base stays anchored. Preserve the same chassis, track geometry, and weapon length throughout the loop.
- Inspect `idle-mech-humanoid.jpg` and `idle-mech-humanoid-detail.jpg`: the humanoid mech shows small torso and arm pose changes with its feet planted. Convey a heavy mechanical stance; do not turn its idle into walking or a large whole-body bob.
- Preserve the same palette, silhouette, apparent size, perspective, and relationship to the ground shadow across poses. Adapt the movement to each unit's anatomy or equipment.
- Around 9.5s, the clip shows a mech at a proposed destination with a green path and a translucent silhouette at its original position. Treat this as a movement/preview reference, not evidence of an attack or hurt animation.
- The sampled main-board sequence does not establish a complete attack or hurt cycle. Red damage numbers, target markers, and tooltip demonstrations must not be mistaken for confirmed damage to a unit on the main board. Choose brief attack and hurt poses consistent with the artwork and existing combat timing; report these as implementation choices.
- The 0.5s and 0.1s intervals are for reference analysis only, not required playback speeds. Keep the requested maximum of 4 drawn frames per animation; do not infer the reference game's original frame count or exact timing from these samples.

## 1. Isometric board

- Replace the top-down square-grid appearance with a consistent diamond-shaped isometric projection. Keep this a 2D implementation.
- Project terrain, buildings, units, movement paths, attack indicators, and selection highlights into the same coordinate system.
- Keep units and buildings visually upright, with correct depth ordering where objects overlap. Health indicators and labels must remain readable.
- Keep the **HUD and screen-space UI in flat, screen-aligned 2D**: menus, panels, buttons, dialogs, and screen-space tooltips must not inherit the board's tilt or skew. Tile-bound tactical overlays follow the isometric map.
- Some contextual information attached to isometric map elements may also use **2D isometric presentation**, such as ground annotations, markers, or signs integrated with an object. Choose flat or isometric presentation per information type, including attached labels or health indicators, based on visual fit and readability. This is an option for contextual map information, not a change to the flat HUD or screen-space UI.
- Keep pointer hit detection aligned with the visible tiles. Preserve selection, movement, targeting, hover previews, keyboard navigation, panning, zooming, and fit-to-board behavior.
- Keep every tile reachable and the board usable at desktop and narrow viewport sizes, including after resizing or zooming.

## 2. Unit animations

Apply all three states to every existing unit type on both teams. Animations must visibly affect the unit itself, rather than only flashing its tile or displaying a label.

### Sprite artwork and consistency

- Create new frame-by-frame sprite artwork for idle, attack, and hurt. Each animation must use multiple drawn frames, with a maximum of **4 frames per animation, per unit**. Replaying frames does not require additional artwork.
- Use each unit's base model as the identity reference. Preserve its silhouette, proportions, palette, equipment, and distinctive details while adapting the artwork to the pixel-art direction above.
- Keep the same unit recognizable across every frame and all three animations: consistent design, scale, perspective, lighting, and outline style. Change poses to express actions without redesigning the unit between states.
- Use consistent frame dimensions, transparent backgrounds, and a stable ground anchor so switching frames or animations causes no unintended jumps, resizing, or flicker.
- Draw actual pose changes. Translations, rotations, color flashes, or tile effects alone do not satisfy the sprite animation requirement; existing effects may complement the drawn frames.

| State | Trigger | Expected behavior |
| --- | --- | --- |
| Idle | The unit is alive and waiting, with no active movement, attack, or hurt animation. | Loop a subtle animation that keeps the unit's tile and status easy to read. |
| Attack | The unit performs an attack. | Play a brief, readable action toward its target, synchronized with the existing combat playback and impact timing. |
| Hurt | The unit actually takes damage, including collateral or collision damage. | Play a brief hit reaction synchronized with damage feedback. Do not trigger it for previews or attacks that deal no damage. |

- Reuse and extend existing combat effects and playback instead of creating a second combat timeline.
- Pause idle during movement, attacks, and hit reactions. Return surviving units to idle after their action completes; defeated units must follow the existing defeat/removal sequence.
- Keep animations correct during consecutive attacks, movement, and knockback. Resetting the match must cancel pending effects and leave no stale animation state.
- Honor the existing reduced-motion preference: disable continuous idle motion and reduce action motion while retaining clear attack and damage feedback.

## 3. Workflow for future map elements

For every new unit, building, terrain element, or other visible map object, apply `readme_flow_artwork.md` from the workspace root. The required chain is **2D artwork → 2D reference model → isometric 2D base sprite → coherent animations → in-game verification**.

Use each stage's actual image as the reference for the next. Preserve the element's identity throughout the chain and across all animation states, with a maximum of **4 drawn frames per animation**. Give buildings and objects animations appropriate to their design and existing behavior. Retain the intermediate images and generation references so later additions and edits follow the same style.

## Validation and acceptance

- Use the existing tests as the primary regression check. Run them before implementation to record the baseline, then after the changes. Link the feature inventory to the existing automated or browser checks; add focused coverage only for affected behavior that is not already covered, and identify any remaining manual checks.
- Preserve the behavior assertions in existing tests. Adapt selectors or geometry expectations when the isometric presentation requires it; do not delete, skip, or weaken checks merely to make the suite pass.
- Check the before/after feature inventory against these results: every existing action, setting, information display, and feedback path must remain available and behave correctly in the cleaner presentation.
- Add or update focused tests for any new projection, hit-detection, or animation-state logic, using the existing test setup.
- Run `pnpm test`, `pnpm lint`, and `pnpm build` from `nano-tactic-game-board-front/`. Report failures or checks that could not run.
- Run `pnpm test:browser` to serve the existing browser fixtures, then open the relevant `tests/*.html` scenarios in Google Chrome and verify their results. Starting the fixture server alone does not execute or validate those scenarios.
- Test in Google Chrome at desktop and narrow viewport sizes. Check corner and interior tiles, selection, movement, targeting, overlays, panning, zooming, resizing, and keyboard controls.
- Verify idle, attack, and hurt animations for every unit type on both teams. Include consecutive attacks, collateral damage, knockback/collision damage, defeat, match reset, and reduced motion.
- Inspect every unit's three animation sequences together: each must contain no more than 4 drawn frames, preserve the base model's identity, and remain visually consistent with the other states.
- Confirm that the same actions still produce the same gameplay outcomes and that animation transforms do not displace units from their logical tiles.
- Compare the result with the supplied screenshots: camera angle, tile proportions, board thickness, pixel sharpness, upright objects, depth ordering, and tactical readability must follow the reference direction.
- Verify that the map stays isometric after zooming, resizing, and changing matches, while HUD and screen-space UI remain flat, readable, and usable at desktop and narrow viewport sizes. Contextual map information must remain readable and clearly attached to its element whether displayed flat or isometrically.
- Capture screenshots of the isometric board and a short recording showing the three animation states.

## Delivery

Implement both features, validate them, and summarize the changed files, checks performed, and any remaining limitations. Make reasonable implementation choices within this scope; ask only when a missing decision would materially change the result.
