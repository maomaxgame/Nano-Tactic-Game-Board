# Mini-boss Difficulties Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline, with a fresh final review. Track steps below.

**Goal:** Apply three difficulty levels to the existing mini-boss mission, including reinforcements, selection and accurate health displays.

**Architecture:** Extend existing objective configuration and reinforcement scheduling. Store the boss maximum on its instance and reuse one health accessor for healing and displays; shared unit statistics remain unchanged. Extend the existing objective picker and browser fixtures.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, existing assertion tests and Google Chrome browser scenarios. No new dependencies.

**Spec:** `../documents/my_request/request_model.md` from the repository root.

**Branch:** `maxime_a/2026_11_10/21h51_feature_mini_boss_difficulties`

**Base commit:** `e873b6725a20344d82ed71498843790de13adfcf`

## Request and acceptance

Original request: adapt “Détruire le mini-boss” (`mini-boss`) to three difficulty levels, preserving existing gameplay and artwork.

| Level | Boss initial/maximum PV | Initial guards (inclusive) | Reinforcements |
| --- | --- | --- | --- |
| 1 Facile | 10 | 3–6 | None |
| 2 Moyen | 15 | 4–7 | Three ordinary enemies once at player turn 5 |
| 3 Difficile | 20 | 5–7 | Three ordinary enemies at player turns 5, 10, 15, … |

One random boss variant (IDs 7–9); guards and reinforcement roles use existing ordinary types (IDs 0–4). No turn limit. Boss death wins with survivors; loss of all allies loses, retaining existing result precedence and deployment handling. Buildings affect only existing secondary rules. Terminal states cancel future waves and announcements.

## Global Constraints

- Work only inside this nano-tactic-board-game workspace; use local Git only.
- Preserve every other mission, controls, accessibility, secondary objectives, isometric map, flat HUD and existing artwork.
- Preserve current spawn timing, one-turn warnings, blocked-spawn damage/cancellation and animations; three arrivals are scheduled, blocked arrivals are not replaced.
- Reuse selected difficulty across start, restart and resize. Picker drafts must not alter a running mission.
- No new art, dependency, counter, display mode or speculative refactor.
- Existing checkout is clean: work in place on the named feature branch; no additional worktree required.
- Implementation and local squash merge are explicitly authorized by the execution request and `readme_flow_implement.md`.

## Assumptions and decisions

Use the conventions already written into the spec: player-turn numbering, random ordinary roles including Medic, existing wave cancellation, and existing simultaneous-result priority. No unresolved gameplay decision.

## Review Focus

- Enemy Medic healing must respect the boss's actual maximum without altering ordinary unit health.
- Generated maps must fit the maximum guard count, retain their safe nearby placement and keep all three variants reachable.
- A blocked reinforcement that defeats the last ally must stop the remaining wave and clear warnings.
- After boss death, fallback HUD maximum must remain correct even though its unit instance is gone.
- Narrow screens, keyboard selection, canceled drafts, restart and resize must keep difficulty, accessibility and projection coherent.

## Task 1: Engine, health and timing

**Files:** `src/objectives.ts`, `src/game.ts`, `src/interaction.ts`, `src/difficulty.test.ts`, `src/objectives.test.ts`, and existing Medic tests if needed.

**Interfaces:** Add `MINI_BOSS_DIFFICULTIES` with health/guard bounds and use existing `Difficulty`. Add optional `GameUnit.maxHealth` and export `unitMaxHealth(unit: GameUnit): number`. Preserve `createGame` signature. Reuse `mission.difficulty`, `nextWaveTurn`, `spawns`, `missionObjective` and `missionCountdowns`.

- [x] Add focused tests for every level and variant, inclusive guard bounds, default Easy, safe placement on generated maps and unchanged shared stats. Adapt the former fixed 4–7 guard assertion to the new Easy 3–6 contract while preserving its variant/active-state assertions.
- [x] Add timing tests through player turn 16: Easy no schedule; Medium one three-enemy wave at 5; Hard waves at 5/10/15, warnings only one turn before arrival, no deadline. Cover all five ordinary reinforcement types, blocked arrival damage/cancellation, and terminal cleanup.
- [x] Add tests for boss victory with survivors, ally defeat and simultaneous priority, building loss without principal defeat, secondary preservation, deployment and boss healing to 15/20 maximum. Assert HUD health maximum after damage and death.
- [x] Run `pnpm test` and confirm failures specifically show missing mini-boss difficulty behavior. Save RED evidence under `../documents/validation/mini-boss/`.
- [x] Add configuration and per-instance boss maximum; use accessor in healing checks and effects. Extend scheduling and reinforcement eligibility without changing the mission's unlimited duration or other objectives. Update HUD boss PV and countdown copy for the one-shot/repeated schedules.
- [x] Run `pnpm test` and `pnpm lint`; expect all checks green. Commit engine and regression tests.

