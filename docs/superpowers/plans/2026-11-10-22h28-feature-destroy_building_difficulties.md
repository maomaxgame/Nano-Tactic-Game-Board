# Destroy-building difficulties implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Implementation and local squash integration are explicitly requested.

**Goal:** Apply three difficulty levels to `destroy-building`, including initial armies, recurring reinforcements, target health and all player-facing information.

**Architecture:** Extend the existing objective difficulty tables and existing mission configuration, wave scheduler and picker. Keep result resolution, secondary objectives, placement and combat unchanged.

**Tech Stack:** TypeScript, Vite, existing assertion-based tests and HTML browser fixtures. No new dependencies.

**Spec:** `../documents/my_request/request_model.md` relative to the front-end repository. The request is reproduced below because that file lives outside Git.

**Branch:** `maxime_a/2026_11_10/22h28_feature_destroy_building_difficulties`

**Base commit:** `4ddf3600b9ddb4e863ab99c383972f7e611807df`

## Request and acceptance criteria

| Difficulty | Target PV | Starting enemies | Enemies per wave | Arrivals | Warnings |
| --- | --- | --- | --- | --- | --- |
| 1, Facile | 10 | 3–5 | 2–3 | 5, 10, 15, 20… | 4, 9, 14, 19… |
| 2, Moyen | 15 | 4–6 | 3–4 | 4, 8, 12, 16, 20… | 3, 7, 11, 15, 19… |
| 3, Difficile | 20 | 5–7 | 4–5 | 4, 8, 12, 16, 20… | 3, 7, 11, 15, 19… |

- All ranges are inclusive. Draw ordinary enemy types independently with the existing RNG; duplicates remain possible.
- Place one red enemy target in the enemy zone, initially at its full difficulty-dependent maximum PV.
- Destroying the target wins despite surviving enemies. Eliminating enemies alone does not win or cancel future waves.
- Losing all allied units defeats the mission. Keep existing defeat precedence if both terminal conditions apply.
- No turn limit; repeat waves beyond turn 20. Announce each wave one player turn before its arrival and preserve its announced cells/types until arrival.
- Stop all pending announcements and arrivals after either result, including defeat during blocked arrivals.
- Exclude the target from secondary building counts both alive and destroyed; other buildings remain counted.
- Picker, mission description, difficulty label, target HUD, accessible labels, health bars and wave countdowns must match the selected level.
- Restart restores that mission's difficulty. Changing objective/difficulty must not reuse the previous mission's target maximum or calendar.
- Preserve controls, accessibility, flat HUD and isometric map; preserve all other objective behavior.

## Global constraints

- Work only in this workspace and use local Git only. Preserve unrelated work and retain the plan branch.
- Follow repository instructions; use Google Chrome for browser verification.
- Node.js `^20.19.0` or `>=22.12.0`; pnpm `10.20.0`. Use installed dependencies.
- Use two-space indentation, single-quoted TypeScript strings and no statement semicolons.
- No new artwork, map mode, combat rules, allied-unit balance or unrelated refactoring.
- Extend existing tests without removing or weakening their behavior assertions.

## Assumptions and review focus

No blocking decisions remain. Retain existing ordinary-type pool, random selection, traversable terrain and spawn blocking (2 PV), reduced/empty waves when no cells are available, and existing result precedence. Existing generated maps should fit maximum starting armies; verify rather than change map generation speculatively.

The following inputs receive focused coverage:

1. RNG lower/upper bounds and every ordinary role: exact army/wave counts, full target health, immutable source map.
2. Empty/reduced/blocked waves: fixed calendar continues, blocking retains damage/cancellation, lethal blocking terminates the remainder.
3. Simultaneous target/allied loss and both terminal results with pending waves: defeat precedence and complete freeze.
4. Target destruction versus ordinary building destruction: target excluded, ordinary buildings still affect secondary objectives.
5. Restart, cancelled picker changes and narrow viewport: difficulty stays with its mission, all PV displays agree and map remains isometric.

## Task 1: Engine parameters and mission/HUD behavior

**Files:** Modify `src/objectives.ts`, `src/game.ts`, `src/interaction.ts`, `src/difficulty.test.ts`, `src/objectives.test.ts`, `src/escort.test.ts` (authored guard fixtures); inspect `src/secondary.test.ts` for existing building-accounting coverage.

