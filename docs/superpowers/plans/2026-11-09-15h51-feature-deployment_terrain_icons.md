# Deployment Terrain and Unit Icons Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline, with test-driven development and one final independent review. Steps use checkboxes for tracking.

**Goal:** Allow varied, accessible deployment terrain and replace roster phase numbers with compact boot/target icons.

**Architecture:** Extend the existing terrain generator rather than add a generation mode. Filter deployment through the main terrain component, share that result with confirmation, and preserve the existing roster state markup around two inline SVG icons.

**Tech Stack:** TypeScript, CSS, Vite, existing Node tests and HTML browser fixtures; no new dependencies.

**Spec:** `../documents/my_request/request_model.md` (workspace root), plus `../AGENTS.md` and the planning/implementation workflows.

**Branch:** `maxime_a/2026_11_09/15h51_feature_deployment_terrain_icons`

**Base commit:** `2f5494de233dc17febc51df5dbc2b50ff1ec65a1`

## Request and scope

Original request: allow forests, mountains and rivers in the initial player deployment area without trapping units; prohibit mountain/water placement; replace phase numbers 1/2 with a black military boot and red concentric target while retaining completed checks and dimensions.

Cover generation, initial placement, preview/highlights, repositioning, confirmation, roster states, accessibility and responsive presentation. Exclude combat-rule changes, map-art changes, new dependencies, extra settings and unrelated cleanup.

## Global constraints

- Work only inside the nano-tactic-board-game workspace; use local Git only.
- Preserve the deployment boundary `column < Math.ceil(columns / 4)`.
- Preserve 2D isometric map projection and flat screen-aligned HUD.
- Preserve bridges, protected objectives, complete armies, controls, PV, counters, effects and accessible status information.
- Preserve current panel/card/status-slot dimensions; retain per-phase checks and the global completed check.
- Run `pnpm test`, `pnpm lint`, `pnpm build`; open affected HTML fixtures in Google Chrome and read their results.
- Commit this plan, implement on this branch, integrate latest local main, squash merge locally after verification, keep the branch.

## Assumptions and decisions

- Terrain types must be possible in deployment, not mandatory on every map. Keep two grass columns as a generation reserve for nearby objectives; forests, mountains and river may enter the other deployment columns.
- An isolated pocket is invalid even if it straddles the deployment boundary: valid terrain belongs to the largest traversable component extending into combat territory.
- Connectivity ignores temporary unit occupation. Actual destinations still reject enemies; allied buildings remain traversable according to existing player rules.
- Black boot gets a light outline for contrast on the current dark panel. Icons fit the existing 12px status line and 28px slots.
- No blocking decisions remain. The explicit implementation request authorizes continuing after the plan commit and the final local squash merge.

## Review focus

- A river spanning the narrow deployment area must retain capacity and approaches to all three objectives (Task 1 seeded/constant-random checks).
- An isolated pocket across the deployment boundary must not masquerade as combat access (Task 1 fixture).
- Enemy or allied occupation must not change permanent terrain connectivity, while enemy destinations remain forbidden (Task 1 fixture).
- Confirmation must reject a manually isolated deployed ally without mutating the game (Task 1 fixture).
- Status icons must not enlarge mobile cards or hide PV, ammunition, phase checks or accessible labels (Task 2 browser checks).

## Task 1: Varied terrain and safe deployment

**Files:** Modify `src/map.ts`, `src/game.ts`, `src/scenario.test.ts`, `src/deployment.test.ts`, `tests/deployment.html`, and the tactical-flow fixture in `tests/browser-server.mjs`.

**Interfaces:** Keep `createScenario(...)`, `deploymentCells(game): Position[]`, `deployUnit(...)` and `canStartBattle(game): boolean` unchanged. Existing preview/highlight callers in `src/main.ts` consume the filtered cells without a second rule set.

