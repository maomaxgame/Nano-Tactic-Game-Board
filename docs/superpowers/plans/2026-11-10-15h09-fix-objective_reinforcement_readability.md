# Objective and reinforcement readability implementation plan

> **For agentic workers:** Use `superpowers:executing-plans`. Track the tasks below and verify each with focused tests before integration.

**Goal:** Remove grid coordinates from objective text and expose a numeric countdown and full warning turn for every scheduled enemy wave.

**Architecture:** Reuse the mission presenters in `src/interaction.ts`, the existing HUD and spawn markers in `src/main.ts`, and the reinforcement scheduler in `src/game.ts`. Change only the escort's initial scheduling; other wave rules remain intact.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, existing Node tests and Google Chrome fixtures. No new dependencies or artwork.

**Spec:** `../documents/my_request/request_model.md` (outside the front-end Git repository).

**Branch:** `maxime_a/2026_11_10/15h09_fix_objective_reinforcement_readability`

**Base commit:** `67e1cc14ee687b3bb5ea1bdff17ca4ae0aff304a`

## Request and decisions

Original request: always show the turns until the next enemy reinforcement wave and an icon on each planned arrival tile one turn before it appears. Never put grid positions or the next step's coordinates in objective text; retain useful instructions, health, progression and deadlines.

User clarification: delay the escort's first wave until the turn after its first effective movement, allowing a full playable warning turn. After the first step resolves, control returns with "dans 1 tour" and stable arrival markers. Reinforcements arrive at the next turn transition, then every five turns. A blocked first step starts no wave. In engine terms, if the step resolves during enemy turn T, warn during player turn T+1 and arrive at T+2.

Implementation is already requested. Work directly on the dedicated branch in the clean checkout, then integrate local main and squash locally according to `readme_flow_implement.md`. No additional worktree is necessary to preserve unrelated work.

## Global constraints and scope

- All seven selectable objectives, legacy survival/elimination, both results, cancellation and unavailable spawn cells are covered.
- Keep the map isometric and the HUD flat, including mobile. Reuse the existing spawn icon, accessible tile descriptions, keyboard controls and blocking cost.
- Keep enemy composition, spawn placement, damage, survival deadlines, five-turn cadence and other objectives' schedules.
- Exclude combat-log and tactical-preview coordinate removal, new markers, sprite/art changes, dependencies, deployment and publishing.
- No pending product decisions. The escort timing exception above supersedes the original preservation constraint only for its first arrival.

## Baseline and evidence

- Clean local main at the recorded base. `pnpm test`: 44 runner passes, 0 failures, one existing optional audio signal check skipped; `pnpm lint` and `pnpm build`: exit 0.
- Google Chrome `tests/objectives.html?check=baseline-reinforcements`: PASS, 17 controls. Active escort objective visibly contains `Extraction en 1,3` and `Prochain pas : 1,8`.
- Existing wave scheduler and spawn markers already handle recurring warnings, blocked spawns and terminal cleanup. Preserve them and extend missing coverage.
- Logs: `../documents/validation/objective_reinforcement_readability/`.

## Review focus

- A blocked or displaced escort must not start the initial schedule before an effective route step.
- The player must have an entire playable turn between first movement and arrival; a transient animation frame is insufficient.
- Escort movement, pushes, fire, extraction and terminal cancellation retain their behavior.
- An empty wave must still show its numerical due date and unavailable-cell feedback, without inventing markers.
- No next-wave countdown after cancellation, no stale marker after either result, and no loss of the survival deadline or accessibility.

## Task 1: Coordinate-free objective instructions

**Files:** `src/interaction.ts`, `src/objectives.test.ts`, `tests/objectives.html`.

**Interface:** Keep `missionObjective(game: Game): string` and `missionText(game: Game): string` unchanged. Render escort extraction and the next step through existing map markers and readable text, keeping health, fixed-route, push/wait and soldier-survival information.

