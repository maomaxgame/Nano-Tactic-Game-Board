# Sequential Deployment Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Let players deploy their complete generated army one unit at a time, swap and reposition units, then explicitly confirm before the existing enemy opening.

**Architecture:** Extend the existing deployment phase in `game.ts` with a pending-unit queue. Reuse `deployUnit`, the roster, selected card, isometric board sprites, input handlers and confirmation panel. Keep ordinary `createGame` combat fixtures compatible through its existing deployment flag.

**Tech Stack:** TypeScript, Vite, native DOM/CSS, existing assertion tests and Google Chrome HTML scenarios. No new dependency.

**Spec:** `../../../../documents/my_request/request_model.md` (relative to this plan directory; original French request and screenshots outside the frontend repository).

**Branch:** `maxime_a/2026_11_08/22h52_feature_sequential_deployment`

**Base commit:** `19b91ab42f4d6083d35f9fcef7588ab3abdda629`

## Scope and decisions

Original request: deploy allies one by one in the starting area with left click, exchange with an already deployed ally, allow repositioning, and require all units before battle. Confirmed exchange: pending A replaces deployed B; B becomes the next unit to place.

Keep the existing left `ceil(columns / 4)` area, generated army, team traversal rules (including bridges and protected buildings), enemy-first opening, round clocks, audio, reduced motion, settings, restart, keyboard/touch controls and flat HUD. Pending units follow the existing roster order by unit type, with stable ordering for duplicate types. Before the queue is empty, clicks place/exchange the current pending unit; afterward, clicks select and reposition/swap deployed units. No new artwork, map mode, combat rule, balance change or generation algorithm.

## Baseline and affected capabilities

- `pnpm test`: pass, 39 Node subtests passed, one existing opt-in sound signal check skipped; all compiled assertion modules passed.
- `pnpm lint` and `pnpm build`: pass.
- Chrome `tests/tactical-flow.html`: first six reports passed; existing final keyboard-A check failed. Reproduce and inspect input/selection state during task 2; preserve its assertions.
- Existing engine coverage: `src/tactical-flow.test.ts` locks combat during deployment, checks free repositioning and enemy opening/round clocks. Adapt setup to explicitly deploy fixtures before those assertions.
- Existing browser coverage: `tests/tactical-flow.html` covers roster selection, invalid placement feedback, repeated repositioning, mobile layout, aiming, actions, restart and opening cancellation. Add sequential-placement checks without weakening these capabilities. `tests/browser-checks.html` runs the wider presentation suite.

## Global Constraints

- Work only within this nano-tactic-board-game workspace; local Git only.
- Use Node.js `^20.19.0` or `>=22.12.0` and pnpm 10.20.0.
- Playable map stays 2D isometric; HUD and panels remain screen-aligned.
- Preserve functionality, information, controls, accessibility, settings and feedback.
- Use Google Chrome for browser verification. Follow TDD for changed behavior.
- Finish with the authorized local squash merge into `main`; retain the feature branch.

## Review Focus

- Empty board with all allies pending must not count as defeat; incomplete deployment cannot confirm.
- Exchanges must preserve object identities, duplicate-type units, health and action flags.
- Invalid terrain, enemies, off-map inputs and reverse swap destinations must not partially mutate state.
- Hover/focus preview must stay read-only, distinguish placement/swap/invalid and clear on drag, selection or phase changes.
- Restart/new size during deployment or opening must recreate the reserve and cancel stale playback.

### Task 1: Sequential deployment engine

**Files:** Modify `src/game.ts`, `src/tactical-flow.test.ts`; create `src/deployment.test.ts`; modify the test module list in `package.json`.

**Interfaces:** Add `Game.pendingDeployment: GameUnit[]`; extend `deployUnit(game: Game, from: Position | null, to: Position): boolean` (`null` means current pending unit); add `canStartBattle(game: Game): boolean`. Keep `deploymentCells(game)` for traversable destinations, including allies that can be exchanged.

- [x] Write failing engine tests for an initially empty allied board, unchanged source map, full reserve without defeat, incomplete confirmation, sequential placement, pending/deployed swaps with stable identity, deployed/deployed swaps, invalid inputs without mutation, duplicates, complete-but-editable placement and fresh restart.
- [x] Run the existing TypeScript test compiler on `src/deployment.test.ts` and `node --test .test-dist/deployment.test.js`; inspect the seven expected failures before implementation.
- [x] Extract allies into the queue only for explicit deployment; include pending allies in defeat detection; implement atomic placement/exchanges and shared confirmation validation. Preserve forecast updates and enemy opening.
- [x] Adapt existing tactical fixture setup to deploy its authored units via the real API; replace the old occupied-cell rejection with swap assertions, retaining terrain/boundary/combat assertions.
- [x] Run `pnpm test` (all checks pass), then commit `feat: add sequential unit deployment`.

### Task 2: Deployment controls, preview and browser checks

**Files:** Modify `src/main.ts`, `src/style.css`, `tests/tactical-flow.html`; create `tests/deployment.html`; modify `tests/browser-checks.html`.