## Task 2: Picker, displays and browser coverage

**Files:** `src/main.ts`, `tests/difficulty.html`, `tests/objectives.html` if assertions need adjustment; reuse `tests/browser-server.mjs` without changing fixtures unless required.

**Interfaces:** Consume Task 1's `MINI_BOSS_DIFFICULTIES` and `unitMaxHealth`. Reuse pickerDifficulty/selectedDifficulty, existing card labels, keyboard handling, restart and resize paths.

- [x] Extend the existing difficulty browser scenario to assert mini-boss keyboard selection and 1→2→3→1 cycling; exact card PV/guard/wave copy; actual engine levels; cancellation/restart/resize persistence; accurate injured boss bar and accessible PV; 360 px layout, isometric map and flat HUD. Run in Google Chrome and confirm an expected failing mini-boss assertion before changing UI code.
- [x] Extend the existing picker branch and dynamic text for mini-boss. Replace affected fixed maximums in map health bars, accessible labels and hover/card text using the accessor. Remove stale size-warning guard counts.
- [x] Run the browser scenario in Chrome and confirm every reported check passes. Inspect the affected board and picker visually. Run `pnpm test`, `pnpm lint`, `pnpm build`; commit UI and browser tests.

## Task 3: Final review and local integration

**Documentation:** synchronize the mini-boss sections in `../documents/my_request/glossaire/objectifs-principaux.md` and `unites.md`; these workspace files are outside the frontend Git repository.

- [x] Review whole branch with a fresh reviewer against this plan/spec; fix material findings with RED→GREEN tests.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Open `/tests/difficulty.html`, `/tests/objectives.html`, `/tests/missions.html`, `/tests/medic.html` (if present) and `/tests/isometric.html` in Google Chrome; verify their final reported state, not only server startup. Record commands and browser results.
- [x] Merge latest local `main` into this branch. Resolve any conflicts preserving both intents and rerun affected checks. Commit final validation record and completed plan.
- [x] Switch to clean local `main`, squash merge this branch and commit `feat: add mini-boss difficulties`. Keep the feature branch. Verify final main with tests/lint/build and affected Chrome checks; report plan, branch, squash SHA and limitations.

## Validation record

- Baseline: `pnpm test` passed (45 runner checks, 0 failures; one optional decoded-SFX signal check skipped); `pnpm lint` and `pnpm build` exited 0. Chrome `/tests/difficulty.html` reported 27 checks passed before modifications.
- Engine RED: six new mini-boss test groups failed for missing difficulty/maximum/wave behavior; adapted Easy guard contract also failed against the old engine. Evidence: `engine-red.log`.
- Engine GREEN: focused difficulty/objective checks passed; full `pnpm test` passed with 45 runner checks, 0 failures and the same optional skip. Generated-map assertion retained its proximity checks and now requires the new Easy 3–6 guard bounds.
- Browser RED: all 27 existing checks passed, then the new mini-boss keyboard/default-difficulty assertion failed as expected. Evidence: `browser-red.txt`.
- UI build and lint passed; full `pnpm test` after UI/coverage edits passed with 45 runner checks, 0 failures and the same optional skip. Chrome difficulty checks passed 34/34, including the new seven mini-boss groups. Existing objective checks passed 19/19, Medic 12/12, isometric 11/11, and missions 10/10, all in normal-motion Google Chrome (86 browser checks total). Mobile HUD inspected visually at 360 px.
- Logs: `../documents/validation/mini-boss/`.

## Review and integration

- Independent review of `e873b67..a7a7720`: no Critical, Important or Minor findings; ready to merge. A separate 2,000-seed minimum-size Hard-map placement check found no failures.
- Reviewer delegated independent full-suite and visual/browser execution to the implementer; all required checks above were performed here. No gameplay requirement was set aside and no minor finding deferred.
- Workspace glossary sections for the mini-boss objective and units were synchronized outside the frontend Git repository.
- Latest local `main` integrated without conflicts. Local squash target: `main`; keep the feature branch. Final post-squash test/lint/build and Chrome evidence is recorded in `../documents/validation/mini-boss/main-*.log` and `main-browser.txt` as the completion gate.
- Known validation limit: the pre-existing optional decoded-SFX signal check is skipped unless `SFX_SIGNAL_TEST=1`; audio assets and artwork are unchanged.
