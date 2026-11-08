# Tactical allied pushing and board edges Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline, task by task, with TDD and one fresh whole-branch review.

**Goal:** Complete the three requested changes: ongoing enemy initiative, clean terrain boundaries, and allied Pusher targeting with useful enemy protection.

**Architecture:** Retain the existing engine, locked intentions, action order and UI. Keep speculative terminal strikes out of the shared planning board so other living units still choose useful actions; actual execution alone ends turns. Reuse combat forecasts for allied pushes and bounded defensive evaluation. Clip only boundary terrain artwork, preserving upright relief and all other map objects.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, existing assert-based tests and Google Chrome fixtures. No new dependencies or artwork.

**Spec:** `docs/superpowers/specs/2026-11-08-tactical-push-and-edges.md`, snapshot of `../documents/my_request/request_model.md`. Visual reference: `../documents/my_request/Capture d’écran 2026-11-08 à 10.35.59.png`.

**Branch:** `maxime_a/2026_11_08/10h58_feature_tactical_push_and_edges`

**Base commit:** `9aa59063f573f18a2e8c3a42e7addeba89e15939`

## Original request and scope

1. Three enemies: one predicts victory, others still have useful legal actions. Keep planning and moving until actual match end, adapt after prevention/failure, preserve legitimate waits and tactical repositioning.
2. Forest/mountain bases spill over isometric board edges. Fix footprint overflow, preserve relief and interior continuity, inspect all four edges/corners, supported zoom and desktop/narrow layouts; capture before/after.
3. Pusher ID 3 may push any same-team unit for either faction. Normal click while selected pushes an in-range ally. Deselect first to select that ally. Preserve action costs/flags, collisions, water/bridge/fire effects and accessible previews. Enemy AI can protect allies with useful safe pushes and must reject drowning/lethal protection.

Exclusions: new unit types, new artwork, top-down fallback, new dependencies, full AI rewrite, hidden retargeting of published shots, multi-turn search, unrelated UI changes, deployment or remote Git operations.

## Global Constraints

- Work only within this nano-tactic-board-game workspace; local Git only.
- Use latest local main as base, one plan branch, preserve unrelated work.
- 2D isometric playable map; flat HUD and panels; keep all capabilities and accessibility.
- Node.js ^20.19.0 or >=22.12.0, pnpm 10.20.0.
- TypeScript: two spaces, single quotes, no statement semicolons. CSS: two spaces and semicolons.
- Baseline, focused RED/GREEN coverage, full `pnpm test`, `pnpm lint`, `pnpm build`, and actual Google Chrome scenarios are required.
- Keep branch after local squash merge; do not publish or delete branches.

## Assumptions and decisions

- Published enemy attacks remain locked. If the player dodges or disables one, no hidden retarget is added; remaining locked attacks, live movement and next plans continue against current state.
- A simulated terminal strike is conditional: retain its announced outcome, but leave an ongoing planning board for other units' alternatives. Nonterminal pushes, casualties and damage still coordinate subsequent decisions.
- Defensive value uses reduced foreseeable one-strike damage to the pushed ally from current player positions, ignoring spent action flags for the upcoming turn. Resolve real interception, splash, collisions, water and fire. This bounded heuristic neither predicts player choices nor searches complete future turns.
- Protective pushes require displacement and positive benefit, reject allied lethal effects, and compare saved health with existing offensive score. Preserve victory/drowning priorities and stable ties.
- Terrain masking belongs only on forest/mountain sprites touching visible board boundaries; upper relief and interior artwork remain unchanged. Derive edge planes from existing projection and validate actual painted footprint in Chrome.
- Existing checkout is clean and dedicated to this work; create a branch in place rather than an extra worktree. User already explicitly requested implementation and local integration, so continue after committing this plan.

## Review Focus

- Conditional winning forecasts must not erase later intentions or useful movement, including when the winning actor dies or the strike fails.
- Protective pushes must not drown an ally, kill it through collision/fire, accidentally spend its actions, or reward harmless shuffling.
- Normal allied click must push, while deselection and subsequent allied selection stay available to mouse and keyboard users.
- Boundary terrain clipping must preserve peaks, buildings, units, health bars, tactical overlays and full interior forest coverage at zoom extremes.
- Sequential forecasts and execution must agree on displaced identities/coordinates, preserve locked misses, and stop immediately after actual result.

