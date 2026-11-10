# Escort difficulty implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Implementation is explicitly requested alongside planning; continue after the plan commit.

**Goal:** Apply all three escort difficulties, including matching health, armies, reinforcement cadence and accessible interface information.

**Architecture:** Add `ESCORT_DIFFICULTIES` alongside the existing objective tables. Reuse the existing instance maximum health, army placement, escort movement, reinforcement and difficulty-picker mechanisms. Preserve the existing full playable T−1 warning after the first effective step; arrival follows on the next turn even if the escort cannot move again.

**Tech stack:** TypeScript, Vite, pnpm 10.20.0, existing assert-based tests and self-running HTML scenarios in Google Chrome. No dependencies or artwork.

**Spec:** `../documents/my_request/request_model.md`, including the user's clarification that waiting after the first step never postpones arrival.

**Branch:** `maxime_a/2026_11_10/23h12_feature_escort_difficulty`

**Base commit:** `8f6b9f61385aa024a5122e5b8d14d5aa990e20e1`

## Original request and scope

Read `../readme_flow_plan.md`, then plan and implement the requests in `../documents/my_request/request_model.md`, working only in this workspace. Follow `../readme_flow_implement.md` through local squash integration into `main` after validation. Preserve unrelated work and keep the plan branch.

| Difficulty | Escort initial/max HP | Initial enemies | Wave size | Wave interval |
| --- | ---: | ---: | ---: | ---: |
| Easy | 10 | 3–4 | 2–3 | 5 turns |
| Medium | 7 | 4–5 | 3–4 | 5 turns |
| Hard | 5 | 6–8 | 4–5 | 4 turns |

The fixed route, action-consuming adjacent dialogue, automatic single-cell movement before attacks, legal enemy push, waiting behavior, immediate extraction victory and defeat precedence remain intact. Killing enemies alone never wins. No turn limit. Enemy roles use the existing five ordinary types and inclusive RNG. No changes to ordinary civilian stats, other objectives, projection, artwork, controls or dependencies.

## Global constraints and decisions

- Node.js `^20.19.0` or `>=22.12.0`; pnpm `10.20.0`.
- Map remains 2D isometric; HUD stays flat and screen-aligned.
- Preserve all controls, settings, information, feedback, accessibility and existing behavior assertions.
- First effective escort step schedules a full playable T−1 warning; the next turn resolves exactly the announced cells/types regardless of subsequent escort movement.
- Blocked arrivals keep existing per-cell cancellation and 2 HP blocking cost. Insufficient capacity reduces the wave without pausing its schedule.
- No unresolved product decision. Unspecified rules retain existing behavior, including inactive escort protection from enemy attacks and return to its fixed route after displacement.
- Clean existing checkout: work in place on the requested new branch; an additional worktree is unnecessary.

## Files and interfaces

- `src/objectives.ts`: export `ESCORT_DIFFICULTIES` with the existing difficulty-table shape; update escort picker description.
- `src/game.ts`: consume the table in `configureObjective`, `generateWave` and `advanceReinforcements`; assign escort `health`/`maxHealth` using the existing `GameUnit` fields. Keep public signatures unchanged.
- `src/interaction.ts`: `missionObjective(game: Game): string` uses actual instance maximum with a difficulty fallback after death; `missionCountdowns(game: Game)` reports the selected interval.
- `src/main.ts`: `selectObjective(index: number, focus = true, activate = false)` supports escort cycling and parameter descriptions using the existing card, keyboard and dialog paths.
- `src/escort.test.ts`, `src/difficulty.test.ts`, `src/objectives.test.ts`: retain existing behavior assertions, update obsolete default wave-size/ignored-difficulty expectations and cover all new parameters and edge cases.
- `tests/difficulty.html`, `tests/objectives.html`: exercise real picker, health display, T−1, blocked arrival, restart/cancel/resize and responsive presentation. Reuse current fixture server; no configuration change expected.
- `docs/superpowers/validation/2026-11-10-escort_difficulty.md`: record baseline, RED→GREEN, browser evidence and final acceptance audit.

## Review focus

