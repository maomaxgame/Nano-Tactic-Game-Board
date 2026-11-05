# Attack previews implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Implementation is explicitly authorized with planning by the user's request.

**Goal:** Replace duplicate hover summaries with complete on-board damage previews and a visual warning for allied direct-shot interception.

**Architecture:** Reuse `attackForecast` and sequential `enemyAttackPreviews` unchanged. Extract the existing attack-mark presentation so player previews and visible enemy connections share damage labels. Preserve screen-reader consequences and building health inspection while removing visible attack/status panels.

**Tech stack:** TypeScript, Vite, native DOM/SVG/CSS, existing assert-based tests and Chrome browser fixtures. No new dependencies.

**Spec:** `../../../../documents/my_request/request_model.md` (relative to this plan).

**Branch:** `maxime_a/2026_11_05/23h19_feature_attack_previews`

**Base commit:** `2826fce9388398c29b7539cba3f9793a23938545`

## Request and constraints

- Remove floating target/damage and action-status summaries, keeping unit health bars and unrelated controls/information.
- Show predicted damage on all affected allied/enemy units, including existing area and secondary damage, for player previews and visible enemy intents.
- Indicate direct shots intercepted by an ally with an animated yellow trajectory/ally highlight and no warning text.
- Refresh/clear previews on aim, focus, selection, cancellation, panning, playback, restart and match end.
- Preserve combat/turn rules, localization, keyboard and screen-reader access, and reduced-motion behavior. Do not refactor unrelated systems or add dependencies.
- Work in the existing clean checkout on this dedicated branch; no extra worktree is necessary. Use local Git only, then integrate and squash into local `main` according to `readme_flow_implement.md`.

## Assumptions and review focus

- Enemy labels follow the same hovered/focused connections currently displayed; do not show every enemy plan permanently.
- Animation choice: pulse the intercepting ally and color the actual stopping trajectory yellow, using the existing arrow geometry.
- Interception warning applies only when a direct shot stops at an allied unit before its intended target; terrain/building blockers and clear shots must not trigger it.
- Both player and enemy forecasts can be visible on one cell; retain their distinct values and identify enemy attack order.
- A hit followed by collision or drowning must show the full loss for the affected unit while retaining push/destination cues.
- Stacked buildings and units retain separate damage lines; previews must never mutate game state.
- Screen-reader forecast navigation via P/Escape and building hover information must survive removal of visible panels.

## Task 1: Shared forecast marks and interception model

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `src/game.ts` (forecast identity metadata only).

**Interfaces:** Extract `attackPreviewMarks(forecast: AttackForecast, target: Position, unitPositions?: (Position | null)[])` from the existing `attackPreview` mark logic. `attackPreview` retains its existing result and adds `interception: Position | null`.

- [x] Add focused tests for shared enemy area marks (enemy and allied victims, stacked building), full collision/water damage, and interception versus clear/terrain-blocked shots. Assert literal values and non-mutation.
- [x] Run `pnpm test` and confirm new cases fail for the missing presentation behavior.
- [x] Extract existing marks with minimal changes; ensure total primary damage comes from the forecast and preserve destination/collision cues. Derive allied interception from actual impact versus intended target.
- [x] Run `pnpm test`; expected: all test files pass.
- [x] Commit the model and tests with `feat: share attack damage previews`.

## Task 2: Render complete previews and visual warning

**Files:** `src/main.ts`, `src/style.css`, `src/combat-animation.ts`, `src/combat-animation.test.ts`, `tests/enemy-hover.html`, `tests/ranged-combat.html`, `tests/combat-preview.html`, `tests/fixture.html`; add `tests/attack-previews.html` only if the existing pages cannot express all new checks.

**Consumes:** `attackPreviewMarks` and `attackPreview.interception` from Task 1. Existing browser fixtures expose deterministic combat state without adding production test hooks.

