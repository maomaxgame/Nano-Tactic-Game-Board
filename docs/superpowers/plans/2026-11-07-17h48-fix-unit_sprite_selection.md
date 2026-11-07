# Unit Sprite Selection Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan in the current workspace. Track the steps below and verify the browser regression before and after the fix.

**Goal:** Clicking a selectable unit's visible head or body reaches that unit's existing tile button, including while an enemy targets it.

**Architecture:** Restore pointer targeting on real upright unit sprites and let events bubble through the existing tile button and delegated handlers. Identify originating controls from the event's composed path so rendering cannot misclassify a detached child as background. Keep terrain, tactical overlays, and movement preview copies passive. Reuse the current fixtures; do not change game rules or introduce another input system.

**Tech Stack:** TypeScript, CSS, Vite, existing Node and Google Chrome browser checks. No new dependencies.

**Branch:** `maxime_a/2026_11_07/17h48_fix_unit_sprite_selection`

**Base commit:** `726193bb44f73edd9da5977675a4456dd30f676a`

**Spec:** `../documents/my_request/request_model.md` relative to the front-end repository. Screenshot: `../documents/my_request/Capture d’écran 2026-11-07 à 17.30.48.png`.

## Original request and evidence

The player reports difficulty selecting a friendly unit while an enemy targets it: the top can work while its body does not, and failed attempts play the cancellation sound. Expected: clicking its visible body selects it whenever existing rules permit selection, with no false cancellation.

Initial code inspection and Chrome diagnostics show that `.tile-content` and `.unit-group` use `pointer-events: none`; real sprites inherit it. Opaque sprite points can hit neighboring ground buttons or bare `.tile` borders. The background-click handler deselects the current unit and plays `back` for a bare border. This occurs with and without enemy targeting. Center-only ground-diamond tests and direct `.click()` tests do not cover these upright sprite pixels.

Baseline on the base commit: `pnpm test` passes (35 Node test entries), `pnpm lint` passes, `pnpm build` passes, and `/tests/isometric.html` reports 11 passing checks in Google Chrome. Existing tests include many assertions inside each Node entry.

## Global constraints

- Work only inside the existing nano-tactic-board-game workspace. Its front-end checkout is clean; use the requested branch in place. No unrelated changes or remote Git operations.
- Preserve the 2D isometric map, flat HUD, artwork, accessible buttons, keyboard navigation, cancellation, attacks, movement, and zoom/panning.
- Preserve existing test assertions. Extend browser coverage using real coordinate hit testing, not direct sprite-target dispatch that bypasses hit testing.
- Commit this plan first; implement on its recorded branch. Once checks pass, follow `readme_flow_implement.md`: integrate latest local main, squash merge locally, and verify main. Keep the task branch.

## Scope and files

- Modify `src/style.css`: real unit sprite hit targeting, with explicit exclusions for cloned movement previews and in-flight representations if necessary.
- Add `tests/unit-selection.html`: a focused browser regression reusing `/tests/fixture.html?fixture=unit-sizing` and the existing fixture game/sound observations.
- Modify `tests/browser-checks.html`: include the new regression in the existing browser suite.
- Modify `src/main.ts`: preserve the original control identity in the app background-click handler using `event.composedPath()`. `renderCell`, table `pointerover`/`pointerout`/`click`, and panning capture remain the existing call path.
- Existing checks: `tests/isometric.html`, `tests/movement-planning.html`, `tests/map-combat.html`, `tests/enemy-hover.html`, `tests/browser-checks.html`, and `src/interaction.test.ts` cover projection, previews, movement/attacks, cancellation, and game rules.
- Record final evidence in this plan. No asset changes, new selection rules, audio changes, interface redesign, dependency, or deployment.

## Review focus

- A visible targeted unit body on a tile border must select its own unit and must not play `back`.
- Untargeted units and all four friendly unit types must support visible head/body selection; enemy sprites must still support inspection and attacks.
- Transparent sprite margins, ground diamonds, bridges, and adjacent units must remain usable; avoid a hit area that hijacks exposed ground.
- Movement preview clones and in-flight sprites must remain passive, including when hovering their destination.
- Keyboard selection/cancellation and mouse drag-versus-click behavior must remain intact at 50%, 100%, and 200% zoom.

## Task 1: Restore real unit sprite selection

**Files:** `src/main.ts`, `src/style.css`, `tests/unit-selection.html`, this plan.

**Interfaces:** Consume existing `.tile-unit` inside its `.tile-button`, `fixtureGame`, `fixtureSounds`, and fixture readiness. Produce no new production API; existing delegated events receive the correct tile.

