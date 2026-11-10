# Unlimited Building Defense Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement the following tasks inline, with TDD and a final independent review.

**Goal:** Apply the three confirmed difficulty levels to `defend-building-unlimited`, keeping unlimited turns, no reinforcements and defeat priority.

**Architecture:** Extend the existing objective configuration and building-defense picker. Reuse `configureObjective`, its initial enemy placement, `updateResult`, the stored target maximum and the existing HUD and health bars. Do not alter timed-defense values, wave calendars, combat or artwork.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, oxlint, existing assert-based tests and Google Chrome HTML scenarios.

**Spec:** `../documents/my_request/request_model.md` (confirmed integer draws, inclusive bounds and defeat priority).

**Branch:** `maxime_a/2026_11_10/17h22_feature_unlimited_building_defense`

**Base commit:** `8a0bb37cfe3a745d24726cc5da799711def8f4d8`

## Original request and scope

Read `../readme_flow_plan.md`, then plan and implement the requests in the spec. Work only inside the nano-tactic-board-game workspace. Follow `../readme_flow_implement.md`, including local plan commit, implementation commit, integration of latest local main and validated local squash merge.

| Difficulty | Initial target HP | Initial enemies |
| --- | --- | --- |
| 1 — Facile | 10 | 3–5 |
| 2 — Moyen | 6–8 | 4–6 |
| 3 — Difficile | 4–6 | 6–8 |

Initial values are drawn once per generated game, as inclusive integers using the existing injected random function. Victory requires enemy elimination with a surviving target and allied unit. Target destruction or complete allied loss wins over enemy elimination in the same resolution.

No unresolved product decisions. Keep existing French difficulty labels and random enemy type pool (ordinary roles 0–4). Preserve allied units, spawn placement rules, all other objectives, controls, accessibility, isometric board and flat HUD. No new dependencies, artwork, modes, visual redesign or deployment.

## Global constraints

- Use local Git only and preserve unrelated work; initial checkout is clean on local main.
- Work on the named branch in the existing workspace; additional worktree is unnecessary for this clean checkout.
- TypeScript: two spaces, single quotes, no statement semicolons.
- Node.js `^20.19.0` or `>=22.12.0`; pnpm 10.20.0.
- Run `pnpm test`, `pnpm lint`, `pnpm build` and actually inspect affected HTML scenarios in Google Chrome.
- Preserve existing test assertions; adapt fixtures that need a quiet army after the newly required initial spawning.

## Baseline

- `pnpm test`: 45 passed, 0 failed, 1 existing optional decoded-audio test skipped.
- `pnpm lint` and `pnpm build`: establish successful exit codes before source edits.
- Google Chrome `/tests/difficulty.html`: 7 controls passed.
- Existing defeat order, unlimited turn limit and no-wave scheduling already match the spec; test them without rewriting these paths.

## Review Focus

- RNG lower/upper and intermediate values: integer HP and enemy counts remain inside the exact specified ranges.
- Generated terrain and deployment: up to eight ordinary enemies never replace allies or the protected target.
- Simultaneous deaths: target destruction or last allied loss remains defeat even when the last enemy dies.
- Restart, resize and canceled difficulty drafts: preserve the running mission's level and draw fresh parameters only when generating a game.
- Shared picker and health presentation: timed defense retains its values; unlimited difficulty, HP denominator, hover, health bar and accessible labels agree after damage and on narrow screens.

## Task 1: Configure and prove unlimited defense difficulties

**Files:** `src/objectives.ts`, `src/game.ts`, `src/difficulty.test.ts`, `src/objectives.test.ts`.
**Interfaces:** Keep `createGame(map, random, deployment, objective, difficulty)` unchanged. Add `UNLIMITED_BUILDING_DEFENSE_DIFFICULTIES` beside the timed table; store `mission.difficulty` and `mission.targetBuildingMaxHealth` as today.

- [x] Add deterministic tests for difficulty bounds: (1, 0) => 10 HP/3 enemies; (1, .99999) => 10/5; (2, 0) => 6/4; (2, .99999) => 8/6; (3, 0) => 4/6; (3, .99999) => 6/8. Cover intermediate draws, type health/darts, source immutability, legal deployment exclusion and default Easy.
- [x] Cover no reroll, no deadline/no wave beyond 25 rounds, target/allied/simultaneous loss, final-enemy victory, HUD current/maximum HP and all three levels on generated terrain.
- [x] Update the existing "other objectives ignore difficulty" set only to exclude the newly difficulty-aware objective. Preserve old quiet-arena assertions by explicitly isolating the army in legacy timing/visibility fixtures.
- [x] Compile focused tests: `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/difficulty.test.ts src/objectives.test.ts`.
- [x] Run `node --test .test-dist/difficulty.test.js .test-dist/objectives.test.js`; observe new parameter tests fail for the expected missing behavior.
- [x] Add the three unlimited rows and extend only initial difficulty/HP/enemy configuration; retain null turn limit and existing result/scheduling order.
- [x] Rerun focused tests and full `pnpm test`; commit the tested engine changes.

## Task 2: Expose difficulty through the existing picker and verify presentation

**Files:** `src/main.ts`, `src/objectives.ts`, `tests/difficulty.html`; adapt affected browser fixtures only where required, particularly `tests/objective-visibility.html` and `tests/objectives.html`.
**Interfaces:** Consume Task 1's table. Reuse `pickerDifficulty`, `selectedDifficulty`, `selectObjective`, `missionText`, `missionObjective` and the existing target maximum presentation. No new public interface.

- [x] Extend the browser difficulty scenario with unlimited Easy/Medium/Hard selection, keyboard/focus, border color, exact range descriptions, launch counts/HP, no countdown, damaged HP/max/hover/bar, restart, canceled draft, resize and narrow isometric view.
- [x] Open `http://127.0.0.1:5174/tests/difficulty.html` in Google Chrome; observe the new unlimited selection assertion fail before UI implementation.
- [x] Enable the same existing cycle and difficulty badge for both building-defense cards. Describe unlimited HP/enemy ranges with no turn deadline or reinforcements; leave timed card rules intact.
- [x] Verify passing results in Google Chrome for `/tests/difficulty.html`, `/tests/objectives.html`, `/tests/objective-visibility.html` and `/tests/menu-flow.html`; inspect the visual result.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` and `git diff --check`. Commit implementation and mark plan tasks complete.

## Integration and completion

- [x] Obtain one fresh independent review of the full branch against the spec; fix material findings with focused failing tests.
- [ ] Merge latest local `main` into the plan branch, preserving its changes; rerun required checks.
- [ ] Switch to clean local `main`, squash the plan branch and commit `feat: add unlimited building defense difficulties`.
- [ ] Verify resulting main with `pnpm test`, `pnpm lint`, `pnpm build` and the affected Chrome scenarios if integration changes their code. Keep the plan branch.
- [ ] Report plan path, branch, plan commit, squash commit, actual checks and any remaining limitations.

## Validation record

- Engine tests: new default, range, persistent-HP and generated-map assertions failed before implementation; focused tests then passed.
- Full suite after Tasks 1 and 2: 45 passed, 0 failed, 1 pre-existing optional decoded-audio test skipped.
- Lint and production build passed.
- Google Chrome: difficulty 13 controls, objectives 19, objective visibility 5, menu flow 8; all passed. Inspected the unlimited Hard card at 360 px.
- Independent review: corrected resize-dialog help to cover both building-defense modes. No combat or scheduling changes were required. Removed the plan's extra trailing blank line.