**Interfaces:** Consume `pendingDeployment`, `deployUnit(null, target)` and `canStartBattle` from task 1. Use existing hover/focus and input paths for read-only map preview. Extend roster rendering to include pending units and their placement status.

- [x] Write a failing browser scenario asserting reserve/active unit/count, disabled confirmation, valid/invalid/swap previews, read-only hover/focus, one-by-one placement, pending swap, deployed reposition/swap, keyboard/touch input, explicit start and fresh restart/new-size state.
- [x] Run this scenario in Google Chrome and confirm it fails before UI implementation.
- [x] Render current pending unit in the selected card and all units in the roster; show remaining count and reason confirmation is disabled. Reuse existing sprite artwork for an isometric translucent preview and projected destination markers; provide readable status for keyboard users.
- [x] Route clicks through pending placement or deployed repositioning as appropriate; preserve failure feedback, roster selection after placement, keyboard cancellation, touch controls and enemy-first opening.
- [x] Adapt the existing tactical browser scenario to explicitly place its initial/restarted army before existing combat checks. Investigate its baseline keyboard failure with state evidence; correct only a demonstrated fixture/input issue.
- [x] Run `pnpm lint`, `pnpm build`, then Chrome `tests/deployment.html`, `tests/tactical-flow.html`, `tests/browser-checks.html`. Inspect desktop and 360 × 568 presentation and save screenshots under `docs/screenshots/`.
- [x] Commit `feat: add deployment placement controls` after checks pass.

### Task 3: Review, integration and completion proof

**Files:** Update this plan with evidence; code/tests only for demonstrated defects.

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; require zero failures. Browser scenarios must report passed, not merely load.
- [x] Obtain one fresh whole-branch review against the spec and review focus; address important findings with focused RED→GREEN checks and rerun affected validation.
- [x] Record results and screenshot paths here; commit any fixes and completion evidence.
- [x] Merge latest local `main` into the plan branch; rerun required checks after any integration changes.
- [x] Squash merge into local `main` with `feat: add sequential unit deployment`. Retain the plan branch. Rerun test/lint/build and affected Chrome checks on resulting `main`.
- [x] Verify each of the seven spec criteria against engine tests, browser results and screenshots. Report final commit, validation and any remaining limitations.

## Completion evidence

- Engine RED: seven focused deployment checks failed because the reserve API was absent; after implementation all seven and the existing eight tactical-flow checks passed.
- Full `pnpm test` after final UI fixes: 41 Node subtests, 40 passed, zero failed, one pre-existing opt-in decoded-sound check skipped. All compiled assertion modules passed.
- `pnpm lint`: passed. `pnpm build`: passed. Node v26.0.0 and pnpm 10.20.0 satisfy the project requirements.
- Google Chrome: `tests/deployment.html` reports 5 groups passed, `tests/tactical-flow.html` reports 7 groups passed, and `tests/browser-checks.html` reports **PASS — 18/18 browser scenarios (normal motion)**.
- Native Chrome keyboard check at 360 × 568: Left then Enter placed Cutter on row 3, column 2 and advanced to Rifle with three pending units.
- Fresh independent review found one important narrow-screen feedback overlap. A browser assertion reproduced it, then passed after feedback moved into normal flow inside the deployment panel. Visual QA also caught the long confirmation label overflowing mobile width; a separate assertion failed before `max-width: 100%; white-space: normal` fixed it. No deferred findings or unresolved decisions remain.
- Captures inspected: `docs/screenshots/sequential-deployment/desktop-swap.png` and `docs/screenshots/sequential-deployment/mobile-invalid.png`. Both retain the isometric board and flat interface; the mobile capture includes readable failure feedback and a fully visible confirmation button.
- Latest local `main` was still the recorded base and integrated without conflicts. The authorized squash retains the feature branch. Resulting-main test/lint/build and the two affected Chrome scenarios are rerun as the final gate; their outcomes and the squash SHA are reported in the final response.

| Spec criterion | Evidence |
| --- | --- |
| 1. Complete army, sequential placement, no loss/duplication | `src/deployment.test.ts`: reserve/order, sequential placement, repeated pending exchange and duplicate-type identities; Chrome deployment groups 1 and 3. |
| 2. Invalid cells refuse without mutation | Engine atomic invalid terrain/enemy/bounds checks; Chrome valid/invalid hover and visible invalid-click feedback. |
| 3. Pending A replaces B and B becomes next | Engine repeated even/odd identity-preserving exchanges; Chrome pending swap assertions. |
| 4. Free repositioning/swaps before confirmation | Engine deployed swaps and unchanged health/action/history checks; Chrome complete-but-editable layout and mobile controls. |
| 5. Incomplete deployment cannot confirm; full army still editable | Shared `canStartBattle` guard, sequential readiness assertions and disabled/explicit confirmation browser checks. |
| 6. Exactly one start with confirmed layout, fresh new game | Engine one-shot start, opening forecast/round tests, fresh reserve tests; Chrome restart/custom size and tactical stale-opening cancellation checks. |
| 7. Existing controls/info and isometric presentation | 18 Chrome scenarios, actual keyboard placement, 360 × 568 overlap/overflow checks and both inspected screenshots. |