## Files and shared interfaces

- `src/game.ts`: target validation, shared strike projection, enemy plans/previews, movement and defensive scoring.
- `src/game.test.ts`, `src/enemy-ai.test.ts`, `src/interaction.test.ts`: focused observable regressions; existing test command already includes these.
- `src/interaction.ts`: allied target validation and messages; `src/main.ts` only where rendering/accessible presentation needs it.
- `src/style.css`, `src/main.ts`: boundary-only terrain clipping/markers.
- `tests/browser-server.mjs`: deterministic fixtures; `tests/tactical-support.html`, `tests/terrain-edges.html`: browser regressions.
- Existing `tests/enemy-ai.html`, `tests/enemy-hover.html`, `tests/isometric.html`, `tests/forest-fire.html`, `tests/combat-preview.html`: regression gates. Adapt presentation-dependent assertions only if behavior is preserved.
- `docs/validation/tactical-push-and-edges.md` and screenshots: evidence and limitations.

### Task 1: Continue enemy planning after predicted wins

**Files:** `src/game.ts`, `src/enemy-ai.test.ts`.
**Interfaces:** Preserve `createGame`, `enemyTurnActions`, `enemyAttackPreviews`, `enemyTurnOrder` signatures. Planning-only strike resolution may be private; actual `resolveStrike` and winner guards stay authoritative.

- [x] Add failing three-Cutter fixture: last building (1,4), enemies (1,1),(3,1),(5,1), players (3,4),(5,4) on 7x9 land. After first enemy moves to (1,3), both others must take useful legal movement while `winner === null` and all three have useful plans.
- [x] Add cases with an immediately winning plan followed by two accessible player targets; prevent the first action by removing its actor through a legal player action, and make it nonwinning by changing a legal board obstruction. Assert later announced attacks/actions remain useful, with no hidden retargeting.
- [x] Assert actual winning strike yields no later action, a disconnected enemy can wait, and existing ranged repositioning remains covered.
- [x] Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/enemy-ai.test.ts` then `node .test-dist/enemy-ai.test.js`. Expected: new idle regressions fail before production edit.
- [x] Keep terminal predictions out of shared speculative state in planning, movement projection and preview rendering, without dropping later intents. Preserve nonterminal coordination and live result guards.
- [x] Rerun focused command and `pnpm test`. Expected: zero failures. Commit `fix: keep enemies active before actual victory`.

### Task 2: Allied Pusher engine and normal-click controls

**Files:** `src/game.ts`, `src/interaction.ts`, `src/game.test.ts`, `src/interaction.test.ts`.
**Interfaces:** `attackableCells`, `attackForecast`, `attackOutcome`, `previewUnit` allow a same-team target only for ID 3; no signature changes. `chooseCell` accepts normal-click allied push through shared forecast validation.

- [x] Add failing tests for both teams and all allied unit IDs, one-cell displacement, zero direct damage, original actor costs, untouched recipient action flags (including already acted), water/bridge, blocked units/buildings/mountains/edge collisions and forecast purity. Assert other roles still reject deliberate friendly targets.
- [x] Add failing interaction tests: select Pusher, normally click adjacent ally, keep selected Pusher and execute push; first deselect Pusher to select the ally. Keep keyboard A/Enter, out-of-range selection and preview consequence behavior.
- [x] Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/game.test.ts src/interaction.test.ts` then `node --test .test-dist/game.test.js .test-dist/interaction.test.js`. Expected: added allied-target regressions fail.
- [x] Extend shared target eligibility and interaction rejection only; reuse existing combat, terrain effects, flags, rendering and animations.
- [x] Rerun focused command and `pnpm test`. Expected: zero failures. Commit `feat: allow pushers to push allied units`.

### Task 3: Useful enemy protective pushing

**Files:** `src/game.ts`, `src/enemy-ai.test.ts`.
**Interfaces:** Reuse `projectStrike` for private bounded threat evaluation. `bestEnemyAttack` retains target/score return shape and stable lexicographic ranking; offensive callers and movement evaluation share this selector.