- [x] Update browser checks to require no visible attack/status hover panels, on-cell enemy damage, yellow interception ending at the ally, clear-shot cleanup, overlapping forecasts, complete area labels, and preserved P/Escape/building inspection. Retain existing unrelated checks.
- [x] Run these checks in Google Chrome before UI edits; expected: failure on missing new UI behavior.
- [x] Keep attack/status descriptions available to assistive technology outside the visible building hover container. Return matching enemy plans from warning rendering and add their shared damage marks alongside player marks without overlapping labels.
- [x] Add the yellow animated ally/trajectory warning and clear it on every preview render; respect `prefers-reduced-motion`.
- [x] Run `pnpm test`, `pnpm build`, and browser pages `/tests/enemy-hover.html`, `/tests/ranged-combat.html`, `/tests/combat-preview.html`, plus any added page, using `pnpm test:browser` on port 5174. Expected: all pass, no browser errors. No lint script exists.
- [x] Capture screenshots of player area preview, enemy area preview, and friendly interception in `documents/` outside the frontend Git repository.
- [x] Commit with `feat: clarify attack previews and friendly fire`.

## Completion and integration

- [x] Obtain a fresh whole-branch review against the original request; resolve material findings and rerun affected checks.
- [x] Record validation evidence and any plan adjustments here.
- [x] Merge latest local `main` into the plan branch; rerun `pnpm test` and `pnpm build`.
- [x] Squash merge into local `main` with `feat: clarify attack previews`, keep the plan branch, and verify resulting `main` with `pnpm test` and `pnpm build`.
- [x] Report all three implemented behaviors, Chrome screenshots, validation results, limitations, and squash commit SHA.

## Validation record

- Baseline and updated `pnpm test`: 11 test files pass, 0 failures. `pnpm build` passes; no lint script exists.
- Chrome: enemy-hover 8 checks, ranged-combat 7 checks (including 14px cells), combat-preview 8 checks passed. Reduced-motion ranged checks also passed.
- Browser regression reproduced floating enemy panel before UI changes and neighboring label overlap before compact formatting; both now pass. Blast labels use the existing building icon and omit redundant HP text to fit adjacent cells; full accessible descriptions retain HP details.
- Player and enemy previews on the same tile share a badge with separate source labels; current enemy previews survive deselection of a player unit.
- Screenshot presets live only in the existing browser fixture (`preview=player`, `enemy`, `interception`). Captures: `../documents/attack-preview-player.png`, `../documents/attack-preview-enemy.png`, `../documents/attack-preview-interception.png` relative to the frontend root.

## Review corrections

- Independent review identified later enemy damage anchored at future impact cells and overlap at 14px cells. Both were reproduced with failing regressions.
- Sequential enemy previews now carry current unit positions separately from unchanged combat outcomes; shared marks use these origins while impact/push cues retain projected positions.
- A small presentation geometry helper places full-size labels without overlap, keeping them near their cells and drawing connector lines when displaced. It reruns on previews, zoom, scrolling and resize.
- Added pure geometry tests for 14px separation/shared labels, a sequential push-then-shot regression, and an actual Chrome test at 50% zoom in a 320px viewport.

- Follow-up review confirmed origin mapping and requested horizontal packing plus offscreen-anchor cleanup. Added bounds regressions for tall shared labels, hidden/restored offscreen labels, and HUD obstacles. Geometry keeps readable labels clear of mission and control panels.

## Final delivery

- Final Chrome evidence: enemy-hover 8 checks, ranged-combat 7 checks, combat-preview 8 checks; ranged-combat also passes all 7 checks with reduced motion, including the 14px layout check. No fixture errors or unhandled rejections.
- All three screenshots were refreshed from the final UI. Yellow ally highlighting has a static fallback when animations are reduced.
- Latest local main was integrated without conflicts and both required commands passed. The completed branch is squash-merged into local main, with final tests/build rerun there; logs live in `../documents/attack-preview-tests.log` and `../documents/attack-preview-build.log` relative to the frontend root. The branch is retained; no remote operations.
- No lint command is configured. Screen-reader consequences and P/Escape behavior are checked through the DOM and Chrome keyboard fixtures; a real screen-reader session was not run.
