# Isometric Board Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking. Independent artwork work may run in parallel with renderer implementation.

**Goal:** Convert the playable map permanently to 2D isometric pixel art, add coherent drawn idle/attack/hurt animations to all eight existing unit variants, and preserve every existing game capability in a clean presentation.

**Architecture:** Retain the semantic table, native buttons, logical coordinates, game engine, and existing action playback. Share a pure isometric projection between the transformed ground plane, upright content, SVG paths, movement and fitting. Derive drawn sprite state from the existing playback stages rather than adding another combat timeline.

**Tech Stack:** TypeScript, Vite, CSS, SVG, Node built-in tests, existing Chrome fixture pages, built-in image generation.

**Spec:** `docs/superpowers/specs/2026-11-06-22h13-feature-isometric_board.md`; authoritative workspace request `../documents/my_request/request_model.md`; artwork workflow `../readme_flow_artwork.md`.

**Branch:** `maxime_a/2026_11_06/22h13_feature_isometric_board`
**Base commit:** `00074c6bdedddbae25e15dc561246f7230efb2c2`

## Global constraints

- Work only in this workspace. Use local Git; implementation authorizes squash merge into local main after checks pass. Keep the plan branch.
- Preserve all gameplay, mission, AI, settings, sound, accessibility, selection, preview, targeting, navigation, zoom and pan behavior.
- Map always 2D isometric. HUD and screen UI flat; contextual map information may follow the projection if readable.
- Crisp pixel art, reference-matched diamonds, visible shaded board thickness, upright objects, correct depth ordering.
- All four unit types on both teams receive multiple drawn poses per state, at most 4 frames per animation. Preserve their existing human soldier identity, colors, equipment and scale.
- Keep new artwork in the workspace, retain reference sources and exact prompts, and document the future artwork/model/isometric/animation workflow in the repository.
- No new runtime dependency, renderer framework, 3D pipeline, game mechanics or reference-game characters.
- Google Chrome for browser checks. Preserve behavior assertions; adapt only presentation-dependent selectors/geometry.

## Review focus

- Diamond-edge hit detection, corner accessibility and cursor-centered zoom after narrow resize and at 50–200% zoom.
- Upright sprites/health, occupied buildings, ruins and neighboring depth ordering without clipping or atlas bleed.
- Projected short arrows, raised grenade trajectories, impact angles, knockback and screen-space damage badge tethers.
- Hurt only for actual unit damage, including collateral/collision/spawn-block damage; no hurt on misses or building-only damage.
- Reset, death and reduced motion cancel/freeze the appropriate frames without stale effects or broken gameplay timing.

## Baseline and feature inventory

- Clean local main at Base commit. `pnpm test`: 31 passing, 0 failing. `pnpm lint` and `pnpm build`: pass.
- Chrome `tests/map-combat.html`: 13 passing before edits. Other fixtures will be checked against the retained assertions during integration.
- Gameplay/AI/mission/secondary behavior: existing game, enemy-ai, mission, secondary, scenario and interaction tests.
- Inputs, selection, logical keyboard navigation, viewport fitting and zoom: interaction/navigation/panning/selection tests and map-combat/browser fixtures.
- Combat forecasts, intents, ranged/direct/blast/collisions, sounds: combat-animation/interaction/sfx tests and combat-preview/ranged-combat/enemy-hover/battle-feedback fixtures.
- HUD objective/countdowns/reports, result states, restart/size dialog, enemy order, health/readiness/spawn markers, previews/live announcements: existing browser fixtures, inspected alongside screenshot evidence.
- Unit building stacking, ruins, outlines, equal team sizing: unit-sizing fixture.

## Task 1: Shared projection and viewport geometry

**Files:** create `src/isometric.ts`, `src/isometric.test.ts`; modify `src/panning.ts`, `src/panning.test.ts`, `src/combat-animation.ts`, `src/combat-animation.test.ts`, `package.json`.
**Interfaces:** `projectCell(position: Position, rows: number, size = 100): { x: number, y: number }`; `projectVector(from: Position, to: Position, size = 100): { x: number, y: number }`; `boardExtent(rows: number, columns: number, size = 100): { width: number, height: number }`. Use half-width .5 and half-height .375 per tile, with explicit shared headroom/thickness.

- [x] Write tests for rectangular extents, interior/corner centers, logical neighbor vectors, fitting and non-inverting short path endpoints; confirm failure before implementation.
- [x] Implement pure projection, use it for fit and SVG intent endpoints/arcs, capping endpoint trims against distance.
- [x] Preserve zoom limits/anchoring and all path effect semantics; update expected path geometry without dropping assertions.
- [x] Run `pnpm test` and commit the focused geometry change.

## Task 2: Isometric rendering and clean interface

