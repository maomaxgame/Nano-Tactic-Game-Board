# Map readability and combat feedback implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Track completed steps with checkboxes.

**Goal:** Add gentle cursor-centered map zoom, graphical health, and readable enemy intentions and attack playback.

**Architecture:** Keep the existing HTML table, SVG overlay, scrolling viewport, and ActionPlayback. Scale the existing tile size relative to its current default, render compact health bars, and use explicit preparation, travel, impact, push/collision, and death stages. Do not introduce a canvas renderer or change the game simulation.

**Tech stack:** TypeScript, Vite, DOM/SVG/CSS, existing assert-based Node tests; no new dependencies.

**Spec:** `../../../../documents/my_request/request_model.md` from this plan's directory (workspace reference); original screenshot `documents/my_request/Capture d’écran 2026-11-05 à 08.57.02.png` from workspace root.

**Branch:** `maxime_a/2026_11_05/09h18_feature_map_combat_readability`

**Base commit:** `5cd68bade4341e924bfc5bb72fa35b28ea90e3c8`

## Original request and scope

Implement all three items in the spec: smooth map zoom between 50% and 200%; remove map identification badges and show graphical health; clarify enemy attack origins, directions, targets, and combat impacts. Preserve sprites, terrain, team identity, controls, gameplay, damage, locked targets, and resolution order. Include verification and review screenshots.

Defaults chosen for implementation: wheel/trackpad zoom centered on pointer; compact health bars; source rings, directional paths, and target brackets; distinguish multiple paths by geometry and dash patterns, with selection emphasis. Keep textual threat details available for accessibility. The current `zoom: 1.5` board appearance defines 100%, not a request to shrink the initial map.

Excluded: game balance changes, new art, new renderer, unrelated UI redesign, remote Git operations, publishing, dependencies. No unresolved gameplay decisions.

## Global constraints

- Zoom minimum 50%, maximum 200%, current default 100%; preserve panning and exact cell interactions.
- Keep health synchronized with actual current/maximum values and the displayed combat stage.
- Remove visible `#<number>` and `E<number>` map badges; retain internal identifiers and resolution order.
- Distinguish enemy threats, selection, movement, and active attacks without relying only on color.
- Respect reduced motion; static cues must still identify source and target.
- Follow repository TypeScript/CSS conventions. Work only in this workspace, using local Git.
- Relevant tests and `pnpm build` must pass. No standalone lint command exists.

## Review focus

- Trackpad deltas and repeated zoom at limits must remain gentle and finite.
- Board centering, viewport resizing, and map resizing must not break anchoring or cell hit testing.
- Adjacent, crossing, and shared-target attacks must connect the correct source and target without numbered circles.
- Health must remain unchanged during preparation/travel, then update during hit and collision stages.
- Restart during playback and reduced motion must not leave stale timers, paths, or health.

### Task 1: Smooth zoom and pointer anchoring

**Files:** `src/panning.ts`, `src/panning.test.ts`, `src/main.ts`.

**Interfaces:** Add `wheelZoom(current: number, delta: number, mode: number, pageHeight: number): number`, returning a target ratio in `[0.5, 2]`. Add `zoomScrollOffset(before, after, x, y): { left: number, top: number }` using viewport-relative board rectangles. Main owns ratio, target, animation frame, and pointer anchor; existing DOM cell buttons continue hit testing.

- [x] Write focused tests for pixel/line/page deltas, bounds, reversibility, and hand-calculated anchor offsets across board origin changes. Run `pnpm test`; expect failure for missing zoom behavior.
- [x] Implement the pure helpers and passive-false wheel listener. Smoothly approach the target with requestAnimationFrame; keep the pointer's board point stable after each layout. Preserve default board scale, panning, and overlays. Settle zoom before drag; cancel pending zoom on match reset; respect reduced motion.
- [x] Run `pnpm test` and `pnpm build`; expect zero failures. Commit `feat: add smooth map zoom`.

### Task 2: Graphical health and clear threats

**Files:** `src/main.ts`, `src/style.css`, `src/combat-animation.ts`, `src/combat-animation.test.ts`.