**Interfaces:** Export `DESTROY_BUILDING_DIFFICULTIES` using existing table style: `{ id, label, health, enemies, waveSize, waveInterval }`. Consumers remain `createGame(map, random, deployment, objective, difficulty)`, `missionObjective(game)` and `missionCountdowns(game)`; no signature changes.

- [x] Add failing difficulty tests with literal table values: both starting bounds, all ordinary roles, inclusive wave bounds at every scheduled player turn through at least turn 26, correct warnings/countdowns, and no early victory after clearing enemies.
- [x] Extend result/secondary tests for every difficulty, pending and late waves, defeat precedence, blocked arrivals and target exclusion. Check full starting armies on seeded generated maps.
- [x] Adapt existing Easy assault expectations from 1–3 to 2–3 while retaining all timing, mixed-role, blocking, full-health, terminal cleanup and report assertions. Isolate authored result/timing fixtures from newly randomized starting armies, as defense fixtures already do. Replace the obsolete assertion that assault ignores difficulty with its new default-Easy behavior.
- [x] Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/difficulty.test.ts src/objectives.test.ts && node --test .test-dist/difficulty.test.js .test-dist/objectives.test.js`; expect failures naming missing assault difficulty behavior, not compiler errors.
- [x] Add the difficulty table. Use it in `configureObjective`, existing initial-army placement, `scheduleWave`, `generateWave`, target PV text and wave cadence text. Reuse `targetBuildingMaxHealth` and the existing recurring scheduler; do not change result or secondary logic unless focused tests prove a gap.
- [x] Rerun the focused command; expect zero failures. Run `pnpm test`; expect zero failures across all existing modules and deployment checks.
- [x] Commit engine, HUD and tests with `feat: add destroy-building difficulty rules`.

## Task 2: Picker, real browser integration and final validation

**Files:** Modify `src/main.ts`, `tests/difficulty.html`, `tests/objectives.html` only where affected. Existing `tests/objective-visibility.html` remains a visual regression scenario. Record final evidence in `docs/superpowers/validation/2026-11-10-destroy_building_difficulties.md`.

**Interfaces:** Consume Task 1's difficulty table. Existing picker cycle and `selectedDifficulty`/`pickerDifficulty` remain the only selection state; existing restart path continues passing the stored mission level.

- [x] Add failing checks in `tests/difficulty.html` for assault's 1→2→3→1 cycle, keyboard access, literal description values, engine-selected levels, full/damaged PV in HUD/hover/ARIA/bar, cancelled difficulty change, restart and switching levels. Check target coloring, narrow layout and isometric projection. Adapt any old Easy reinforcement count expectations in `tests/objectives.html` while keeping all functional assertions.
- [x] Open `http://127.0.0.1:5174/tests/difficulty.html` in Google Chrome against `pnpm test:browser`; expect the new assault checks to fail before picker integration.
- [x] Extend `selectObjective(index, focus, activate)` with assault's existing click-to-cycle interaction and table-driven card text, including PV, starting army, wave size, cadence, no deadline and target-destruction victory. Use existing badge/color styling.
- [x] Reopen affected fixtures in Google Chrome. Require terminal success from `/tests/difficulty.html`, `/tests/objectives.html` and `/tests/objective-visibility.html`; inspect actual desktop and 360-pixel presentation. Preserve screenshots for the changed picker/target display.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, and `git diff --check`; expect zero failures. Record baseline, RED/GREEN and browser results, with any limits.
- [x] Commit UI, browser tests and validation record with `feat: expose destroy-building difficulty selection`.

## Integration

- [x] Obtain a fresh whole-branch review against the recorded base and resolve material findings with focused regression tests.
- [x] Merge latest local `main` into this exact plan branch. Review the full change against the base and repeat affected checks if integration changes source.
- [x] After all criteria and checks pass, switch to clean local `main`, squash merge this branch and commit `feat: add destroy-building difficulties`.
- [x] Verify resulting `main` with `pnpm test`, `pnpm lint`, `pnpm build` and the affected Chrome fixtures. Report final squash SHA, validation and limitations. Keep the plan branch.