- [x] Add a browser regression that samples hand-checked opaque head/body points. Use `document.elementFromPoint` at the real sprite coordinates and assert the owning button, actual selection/inspection, and absence of false `back` cues. Cover a targeted Cutter border point and a Rifle body point that currently hit the wrong element; compare targeting enabled/disabled and all four unit types.
- [x] Open `/tests/unit-selection.html` in Google Chrome and record the expected failing assertion before editing production code.
- [x] Make the smallest CSS change enabling real sprite hits, explicitly preserving passive movement preview clones. Refine the hit area only if browser evidence shows it covers exposed ground or another unit. Keep the existing button/event delegation and rendering order.
- [x] Rerun the new browser regression. Check transparent margins, target indicators, a neighboring enemy, real movement and attack, right-click/Escape cancellation, and zoom/pan without weakening existing assertions.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Run `pnpm test:browser` and open the affected scenarios listed above in Google Chrome; inspect their final PASS/FAIL output and visually inspect the targeted unit.

**Integration after Task 1:** Review the full diff, record evidence, commit the implementation, integrate latest local `main`, squash merge into `main`, then rerun required checks on `main`. Keep the plan branch and report the final squash commit.

**Validation commands:** All package commands run from `nano-tactic-game-board-front/`. `pnpm test:browser` serves fixtures at `http://127.0.0.1:5174`; the live server alone does not prove browser checks passed.

**Expected:** All three package gates exit 0; every affected Chrome scenario reports PASS. Both the visible center/body and top of a selectable unit resolve to its own existing button with and without enemy targeting. Valid selection adds no `back` sound, while explicit cancellation still does. Movement/attack state, accessibility, isometric projection, and passive previews remain intact.

## Assumptions and decisions

- Selection toggling on an already selected unit remains intentional existing behavior; regression cases start with another unit selected or no selection.
- The reported "cancel" sound corresponds to the existing `back` cue. Preserve this cue for explicit cancellation rather than changing sound routing.
- The screenshot does not provide a replayable saved game. Reuse deterministic fixtures to reproduce the same wrong-hit path; the root cause is geometric, not an assumed enemy AI failure.
- No unresolved requirement blocks implementation. If hit-area overlap is observed, constrain the invisible hit region while preserving the artwork.

## Validation record

- Before implementation: 35/35 Node entries, lint, build, and 11/11 isometric browser checks pass.
- Chrome diagnostic: 30 sampled opaque sprite points resolve to another tile or a bare border; targeted Cutter at zero-based `8,1`, source-art point `90,70`, resolves to `.tile` instead of its button.
- Additional root cause confirmed on unmodified production code: clicking the targeted Pusher's bridge center after hover reports `FAIL: targeted bridge center must keep its unit selected after rendering; target connected=false, sounds=back`. Rendering replaces the clicked bridge child before the bubbling app handler calls `target.closest(...)`, so the handler mistakes a valid control click for background. Extend the same regression and fix this handler using the original event path.
- The first rectangular hit region failed the unchanged isometric corner/edge assertion: an empty alpha pixel at atlas `65,70` intercepted corner `0,0`, and a nearly transparent pixel at `115,79` intercepted an interior edge. Rounded upper corners preserve those exposed ground hits while the new head/body selection regression remains green. Existing assertions were not changed.
- Independent review found the rounded region excluded opaque Cutter helmet pixel `110,52`. Verified in Chrome as `got board`, then added the exact pixel to the regression with the first idle pose fixed inside the test only. The final invisible polygon follows helmet and shoulders using the same vertical metadata; the 9 grouped selection checks pass, including that helmet point.
- Native Chrome verification at 50%, 100%, and 200%: real pointer down/up/click events select the targeted Cutter, dragging from its sprite pans without moving the unit or cancelling selection, and clicking its enemy commits damage `12 -> 8` and push `2,1 -> 2,0`. Each run retains zero `back` cues until an explicit cancellation.
- Native bridge verification: clicking the targeted Pusher's shield selects `3,6` with zero `back` cues and zero runtime errors. Escape deselects and plays `back`; Enter selects it again without adding another cancellation cue.
- Final branch verification after the helmet adjustment and integration of local main: `pnpm test` passes 35/35 Node entries; `pnpm lint`, `pnpm build`, and `git diff --check` pass. Chrome `/tests/browser-checks.html` reports `PASS — 13/13 browser scenarios (normal motion)`, including the new selection 9, isometric 11, movement planning 10, map/combat 13, enemy hover 8, and mission checks. No existing behavior assertions were changed or removed.
- Independent review: one important helmet hit-area finding, reproduced RED and fixed GREEN; no deferred minor findings. Native pointer capture/dragging, attacks at all three zoom limits/default, and bridge keyboard controls were subsequently verified as described above.
- Limitation: no saved state of the exact screenshot was supplied; the same bridge-child cancellation and visible-sprite wrong-hit paths were reproduced in deterministic existing fixtures. No remote deployment was requested.
