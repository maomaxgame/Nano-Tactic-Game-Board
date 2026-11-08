# Tactical turn flow implementation plan

> **For agentic workers:** Use superpowers:executing-plans with TDD. Track steps below; preserve all existing behavior outside the explicit request.

**Goal:** Implement free grenade targeting, friendly unit status panels, collision protection, shared unit balancing, orthogonal Rifle rays and enemy-first deployment.

**Architecture:** Keep combat resolution and AI in game.ts, with shared stats and ray impact calculation for previews and real actions. Add an explicit deployment/opening/battle phase and validated placement APIs; preserve createGame's ready-battle default for authored combat fixtures. Main uses deployment explicitly, reuses arrival/action playback, and renders flat accessible unit panels from actual displayed unit state.

**Tech Stack:** TypeScript, Vite, native DOM/CSS, existing Node assertion tests and Google Chrome browser fixtures. No new dependencies or artwork.

**Spec:** ../specs/2026-11-08-20h48-feature-tactical_turn_flow.md (snapshot of documents/my_request/request_model.md).

**Branch:** maxime_a/2026_11_08/20h48_feature_tactical_turn_flow

**Base commit:** 944cccab5d4ee57b7e48583126a6c8f22de475c6

## Global constraints

- Work only inside nano-tactic-board-game; local Git only; preserve unrelated work.
- Map stays 2D isometric; HUD stays flat and screen-aligned, including narrow screens.
- Preserve controls, settings, feedback, accessibility, mission rules, reduced motion and cancellation.
- Both teams and reinforcements share Cutter 5 HP/5 movement, Pusher 10/4, Rifle 7/3, Grenadier 6/2; existing damage unchanged.
- Reuse existing sprites; no new artwork, dependency, persistence, deployment or external publication.
- Commit plan before implementation; integrate latest local main, squash merge locally only after checks pass. Keep feature branch.

## Original request and decisions

All six numbered requirements in Spec are in scope. Rifle uses only four grid directions, damages/stops at first unit/building, stops at mountains, ignores forest, and reaches the edge without a distance cap. A blocker allied to the pushing camp is immune to collision; pushed and blocking units of the same camp each lose 1 HP. Initial enemy arrival precedes free positioning within existing left ceil(columns / 4) columns; Commencer launches a complete enemy phase before player turn 1. Opening enemy actions do not consume a playable survival round or advance reinforcements.

No unresolved product decisions. Technical choices: an explicit aim control enables empty-cell attacks on touch while ordinary empty-cell clicks keep movement; engine createGame(map, random, deployment = false) remains suitable for authored battles, production passes true. Initial positions remain valid generated placements and are freely editable before confirmation.

## Files and coverage