**Interfaces:** Keep `intentConnections(plans)` returning order, source/target centers, endpoint positions, and SVG path. Replace obsolete numeric-label geometry and its tests with endpoint, finite-path, shared-target, wait/off-map, push, and death checks. Health reads the existing displayed GameCell map and existing maximum-health constants.

- [x] Update geometry tests first: endpoints must sit in their actual source and target cells, remain finite in all eight directions, and keep shared attacks separate. Remove tests specific to deleted number-circle layout. Run `pnpm test`; expect old geometry to fail.
- [x] Render compact health bars for units/buildings, with separate positions for stacked cells and accessible numeric descriptions. Remove map ID badges and number circles. Show source rings, target brackets, directional paths, distinct dash patterns, and selection emphasis. Keep existing sprite art and reduced-motion fallbacks.
- [x] Run `pnpm test` and `pnpm build`; expect zero failures. Commit `feat: clarify map health and enemy threats`.

### Task 3: Causal attack presentation

**Files:** `src/combat-animation.ts`, `src/combat-animation.test.ts`, `src/main.ts`, `src/style.css`.

**Interfaces:** Extend StrikeStage with `aim` and `travel`, both with no damage effects. `strikeSequence(outcome)` must return these before existing hit/push/collision/death stages. `displayedIntents` keeps pre-action warnings while aim/travel are visible, then follows the actual remaining intentions.

- [x] Write tests asserting `aim,travel,hit` precedes existing result stages for both teams, including misses, water, lethal hits, and collateral collisions; preparation and travel apply no effects. Test intent geometry through preparation, hit, push, and death. Run `pnpm test`; expect missing stages to fail.
- [x] Add short preparation/travel durations, source emphasis, a moving attack trace, and clear impact feedback. Update health only in result stages; preserve existing push/death animation and cancellation. Use static traces with reduced motion.
- [x] Run `pnpm test` and `pnpm build`; expect zero failures. Commit `feat: show attack preparation and travel`.

### Task 4: Browser verification, review, and local integration

**Files:** this plan, review screenshots under `docs/review/map-combat/`.

- [x] Start `pnpm dev --host 127.0.0.1`. Inspect real browser rendering and console errors. Check 50%, 100%, 200%, repeated bounds, cursor anchoring, drag, hover/click targeting, keyboard selection, populated health, multiple threats, impact/push/destruction, reduced motion, and restart/resize cleanup. Capture map and combat screenshots. Record actual outcomes and limitations here.
- [x] Run `pnpm test`, `pnpm build`, and `git diff --check`; expect success. Obtain one independent whole-branch review and fix material findings with focused regression checks.
Local integration follows `readme_flow_implement.md` after the validation above: commit evidence and this completed implementation plan; integrate latest local `main`; locally squash merge into `main`; retain the plan branch; rerun tests/build/diff checks; report the squash SHA. No push. The final Git result is recorded in the completion message.

## Validation evidence

- Baseline: `pnpm test` passes, 7 test files, 0 failures.
- Final implementation: `pnpm test` passes all 7 assert-based test files; `pnpm build` passes; `git diff --check` passes. No standalone lint command is configured.
- Chrome integration page `tests/map-combat.html`: 13 checks pass normally; 14 pass with DevTools emulating `prefers-reduced-motion: reduce`, including static attack travel. It verifies exact 50%/200% limits, cursor anchoring, hover/click targeting at 200%, health timing, pushes, building destruction, restart cancellation, map resizing, small viewports, keyboard focus, and absence of application errors.
- One independent whole-branch review found premature HUD health/result announcements. A browser regression check failed with `HUD must not reveal building damage before impact`; after the correction, all browser checks pass. HUD health/counts now use the displayed map and live announcements follow the current stage. No other findings or declined judgments.
- Native Chrome drag and wheel input manually verified. Review captures and reproduction instructions are in `docs/review/map-combat/README.md`.
- Physical trackpad hardware was not tested; pixel, line, and page wheel deltas are covered by the pure input tests. No new dependencies or game simulation changes.