- [x] Add regression tests for forest/bridge placement, water/mountain/island rejection, boundary-straddling pockets, occupation, swaps and confirmation. Extend seeded scenario checks to prove all requested terrain types can enter deployment, all selectable cells reach combat, full-army capacity and objective access at supported sizes.
- [x] Run `pnpm test`; expect new isolated-placement/terrain-variety assertions to fail against the baseline implementation.
- [x] Relax river/patch bounds while retaining coherent terrain, crossings and sufficient reserved grass. In `deploymentCells`, find the largest traversable terrain component extending outside deployment, preserve row-major results and destination rules. Make confirmation validate against those cells.
- [x] Extend the existing tactical-flow fixture with forest, bridge and isolated terrain away from its existing interaction coordinates. Verify highlights, pointer/keyboard previews, invalid clicks, valid placement/repositioning and confirmation through `tests/deployment.html`.
- [x] Run `pnpm test` and open `http://127.0.0.1:5174/tests/deployment.html` in Chrome. Expected: no failures; every existing behavior assertion retained.
- [x] Commit `feat: allow varied accessible deployment terrain`.

## Task 2: Compact phase icons

**Files:** Modify `src/main.ts`, `src/style.css`, `tests/tactical-readability.html`, `tests/hud-clarity.html`; use `tests/medic.html` and `tests/poison-display.html` as counter/effect regressions.

**Interfaces:** Preserve `data-movement`, `data-action`, ready/used state values, `aria-label`, `title`, roster selection and `.roster-complete`.

- [x] Add browser checks rejecting visible phase numbers, checking both icon bounds and states, tooltips/accessible labels, existing card/panel/status-slot dimensions and responsive containment.
- [x] Open readability checks in Chrome before changing production markup. Expected: fail because phase numbers remain visible and icons are absent.
- [x] Replace only the two phase glyphs/numbers with inline boot/target SVGs, preserve used checks, and size them inside existing slots without changing panel/card rules.
- [x] Open `tactical-readability.html`, `hud-clarity.html`, `medic.html`, `poison-display.html`, `tactical-flow.html`, `isometric.html` and `terrain-edges.html` in Chrome. Expected: passed results and no visual overflow on desktop/mobile; inspect real gameplay too.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Expected: zero failures (existing optional audio signal test may remain skipped).
- [x] Commit `feat: replace roster phase numbers with icons`.

## Completion and integration

- [x] Review the whole branch against this spec; fix material findings with focused regression tests.
- [x] Record exact validation results here, including the pre-existing optional skip.
**Integration protocol:** Merge latest local `main` into this branch, rerun required checks if integration changes the code, then squash into `main` as `feat: improve deployment terrain and unit icons`.
**Post-merge gate:** Verify `main` with `pnpm test`, `pnpm lint`, `pnpm build`; verify browser results against the final code. Report plan path, branch, implementation and squash SHAs, and remaining limitations.

## Baseline

- Clean local `main` at the recorded base; no unrelated changes in the front-end repository.
- `pnpm test`: 42 passed, 0 failed, 1 pre-existing optional decoded-audio signal check skipped.
- `pnpm lint` and `pnpm build`: passed.
- Chrome: `tactical-readability.html` passed all 5 report groups; deployment scenario opened for its baseline run.

## Implementation evidence

- Seed 9 exposed an objective-placement failure with a one-column riverbank: nearby unoccupied grass cells were articulation points. Reserving two grass columns preserves approaches while still allowing every requested terrain inside deployment.

- Task 1: full suite 42 passed / 0 failed / 1 existing optional skip; Chrome deployment 7/7 groups; 3,270 additional seeded generation cases across 10×12, 11×13, 10×100, 100×12 and 100×100 passed.

- Task 2: test 42 passed / 0 failed / 1 existing optional skip; lint/build passed. Chrome full suite: 22/22 scenarios passed with normal motion, including deployment, responsive HUD, readability, Medic, poison, tactical flow, isometric projection, terrain edges and missions.
- Dimensions verified against the pre-change Chrome baseline: desktop cards 58px, mobile cards 56px, status slots 28×12px and icons 12×12px; panel widths unchanged at 1260×820, 390×844, 960×480 and 320×640. Boot/target contrast and checks inspected in the rendered game.
- Independent whole-branch review: no critical, important or minor findings; reviewer additionally generated 20,000 seeded 10×12 maps without exceptions.