- src/game.ts: stats, movement paths, target legality, ray impact, collisions, AI, validated deployment and opening phase.
- src/interaction.ts: distinguish explicit empty-cell aim from ordinary movement, retain selection and failures.
- src/main.ts, src/style.css: roster/selected panel, aim toggle, deployment controls/overlays, enemy-first arrivals, existing playback and cancellation.
- src/*.test.ts and package.json: focused new tactical-flow tests, adapt old fixtures only where intentional rules changed; retain behavioral assertions.
- tests/browser-server.mjs: explicit ready-battle fixtures for legacy presentation tests, dedicated deployment fixture. tests/tactical-flow.html: real input, statuses, targeting, placement and playback checks.
- docs/game-rules.md and docs/validation/: accurate rules and verification evidence/screenshots.

## Review focus

1. Empty grenade targeting must never steal ordinary movement clicks; keyboard A/Shift-click and touch aim work.
2. A Rifle hits first ally/building as well as enemies, never penetrates lethal hits or diagonals; empty rays reach edge.
3. Previews/AI simulations must not mutate live game state, statuses or secondary goals.
4. Restart during arrival/opening combat must cancel old work; reduced motion preserves stage order and outcomes.
5. Opening phase preserves player turn 1, survival length, wave schedules and first-round burn timing.

## Task 1: shared combat rules and targeting

Interfaces: UNIT_STATS gains movement; attackForecast/attackOutcome keep signatures; attackRange/attackableCells expose legal grenade cells and orthogonal Rifle directions; chooseCell keeps signature and uses explicit attackIntent for empty/allied aim.

- [x] Write focused tactical-flow tests for actual full-health construction and exact legal movement in both camps; empty grenade blast/fire, invalid range, orthogonal unlimited Rifle with first-hit blockers/mountains/forest and no penetration, mirrored collision protection and same-camp collision. Run compiled tests and record expected failures.
- [x] Implement smallest shared engine changes, including AI candidate directions/path approach so both teams use real Rifle rays and per-type movement. Resolve previews through same impact routine. Adjust interaction tests for explicit empty target intent while preserving ordinary movement.
- [x] Adapt affected existing fixtures to retain their original behavior assertion under new HP/movement/directions. Run pnpm test, pnpm lint and pnpm build. Commit combat change.

## Task 2: validated deployment and first enemy phase

Interfaces: Game.phase is deployment | opening | battle. createGame(map, random = Math.random, deployment = false); deploymentCells(game): Position[]; deployUnit(game, from, to): boolean; startBattle(game): boolean sets opening/turn=1 and recalculates intentions after placement. Existing enemyTurnActions handles opening before normal rounds.

- [x] Add failing engine tests for left-zone legality, occupied/water/mountain/out-of-bounds rejection, reusable placements without action/HP/history changes, combat/undo/end-turn lock during setup, validation once, replanning, enemy attacks/movement before player turn 1, no opening round/wave increment and immutable forecasts.
- [x] Implement validated APIs and guards; preserve authored battle default and prevent setup from mutating combat. Ensure first enemy phase terminates normally on actual defeat/victory. Run focused and full tests; commit.

## Task 3: accessible flat HUD and production flow

Interfaces: main derives roster/status and selected detail from displayed map; #aim-toggle sets explicit targeting; #start-battle confirms placement and uses same enemy playback; deployment overlay projects onto valid left cells.

- [x] Add tests/tactical-flow.html before UI changes. Assert persistent roster, correct selected card/HP, separate text movement/action state, move/undo/attack/turn/reset synchronization, keyboard/touch aim, deployment restrictions, enemy-first arrival and Commencer flow, reduced-motion/restart cancellation, narrow viewport accessibility.
- [x] Implement roster and selected panel using existing sprites; retain keyboard focus on dynamic controls. Integrate deployment selection/reposition with mouse/keyboard/touch, initial enemies then players arrival, aim mode/reset rules, active selection cleanup and existing settings/results.
- [x] Add minimal responsive CSS and deployment tile cues without changing projection. Run Chrome scenario and affected legacy scenarios; keep existing assertions and update intentional presentation/rule expectations. Commit UI/tests.

## Task 4: integration, review and local squash

- [x] Update game-rules.md and verification report with requirement-to-test mapping, actual commands/results and desktop/narrow screenshots.
- [x] Run pnpm test, pnpm lint, pnpm build. pnpm test:browser is server only; open /tests/tactical-flow.html plus affected combat/preview/movement/mission/arrivals/fire/AI scenarios in Google Chrome and read final results. Verify desktop and 360px layouts, reduced motion and actual application startup.
- [x] Fresh whole-branch review, fix actionable findings with focused regression checks, inspect complete diff. Record deviations and any limitations.
**Final integration gate:** Merge latest local main into plan branch, recheck affected behavior, then switch main and squash merge with feat: add tactical deployment and unit controls. Run required checks on resulting main and report SHA. Keep feature branch. Integration proof belongs to local Git history and the final task response.

## Baseline

2026-11-08: pnpm test: 38 pass, 0 fail, 1 existing optional decoded audio signal test skipped (39 test files/subtests reported); pnpm lint and pnpm build pass. Test command includes deployment integration tests and takes about 80 seconds. Browser server requires sandbox execution permission to listen on 127.0.0.1:5174. Initial ranged-combat Chrome scenario underway before edits.

## Execution evidence

Implementation and feature-branch checks complete. See `docs/validation/2026-11-08-tactical-turn-flow.md` for requirement mapping, RED→GREEN checks, fresh review fixes, 17/17 normal Chrome scenarios, native audio and reduced-motion results. Final local integration remains governed by the gate above.
