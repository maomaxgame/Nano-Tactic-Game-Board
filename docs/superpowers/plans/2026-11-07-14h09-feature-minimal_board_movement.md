# Minimal isometric board and movement implementation plan

> **For agentic workers:** Use superpowers:executing-plans and test-driven development. Planning and implementation are both explicitly authorized; continue through local squash integration after validation.

**Goal:** Deliver the full requested board simplification, building traversal, movement preview, and ordered movement undo.

**Branch:** `maxime_a/2026_11_07/14h09_feature_minimal_board_movement`

**Base commit:** `ee63095769191144140c3733c933aad47669150b`

**Architecture:** Extend the existing mutable game model with per-turn movement records referencing their unit. Reuse the existing rendering, sprite atlas, hover/focus input and tactical overlays. Use CSS to quiet the ground plane without replacing the game's artwork or projection.

**Tech stack:** TypeScript, Vite, CSS, existing assert-based tests and Chrome browser fixtures; pnpm 10.20.0; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-07-minimal_board_movement.md`, a snapshot of `../documents/my_request/request_model.md`.

## Original request and scope

Implement every section of the spec: four readable terrain categories, grass-only houses/fortresses, player passage and occupation of building cells, origin ghost/destination unit preview before confirmation, and a global last-possible-move undo button. A committed action locks only its actor for the rest of the turn. Occupied origins are skipped temporarily without losing their history order. Preserve missions, combat outcomes, enemy intentions, feedback, settings, keyboard input, zoom/pan and accessibility.

Exclusions: no new combat mechanics, HUD redesign, top-down mode, new unit identity, dependencies, deployment or remote Git operations.

## Global constraints and decisions

- Work only inside the nano-tactic-board-game workspace; local Git only.
- Current checkout is clean on local main. A new branch in place supplies isolation; an additional worktree is unnecessary.
- Reuse existing sprites: no new map objects or raster artwork are needed. All animation frame counts and source artwork remain intact.
- Four gameplay terrain categories already exist. Legacy ground ID 0 is compatible plain ground and will render like grass; retain its serialized meaning for existing fixtures and resize callers.
- Bridges are crossing infrastructure, not houses/fortresses. Keep bridges over water and existing drowning/collision behavior; constrain houses and fortresses to grass. No existing terrain effect needs removal.
- Building traversal changes player navigation; preserve enemy tactical building avoidance and combat collision rules unless an affected shared path requires an explicit distinction.
- A unit that has fired cannot move afterward, including if it fired before moving. An attack preview or rejected attack does not lock it.
- Match the exact French button text in the spec. Keep button and HUD screen-aligned.
- Use Google Chrome for browser verification, including narrow and reduced-motion scenarios.

## Baseline and capability coverage

- `pnpm test`: passed (existing assertion modules plus 33 deployment tests, 0 failures).
- `pnpm lint`: passed. `pnpm build`: passed.
- Chrome `tests/isometric.html`: PASS, 11 checks before edits. Authored map visually inspected before edits.
- Movement/occupancy: `src/game.test.ts`, `src/scenario.test.ts`, `src/map.test.ts`, `tests/bridge-exits.html`.
- Combat, missions and feedback: existing game/enemy-ai/mission/secondary/interaction tests and `tests/combat-preview.html`, `tests/ranged-combat.html`, `tests/enemy-hover.html`, `tests/missions.html`, `tests/battle-feedback.html`.
- Projection, sprite size and facing: isometric/unit-animation tests and `tests/isometric.html`, `tests/unit-sizing.html`, `tests/unit-facing.html`.
- Input, pan/zoom and result/settings: interaction/navigation/panning/selection tests and browser checks.

## Review focus

1. Temporary undo blocking must not drop records or change chronological priority when a cell becomes free.
2. Undo must move the actual living actor, preserve damage/actions of other actors, and never restore whole-board snapshots.
3. Pointer, keyboard and touch previews must not mutate gameplay, steal focus, intercept tile hits, or persist during playback/cancellation.
4. Colocated building/unit previews must retain unit identity, upright projection and all health/attack indicators.
5. Narrow screens, zoom and reduced motion must retain every control and readable isometric overlays.

### Task 1: Navigation, placement and reversible movement rules

**Files:** `src/game.ts`, `src/game.test.ts`, `src/map.ts`, `src/map.test.ts`, `src/scenario.test.ts`; affected existing tests only when their old expectation explicitly changes.

**Interfaces:** Add `canUndoMovement(game: Game): boolean` and `undoLastMovement(game: Game): { from: Position, to: Position } | null`. Keep `moveUnit`, `reachableCells`, `movementPath`, `attackOutcome`, `endTurn` callers compatible.

- [x] Write tests for entering/stopping/passing through intact player building cells, grass-only generated objectives, A/B/C ordering with B acting, actor locking before movement, occupied-origin skipping and restoration, damaged/displaced actors, no snapshot rollback, end-turn clearing and winner/enemy-turn guards.
- [x] Run focused compilation and the affected assertion modules; confirm new expectations fail for the intended behavior.
- [x] Implement minimal unit-referenced history in the model; record confirmed player moves, invalidate on successful actor action, clear per turn, undo the latest currently possible record and restore movement availability. Preserve enemy navigation and collision mechanics.
- [x] Update scenario placement to grass without severing connectivity or spawning units on objectives. Run affected tests green and commit `feat: add reversible player movement`.

### Task 2: Preview rendering and undo control

**Files:** `src/main.ts`, `src/interaction.ts`, `src/interaction.test.ts`, `tests/browser-server.mjs`, new `tests/movement-planning.html`, `src/style.css`.

**Interfaces:** Consume Task 1 undo APIs. Add a read-only `movementPreview(game, selected, destination)` helper returning origin/destination for a valid player move, or null; use existing reachability.

- [x] Add tests for preview validity, player/all-unit types, building cells, acted/moved units and non-mutation. Add a browser scenario checking ghost opacity, full-opacity destination identity, target changes, cancellation, confirmation, undo availability and occupied-origin order.
- [x] Observe intended failures before implementation; compile/run interaction tests using existing TypeScript compiler flags.
- [x] Render ghost and destination using existing unit-group markup and head/facing metadata. Refresh on existing hover/focus interactions, support touch before confirmation, and clear on pan, cancellation, deselection, playback, restart and turn change. Keep preview nodes noninteractive and aria-hidden; announce preview through existing live status.
- [x] Add HUD undo button, bind shared undo model API, refresh state/selection/feedback and disable during playback or when no record can currently be undone. Run affected tests green and commit `feat: preview and undo player moves`.

### Task 3: Quiet board presentation

**Files:** `src/style.css`, `tests/movement-planning.html`, `docs/game-rules.md`.

- [x] Add browser checks for quiet grass/water backgrounds, distinct terrain silhouettes and projected tactical overlays with flat HUD. Preserve existing assertions for unit size, bridge projection and depth ordering.
- [x] Replace noisy ground textures with restrained CSS surfaces; retain existing mountain/forest silhouettes and existing sprites. Keep selection, movement, attack range, targets, danger and overlapping preview signals distinct with borders/patterns as well as color.
- [x] Fit new HUD control at narrow widths without hiding other capabilities. Document the new rules; run browser checks, inspect desktop/narrow/overlap views and commit `style: simplify tactical board ground`.

### Task 4: Verify, review and integrate

**Files:** plan checkboxes, `docs/validation/minimal-board-movement.md`, `docs/screenshots/`.

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Expected: exit 0, no failures or warnings. Run `pnpm test:browser` and open actual scenarios in Google Chrome; the server itself is not a pass.
- [x] Verify `tests/movement-planning.html`, `tests/isometric.html`, `tests/unit-sizing.html`, `tests/unit-facing.html`, `tests/bridge-exits.html`, `tests/map-combat.html`, `tests/combat-preview.html`, `tests/enemy-hover.html`, `tests/ranged-combat.html`, `tests/missions.html`, `tests/battle-feedback.html`, and relevant input checks. Repeat relevant movement/combat scenarios at narrow width and reduced motion.
- [x] Record reported browser results and inspect the authored/random board, preview, occupied building and undo button. Retain screenshots and map every spec requirement to fresh evidence.
- [x] Request fresh whole-branch review; fix material findings with focused regression checks. Record any limitations truthfully.
- [x] Commit final artifacts, integrate latest local main on the feature branch, rerun required checks if integration changes code, then perform authorized local squash merge into main. Verify resulting main with `pnpm test`, `pnpm lint`, `pnpm build`; retain the feature branch and report squash SHA.

## Execution log

- Plan created after reading both workflows, repository rules, code paths and all seven reference images. User already authorized implementation and local squash integration through the implementation workflow.

- Implementation: model committed as `165e38b`; UI, preview, ground CSS and browser scenario implemented together. Chrome movement planning: 10 PASS; full regression validation continues.

- Review fixes committed as `3721dbb`: regression seed 93729 and touch-scroll preview tested RED→GREEN; deployment grass reservation verified across 100,000 seeds. Existing hover and danger assertions preserved.
- Chrome final: 11/11 scenarios in normal and reduced motion; separate audio/feedback 10/10 in both. Desktop and 360×640 screenshots inspected and retained. Full unit suite, lint and build pass on the final feature code.
- Source artwork and animations reused unchanged. No dependencies or remote Git operations added. No deferred review findings. Authorized local squash completed; resulting main passed the full test suite, lint and build.

- Completion audit: original prompt matches the committed spec byte-for-byte; all requirement evidence and four screenshots are linked in `docs/validation/minimal-board-movement.md`. Both Chrome suites pass 11/11 and both audio suites pass 10/10. Resulting main passes test/lint/build; code matches the validated feature branch. No required work remains.