1. Waiting after the first step must not postpone the first arrival: real enemy-turn test and browser scenario.
2. Occupied or unavailable spawn cells must not reset the cadence: capacity/blocking tests at all levels.
3. Escort healing and post-death HUD must use 10/7/5 maximum HP: real Medic interaction and HUD tests.
4. Pending deployment must not cause premature defeat; losing the last soldier or escort must cancel announced waves: deployment/result tests.
5. Zero enemies must not grant victory; reaching extraction must stop remaining attacks and waves: retain existing objective tests and verify across difficulties.

### Task 1: Escort engine parameters and regression coverage

**Consumes:** Existing `createGame`, `talkToEscort`, `enemyTurnActions`, `unitMaxHealth`, reinforcement lifecycle and fixed-route implementation.

**Produces:** `ESCORT_DIFFICULTIES`; correctly initialized escort missions with unchanged public APIs.

- [x] Add tests to `src/escort.test.ts` for literal 10/7/5 HP, inclusive 3–4/4–5/6–8 initial armies, ordinary roles, unchanged source maps, 2–3/3–4/4–5 waves, 5/5/4 cadence past turn 25, waiting through first arrival, capacity limits and blocked arrivals.
- [x] Add focused maximum-health, dialogue, defeat/extraction and pending-deployment assertions where existing coverage lacks difficulty variants. Update the obsolete escort-ignore assertion in `src/difficulty.test.ts` to test default Easy initialization instead.
- [x] Run `pnpm test` with output saved under `../documents/verification/escort_difficulty-2026-11-10/`; confirm new parameter assertions fail against the unchanged engine.
- [x] Add the difficulty table and wire it into existing initialization, maximum HP and wave size/interval paths. Preserve the `playerTurn + 2` scheduling convention, which yields a full playable warning on `playerTurn + 1` and arrival the following turn.
- [x] Adapt existing escort wave assertions to Easy's 2–3 inclusive wave size, preserving their timing, interruption and cancellation assertions. Run `pnpm test` and confirm every test passes.
- [x] Commit engine and unit-test changes as `feat: add escort difficulty rules`.

### Task 2: Difficulty selection, HUD and browser coverage

**Consumes:** Task 1 table, initialized `mission.difficulty` and escort `maxHealth`.

**Produces:** Existing picker and HUD accurately expose all escort parameters, with controls and responsive layout preserved.

- [x] Extend `tests/difficulty.html` to check escort default Easy, 1→2→3→1 cycling, keyboard selection, colors/focus, exact parameters, HUD maxima and cadence, and cancel/restart/resize persistence. Verify the new picker check fails in Google Chrome before changing UI code.
- [x] Update `missionObjective`, `missionCountdowns` and `selectObjective` using existing patterns. Differentiate escort descriptions from building-assault descriptions before the shared `waveInterval` branch.
- [x] Add unit checks for damaged/full/dead escort maximums and real Medic healing; run them RED→GREEN before changing the corresponding HUD implementation.
- [x] Run browser scenarios `tests/difficulty.html`, `tests/objectives.html` and `tests/objective-visibility.html`, in normal and reduced-motion modes where supported, in Google Chrome. Check actual PASS reports and inspect desktop/mobile isometric rendering and flat HUD.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; expected exit code 0. Commit as `feat: expose escort difficulty in mission UI`.

### Task 3: Review, acceptance audit and local integration

**Consumes:** Completed engine/UI changes and fresh command/browser evidence.

**Produces:** Reviewed and validated local `main`, retained plan branch and concise validation report.

- [x] Audit all nine spec acceptance criteria against actual tests and Chrome results. Record exact counts, commands and any limitations in the validation report.
- [x] Request one independent whole-branch code review, resolve material findings with regression tests and record decisions.
- [x] Merge latest local `main` into the plan branch, rerun required checks, commit plan checkboxes and validation report.
- [x] Switch to local `main`, squash merge the plan branch, commit `feat: add escort difficulty`, then rerun `pnpm test`, `pnpm lint`, `pnpm build` and the affected browser scenarios on the resulting commit. Do not push or delete branches.

## Acceptance mapping

Spec items 1 and 6: Task 1 exact parameters, bounds and recurring wave tests. Items 2–5: existing escort mechanics plus Task 1 waiting/blocking regressions. Items 7–8: result tests and terminal-wave cancellation. Item 9: Task 2 picker/HUD/browser assertions. All compatibility requirements: unchanged behavior suite, lint/build and objective visibility checks. Task 3 records evidence and performs authorized local integration.
