# Assault Reinforcements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add recurring enemy reinforcements to `destroy-building`, announced one player turn before arrivals at turns 5, 10, 15, 20 and every subsequent multiple of 5.

**Architecture:** Reuse the current wave scheduler, spawn selection, blocking damage, result cleanup and UI renderer. Enable scheduling without a survival deadline only for this objective; keep its elimination-independent building victory and existing defeat conditions. Extend the existing countdown presenter for the unlimited assault mission.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, existing assert-based tests and browser fixtures, Google Chrome. Node.js ^20.19.0 or >=22.12.0.

**Spec:** `../documents/my_request/request_model.md` (relative to the front-end repository).

**Branch:** `maxime_a/2026_11_09/23h05_feature_assault_reinforcements`

**Base commit:** `1d6b891a37badc41729559f933d30fb374838d21`

## Request, scope and decisions

Original request: read `../readme_flow_plan.md`, then plan and implement the spec, working only inside the nano-tactic-board-game workspace. Implementation and local squash integration are authorized by `../readme_flow_implement.md`.

Each wave independently selects 1–3 ordinary enemies, uniformly, with duplicates allowed (Cutter, Rifle, Grenade, Pusher, Medic; IDs 0–4). Announced types and cells remain fixed. Existing terrain, occupancy, 2-PV blocking damage, cancellation and report rules apply; reduced or empty waves are not replaced or postponed. The next date remains the next multiple of 5. Deployment and opening do not add player turns. The target keeps 10 PV; clearing enemies does not end this mission. Terminal results clear pending state, including a result reached during wave resolution.

No unresolved product decisions. Keep the existing injected random function and existing wave history semantics. No new asset, dependency, map projection, controls, mission framework, difficulty rule or unrelated cleanup. Work in the clean checkout on the named feature branch; a second worktree is unnecessary and would duplicate this workspace.

## Global Constraints

- Preserve all other missions, controls, feedback, settings and accessibility.
- Keep map and tactical markers isometric; keep the HUD flat and screen-aligned, including mobile.
- No mission-end countdown or survival deadline for this unlimited objective.
- Do not delete, skip or weaken existing behavior assertions. Change only obsolete presentation expectations.
- Run baseline and final `pnpm test`, `pnpm lint`, `pnpm build`; actually read browser scenario results in Google Chrome.
- Local Git only. Commit plan first, implement on its branch, integrate latest local main, squash into main, validate main, retain branch.

## Review Focus

- Empty/reduced waves must advance scheduling even when no spawn marker exists.
- Result changes during a yielded blocking action must stop the rest of the wave.
- Opening/deployment must preserve turn 1 and prevent early arrival or duplicate processing.
- Assault countdowns must remain useful without displaying a mission deadline or becoming urgent for a nonexistent deadline.
- Shared scheduling/presentation must preserve legacy survival, timed/unlimited defense and escort behavior.

## Task 1: Recurring assault waves and engine regressions

**Files:** Modify `src/game.ts`; extend `src/objectives.test.ts`. Preserve `src/mission.test.ts`, `src/deployment.test.ts` and `src/escort.test.ts` assertions.

**Interfaces:** Consume existing `createGame`, `endTurn`, `runEnemyTurn`, `enemyTurnActions`, deployment and attack APIs. Produce the same `Game` shape: `turnLimit === null`, first `nextWaveTurn === 5`, existing `spawns` and `waveReport` populated/cleared at the current transition. No new exported API.

- [x] Add a failing cadence test using literal dates 4/5, 9/10, 14/15, 19/20; clear current enemies between waves to prove the mission and future waves persist. Verify no early arrival, frozen announcements and no changes on repeated completed-phase calls.
- [x] Run `pnpm test` with output retained in `../documents/validation/destroy-building-reinforcements/`; confirm the assault test fails because no wave is scheduled.
- [x] Minimally adjust `createGame`, `scheduleWave` and `advanceReinforcements` to enable unlimited assault scheduling without changing mission kind, turn limit, other objectives or cycle order.
- [x] Cover deterministic counts 1/2/3, all five roles, duplicate types, fixed arrival positions/types, fresh Medic state, capacity 0/1, blocker survival/death, enemy/terrain obstruction, departure, next-wave scheduling and no duplicate damage. Reuse current fixtures and shared-mechanism tests; add assault-specific assertions where missing.
- [x] Cover real deployment/opening, target victory, squad defeat before arrival, and defeat during the first blocking action of a three-member wave. Confirm pending state and later appearances stop immediately and terminal calls are inert.
- [x] Run `pnpm test`; require a green complete suite, then commit `feat: add recurring assault reinforcements`.

## Task 2: Mission information and browser coverage

**Files:** Modify `src/interaction.ts`, `src/objectives.ts`, `src/objectives.test.ts`, `tests/objectives.html`. Read `src/main.ts` rendering, marker descriptions and wave-history consumers; edit only if necessary. Reuse existing fixture server and `tests/missions.html`.

**Interfaces:** Consume Task 1's unchanged `Game` fields. Keep `missionCountdowns(game: Game)` return shape (`end`, `wave`, `announcement`, `imminent`, `ending`) or `null`; existing `main.ts` renders it and retains accessible live regions and map markers.

- [x] Add a failing presenter test: assault shows five-turn cadence and next arrival, announces at turn 4, reports no available cell honestly, has no mission-end deadline or urgency, and returns `null` after either terminal result.
- [x] Run `pnpm test`, observe the expected missing-assault-countdown failure, then minimally enable assault information and update objective description. Preserve escort-specific first-step wording and timed-defense deadlines.
- [x] Adapt the objective-mode countdown expectation in `tests/objectives.html`. Extend the real assault deployment scenario through warning, blocked arrival, history, subsequent schedule and terminal cleanup. Check warning text, marker ARIA descriptions, preserved health/goal, 360-px layout and isometric-map/flat-HUD transforms. Keep all existing objective/escort assertions.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Run `pnpm test:browser`, then open `/tests/objectives.html` and `/tests/missions.html` in Google Chrome and require their reported PASS results. Inspect affected visual behavior and retain screenshot evidence.
- [x] Commit `feat: show assault reinforcement countdowns` with tests and a concise validation record in `docs/superpowers/validation/2026-11-09-assault_reinforcements.md`.

## Delivery and acceptance audit

- [x] Review entire branch against spec, including every Review Focus item; resolve material findings with focused red/green proof and rerun suite.
- [x] Verify local main and recorded base; merge latest local main into feature branch. Rerun required checks after integration.
- [x] Switch to main, squash feature branch and commit `feat: add assault reinforcements`. Do not push or delete branches.
- [x] Verify resulting main using `pnpm test`, `pnpm lint`, `pnpm build` and relevant Chrome scenarios. Check clean status and report squash SHA, plan and validation evidence in French, including actual limitations.

## Baseline evidence

- Initial repository clean on local main at Base commit above.
- `pnpm lint` and `pnpm build`: pass; full logs outside Git in `../documents/validation/destroy-building-reinforcements/`.
- Google Chrome `/tests/objectives.html`: PASS — 13 controls, normal motion, including mobile isometric map and flat HUD.
- `pnpm test`: pass (44 runner checks, 287 embedded behavior checks, 1 preexisting opt-in audio signal skip); Chrome `/tests/missions.html`: all 10 checks passed before implementation.