- [x] Add focused real-game assertions for all objective titles, descriptions and HUD texts: no numeric coordinate pairs; active escort retains extraction, health, movement, push and wait information.
- [x] Compile the two focused test modules and run `node --test .test-dist/objectives.test.js .test-dist/escort.test.js .test-dist/interaction.test.js`. Confirm expected new objective-text failures.
- [x] Remove objective-only coordinate formatting; keep the common coordinate helper for unchanged tactical descriptions.
- [x] Add rendered objective checks to `tests/objectives.html`, including active/waiting/pushing escort. Run focused tests and commit `fix: clarify objective instructions`.

## Task 2: Full escort warning turn and consistent countdowns

**Files:** `src/game.ts`, `src/interaction.ts`, `src/main.ts`, `src/objectives.ts`, `src/escort.test.ts`, `src/objectives.test.ts`, `src/interaction.test.ts`, `tests/objectives.html`, `tests/missions.html`.

**Interfaces:** Keep `enemyTurnActions(game, random)` and `missionCountdowns(game)` signatures. Continue using `mission.nextWaveTurn` and `mission.spawns` as the only wave source of truth; keep count, blocking-cost and terminal feedback.

- [x] Change the escort cadence test to require no spawn on the first effective step, full warning on the ensuing player turn, the exact announced cells/types on arrival, and five-turn recurrence even while the escort is blocked. Add pre-arrival terminal cancellation coverage.
- [x] Add presenter coverage across both timed defenses, assault and escort, first/second scheduled waves, no-wave modes, unavailable cells and both results. Expect explicit `dans 1 tour` at T−1 and no wave text after schedule cancellation, retaining the survival deadline.
- [x] Compile with `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/objectives.test.ts src/escort.test.ts src/interaction.test.ts`; run `node --test .test-dist/objectives.test.js .test-dist/escort.test.js .test-dist/interaction.test.js`. Confirm failures reflect the old immediate wave and old countdown wording.
- [x] At the first effective escort step, schedule arrival at engine T+2. Let the existing end-of-turn scheduler announce at player T+1. Remove the immediate generation/resolution. Update escort selection and pre-step explanation accordingly.
- [x] Show numeric wave countdowns, keep unavailable-cell feedback, clear/hide the wave field when no wave remains, retain deadline and existing trigger information. Reuse existing accessible isometric spawn markers.
- [x] Extend real UI fixtures for the first escort warning and arrival, timed-defense markers, mobile readability and cleanup. Adapt wording assertions while preserving count, cost, timing, damage, interaction and accessibility assertions.
- [x] Run focused tests, full `pnpm test`, `pnpm lint`, `pnpm build` and Chrome fixtures; commit `fix: give every reinforcement wave a warning turn`.

## Task 3: Review, integrate and verify

**Files:** This plan and `docs/superpowers/validation/2026-11-10-objective_reinforcement_readability.md`.

- [x] Review the complete diff and connected engine/presenter/render paths; fix any substantive defect with a focused failing test. Record evidence and remaining limitations.
- [x] Run `pnpm test:browser` and open in Google Chrome: `tests/objectives.html`, `tests/missions.html`, `tests/objective-visibility.html`. Inspect the reported PASS state and the rendered active escort HUD and warning markers at desktop and 360px width. The server alone is not proof.
- [x] Merge latest local main into the plan branch. If the source tree changes, rerun affected checks; otherwise retain the already verified source evidence.
- [ ] Squash into local main with `fix: clarify objectives and reinforcement warnings`, retain the plan branch, and run `pnpm test`, `pnpm lint`, `pnpm build` on resulting main. Recheck Chrome if content differs.
- [ ] Record the final SHA and report implemented behavior, tests, and any limitations. No network Git operations.

Expected automated result: all tests pass, lint/build exit 0; the existing opt-in audio signal test may remain skipped. Browser result: each named scenario reports PASS with no runtime errors; objectives contain no coordinates, every scheduled wave gets a numeric countdown and full warning turn, terminal/no-wave states have no stale indicators.
