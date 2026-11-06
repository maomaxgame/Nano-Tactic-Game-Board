# Isometric conversion verification

Plan: `docs/superpowers/plans/2026-11-06-22h13-feature-isometric_board.md`.
Base: `00074c6bdedddbae25e15dc561246f7230efb2c2`.

## Baseline

- Automated tests: 31 pass, 0 fail; lint and production build pass.
- Native Google Chrome: original map-combat fixture 13 checks pass.
- Original ranged fixture has a pre-existing authored-target mismatch, reproduced against the untouched base snapshot on localhost5175. Its grenade chooses the friendly unit at0,9 instead of the test's authored target1,9. The presentation fixture now freezes those specific authored intentions, without changing production AI.

## Automated checks

- Final branch `pnpm test`: 33 tests pass, 0 fail, 0 skipped (67.67s).
- `pnpm lint`: pass, warnings denied.
- `pnpm build`: pass, including TypeScript and production asset bundling.

## Chrome feature preservation

| Scenario | Evidence | Final result |
| --- | --- | --- |
| Isometric ground, upright art, flat HUD, diamond corners/edges, all8 variants, animated poses, multiple zoom anchors, depth, no false hurt, resize during movement | `tests/isometric.html` | 9/9 pass normal; 10/10 pass reduced motion, including all four weapon types facing left/right |
| Controls, zoom limits/anchor, real hit detection, staged damage/health/push, cancellation, destruction, resize and keyboard | `tests/map-combat.html` | 13/13 pass normal; 14/14 pass reduced motion |
| Friendly/enemy attack consequences and keyboard preview access | `tests/combat-preview.html` | 8/8 pass |
| Hovered threats/shared targets, silent previews, cleanup | `tests/enemy-hover.html` | 8/8 pass, including 360px previews |
| Victory/defeat, result focus/announcements, sounds, invalid actions, reset | `tests/battle-feedback.html` | 10/10 pass normal; 10/10 reduced motion, native MP3 decoding/playback |
| Every unit/team, occupied buildings, bridges, ruins, outlines, actual movement | `tests/unit-sizing.html` | 7/7 pass with the original .12-tile alpha/health alignment tolerance |
| Enemy repositioning, locked attacks and mission outcome | `tests/enemy-ai.html` | 4/4 pass, full real-engine regression included |
| Direct interception, lobbed arcs, collateral/friendly fire, sounds, building destruction | `tests/ranged-combat.html` | 7/7 pass normal; 7/7 pass reduced motion |
| Objectives, countdowns, reinforcement warning/blockage, reports, narrow HUD, terminal mission states | `tests/missions.html` | 10/10 pass, including complete 10- and 25-turn survival |
| Reduced motion | Existing scenarios plus static sprite/impact behavior | Isometric 10/10; map-combat 14/14; ranged-combat 7/7; battle-feedback 10/10 |

## Artwork

- Runtime `src/assets/unit-animations.png`: 1086×1448 RGBA, regular6×8 atlas of181×181 cells. Rows `teamID*4+unitID`; columns idle A/B, attack A/B, hurt A/B.
- 48 drawn poses, two per state (within maximum4). Preserved sword, rifle, kneeling long-rifle and shield identities in teal/coral.
- Actual source/model/base/animation reference chain, exact prompts, grid and alpha bounds retained in `docs/artwork/isometric/`.
- Renderer normalizes per-row foot anchors and positions health against actual visible artwork tops. No source art was overwritten.
- Future asset workflow retained in `docs/artwork/workflow.md`, with workspace `AGENTS.md` referring to `readme_flow_artwork.md`.

## Visual artifacts

- `desktop.png`: actual authored game, 1440×1000.
- `narrow.png`: actual authored game in a 390×844 iframe; wrapper avoids Chrome headless minimum outer-window width cropping.
- Both exports inspected: entire map and controls fit; HUD remains flat, objects upright, board faces continuous.
- `animations.webm`: actual Chrome tab capture, VP8, 2880×1560, 9.37s, 1,163,042 bytes, no microphone/audio track. Inspected full frames and the first three seconds at 0.1s intervals: drawn idle changes, actual Cutter attack/hurt and push are visible. Recording also includes the subsequent Rifle and Grenade actions. Temporary capture helpers and loopback receiver are scratch tools, not game features.

## Scope

Production game rules, map generation, AI, damage, mission objectives and sound assets remain unchanged. This conversion changes presentation, projected paths/viewport geometry and derived drawn sprite states.

## Review fixes

A fresh whole-branch reviewer found two substantive issues; both were reproduced before fixing:

- Damage flinch selectors overrode the reduced-motion rule. Matching selector specificity now suppresses impact/collision motion; Chrome reduced-motion isometric fixture passes 10/10.
- Attack artwork always faced right. Facing now follows the projected target on the artwork pseudo-element, without mirroring health or labels. Real left/right attacks pass for all four weapon types.

Other regressions found during integration were fixed at their shared source: ground-plane bridges, projected movement scaling during resize, depth order during combat, and hurt feedback restricted to actual unit damage. Cursor zoom retains its gesture anchor, disables competing native scroll anchoring, and reads current layout before resizing. Original anchor assertions and additional multi-position checks pass.

## Before/after capability inventory

| Preserved capability | Evidence |
| --- | --- |
| Generated/custom maps, settings, restart/default dimensions | Node scenario tests; battle-feedback; map-combat |
| Selection, movement, invalid actions, cancel, keyboard navigation | Node interaction/navigation/selection tests; map-combat; combat-preview |
| Cursor zoom 50–200%, drag/pan, fitting, resize and narrow layout | Node panning tests; isometric; map-combat; missions; screenshots |
| Four weapon roles, health, push/collision/water/defeat, buildings/ruins | Unchanged engine tests; combat-preview; ranged-combat; battle-feedback; unit-sizing |
| Sequential enemy forecasts, hover/focus/keyboard details, attack overlays | Enemy AI/intent/animation tests; enemy-hover; combat-preview; ranged-combat |
| Real enemy attacks/repositioning and turn order | Enemy AI tests; enemy-ai; missions |
| Objectives, countdowns, reinforcement blocking, secondary rewards, outcomes | Mission/secondary tests; missions; battle-feedback |
| Sound cues, silent previews, unavailable audio, cancellation | SFX tests; battle-feedback; ranged-combat |
| Accessible labels, graphical health, live announcements, focus/result controls | map-combat; enemy-hover; battle-feedback; missions |
| Coherent drawn idle/attack/hurt, movement pause, damage priority, reset, reduced motion | Atlas inspection; unit-animation tests; isometric; combat and mission fixtures |

## Final integration and limits

- Implementation squash: `4a2c2e37f03442d530dd64ced5ed7964d1bb0c23`, local main. Tree identical to the reviewed feature branch before documentation closure.
- Final main: `pnpm test`33/33,0fail,0skipped (65.32s); `pnpm lint` and `pnpm build` pass.
- Chrome checks repeated after squash: map-combat13/13, isometric9/9. Final documentation closure changes no runtime or test files.
- Plan branch retained. No push, publication or deployment performed.
- Chrome was tested on desktop and narrow iframe layouts; other browsers and physical mobile devices were not tested. Automated tests cover the inventoried behaviors, not every possible play sequence.
- The animation reference establishes idle behavior; brief attack/hurt poses and timing are implementation choices as specified in the request.