**Files:** modify `src/main.ts`, `src/style.css`; browser checks in Task 5.
**Consumes:** Task 1 projection. **Produces:** native transformed diamond buttons, inverse-projected upright content, projected SVG/movement and explicit board extent.

- [x] Add browser expectations for projected ground/upright content/flat HUD; show current renderer fails those expectations.
- [x] Transform only the table ground plane and inverse-project its contents, preserving table/button semantics, data attributes, listeners, focus and accessible descriptions.
- [x] Apply projected coordinates to every path, badge conversion, push line, attack offset/angle, movement keyframe and grenade endpoint.
- [x] Add shaded board thickness, depth ordering and readable sprite anchoring. Keep board central and simplify visual clutter without removing HUD functions or information.
- [x] Exercise existing map-combat and sizing assertions, then commit renderer changes.

## Task 3: Coherent drawn unit artwork

**Files:** create runtime sprite atlas under `src/assets/`; retain intermediate/reference images in `docs/artwork/isometric/`; update `docs/artwork-prompts.md` and asset layout metadata.
**Interface:** eight variant rows indexed `teamID * 4 + unitID`, six columns = two idle, two attack, two hurt poses; regular transparent equal frames and a shared ground anchor. If generated layout requires another regular arrangement, record and integrate it consistently.

- [x] Inspect existing pieces and Pusher artwork; use the actual source images as identity/style references.
- [x] Generate new drawn frames for all eight variants using built-in image generation. Preserve Cutter sword, Rifle weapon, kneeling Grenade base identity and Pusher shield; no mech substitution.
- [x] Inspect each row/state at map scale for transparency, consistent silhouette/equipment/palette/anchor, real pose changes and no neighboring-frame bleed. Correct defects before accepting assets.
- [x] Save final and retained source assets in the repository and exact generation prompt/reference paths in artwork documentation.

## Task 4: Sprite playback derived from combat

**Files:** create `src/unit-animation.ts`, `src/unit-animation.test.ts`; integrate in `src/main.ts`, `src/style.css`, `package.json`.
**Interface:** export `unitAnimationState` taking alive/moving/attacking flags and same-cell unit damage effects; return `idle | attack | hurt | still`. Export atlas state/frame metadata for repeatable tests and CSS integration.

- [x] Write failing tests for idle, attacker, movement, dead state, positive unit damage, zero damage, building-only damage, collateral, collision and reinforcement blocking.
- [x] Implement the smallest pure state derivation and integrate into existing stages. Spawn blockage must hurt its blocker without making it attack itself.
- [x] Display the generated pose sequences, freeze continuous idle for reduced motion, preserve brief static action feedback and existing death/removal/reset behavior.
- [x] Run focused and complete tests, lint/build, then commit.

## Task 5: Browser regression and visual evidence

**Files:** adapt `tests/map-combat.html`, `tests/ranged-combat.html`, `tests/unit-sizing.html` only as geometry requires; add `tests/isometric.html`; record evidence in `docs/review/isometric/`.

- [x] Keep all existing behavior checks and add meaningful coverage for projected diamond edges/corners, adjacent depth, all eight sprite variants/states, no damage on previews, zoom/pan/reset and reduced motion.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; `pnpm test:browser` serves fixtures for Chrome (not a test execution result).
- [x] Open all existing fixture pages and the new isometric fixture in Chrome at desktop and narrow sizes; check reported PASS/FAIL, normal and reduced-motion cases.
- [x] Inspect reference alignment, UI readability, selection/health, depth and actual drawn poses. Capture desktop/narrow screenshots and a short recording demonstrating idle/attack/hurt.
- [x] Record exact results, residual limits and a before/after feature checklist. Fix discovered regressions and rerun affected checks.

## Task 6: Review and integrate

- [x] Review the full branch against the spec and feature inventory using a fresh reviewer. Resolve substantive findings and rerun affected checks.
- [x] Commit implementation/evidence on the recorded plan branch, merge latest local main and resolve any conflicts without discarding work.
- [x] Squash merge into local main with subject `feat: add isometric board and unit animations`; retain the plan branch.
- [x] Verify final main with tests, lint, build and the affected Chrome checks; record the final SHA and audit every explicit spec deliverable before marking the goal complete.

## Execution evidence

Implementation tasks were committed together in `107d206`; focused RED/GREEN checks are recorded in the execution ledger. Browser findings were corrected before final integration. See `docs/review/isometric/verification.md` for the full feature inventory, exact scenario counts, screenshots and actual in-game recording. No production game/AI/mission/sound rules changed.

Local squash `4a2c2e37f03442d530dd64ced5ed7964d1bb0c23` verified: pnpm test33/33, lint/build pass; Chrome map-combat13/13 and isometric9/9. Final documentation update changes no runtime or test files. Plan branch retained; no push/deployment performed.