- [x] Add failing deterministic protection test: enemy Pusher adjacent to an ally threatened by a player Cutter/water push; safe displacement reduces damage and is selected. Assert source state purity, conditional forecast, translated later allied intent and exact execution.
- [x] Cover no-benefit waiting, useful offensive pushes, unsafe water, safe bridge, blocked/lethal collision, burning landing and current-board changes. Assert no apparent protection is credited for replacing one lethal outcome with another.
- [x] Run Task 1 focused command. Expected: protective-support cases fail before code changes.
- [x] Evaluate maximum actual single-strike harm per player to the ally before/after candidate push; include applicable nearby blast/collision targets and ignore spent flags only in projected state. Require positive saved harm and surviving displacement; subtract any lost useful allied shot, then score alongside existing useful offense with victory/drowning priorities unchanged.
- [x] Rerun focused command and `pnpm test`. Expected: zero failures. Commit `feat: protect enemies with safe allied pushes`.

### Task 4: Clean terrain edges with browser proof

**Files:** `src/main.ts`, `src/style.css`, `tests/browser-server.mjs`, `tests/terrain-edges.html`.
**Interfaces:** Boundary markers derived from existing map row/column; only terrain sprite clipping changes. Keep projection, hit areas and overlay coordinates unchanged.

- [x] Add mixed forest/mountain perimeter fixture and browser assertions that sample opaque atlas base pixels outside the projected board surface. Include all four edges/corners, occupied cells, adjacent interior terrain and preserved relief.
- [x] Run `pnpm test:browser`, open `/tests/terrain-edges.html` in Google Chrome and capture before screenshot. Expected: visible overflow assertion fails on current CSS.
- [x] Apply boundary-specific masks to terrain alone, matching existing 10% upward sprite translation and .75 tile projection slope. Verify both terrain types and corners; do not shrink full-cell artwork or clip shared containers.
- [x] Run the fixture at desktop and narrow widths and 50%,100%,200% map zoom; inspect seams, side faces and elevated artwork. Expected: all checks pass and no visual truncation. Capture after screenshots.
- [x] Run `/tests/forest-fire.html` and `/tests/isometric.html` in Google Chrome. Expected: all reported checks pass. Run `pnpm test`, `pnpm lint`, `pnpm build`; commit `fix: contain terrain bases at board edges`.

### Task 5: End-to-end validation, review and integration

**Files:** `tests/tactical-support.html`, `tests/browser-server.mjs`, validation report, plan completion checkboxes.
**Interfaces:** Real fixture UI, no test-only production APIs. Existing fixture globals remain test-only.

- [x] Add/run Chrome scenarios for actual normal-click push, deselect/select, keyboard push, safe/water/bridge/collision previews and playback, protective enemy intention/execution, and three-enemy ongoing initiative. Use real UI event paths and live board assertions.
- [x] Open relevant existing Chrome scenarios (enemy-ai, enemy-hover, combat-preview, isometric, forest-fire); inspect displayed results and visuals, not server startup alone. Expected: zero failures.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Expected: all pass; identify the existing opt-in audio signal skip separately.
- [x] Record exact RED/GREEN evidence, browser results, before/after screenshot paths, implementation decisions and any limitation in `docs/validation/tactical-push-and-edges.md`.
- [x] Commit tests/evidence, request one fresh whole-branch review, resolve Important/Critical findings with focused RED/GREEN tests and whole-suite pass, and record any deferred minors or rulings.
## Local integration and final verification

1. Integrate latest local main into plan branch, rerun required gates if state changes, then local squash merge into main with `feat: add allied pushes and fix tactical board edges`.
2. Verify main with `pnpm test`, `pnpm lint`, `pnpm build`, check clean status and final SHA. Keep plan branch. Report implemented behavior, evidence, limitations and squash commit.

## Validation record

See `docs/validation/tactical-push-and-edges.md` for acceptance coverage, RED/GREEN evidence, Chrome results, screenshots and review decisions. Final local main verification is recorded by the completion workflow.
