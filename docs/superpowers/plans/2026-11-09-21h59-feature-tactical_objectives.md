# Tactical objectives implementation plan

> **For agentic workers:** Use `superpowers:executing-plans` task by task; the independent Medic regression may be delegated under `superpowers:dispatching-parallel-agents`. Track execution below.

**Goal:** Preserve curved Medic shots, add the approved fixed-route escort with recurring reinforcements, and make the enemy building recognizable and defended.

**Branch:** `maxime_a/2026_11_09/21h59_feature_tactical_objectives`

**Base commit:** `0b4cea923d9815704628b33ca1af9576494de0e3`

**Spec:** `../documents/my_request/request_model.md` relative to the repository root; user decisions in that file are approved. Follow `../readme_flow_implement.md` after this plan commit.

**Architecture:** Extend the existing mission state and turn generators in `src/game.ts`. Keep presentation in the existing renderer, CSS and combat playback. Reuse the existing building sprite with enemy tint and objective highlight; no new map object or artwork is introduced.

**Tech stack:** TypeScript, Vite, pnpm 10.20.0, native test runner, HTML browser fixtures in Google Chrome.

## Original request and scope

- Medic projectiles stay curved when a target leaves the aimed tile, with existing impact, effects and ammunition rules preserved.
- The escort starts in the enemy zone and extraction in the allied zone. Its route is fixed at mission creation, revealed only after the existing one-action adjacent dialogue. Preserve one automatic step per turn before enemy attacks.
- Only enemies can be pushed, one cell forward into a free passable tile. Blocked pushes and allied obstructions make the escort wait without changing its route; it resumes when freed.
- Enemies cannot attack the escort before dialogue. After dialogue, preserve future-position targeting and make forecasts agree with actual movement, including a blocked escort and pushed attackers.
- The first real escort step triggers 1–3 random ordinary enemy reinforcements immediately. Further waves occur at T+5, T+10, etc., independent of subsequent waiting. Dialogue, previews, redraws and repeated turn calls cannot create duplicate waves. Stop all waves at mission completion.
- The destruction objective is a red enemy building with restrained highlight in the enemy starting zone. Enemies prefer nearby positions but may leave to intercept soldiers. Preserve victory on target destruction.
- Preserve controls, settings, accessibility, other objectives and their reinforcement behavior. No dependencies, new unit types, top-down mode, unrelated refactor, publishing or remote Git operations.

## Global constraints

- Work only in `/Users/maxime/Documents/PROGRAMING/guillaume/nano-tactic-board-game`.
- Carte en 2D isométrique ; HUD et interface alignés à l'écran. Tile overlays follow the board projection.
- Use Node.js `^20.19.0` or `>=22.12.0` and pnpm `10.20.0`.
- Reuse existing artwork. If a new map asset becomes necessary, follow `../readme_flow_artwork.md` before integrating it.
- Preserve unrelated work. Local Git only; retain plan branch after authorized squash merge to `main`.
- No AI attribution in commits or PR text.

## Decisions and evidence

- Clean checkout on local `main`, so create the requested branch in place; no additional worktree is necessary.
- Zone definitions must reuse the board's existing allied deployment side (left quarter) and enemy side (right quarter). Reachable objective placement must respect buildings, mountains and unbridged water.
- Fix route once using terrain connectivity, ignoring temporary unit occupancy; movement checks occupancy each turn.
- Ordinary enemy types are IDs 0–4, matching the current reinforcement generator. Reuse injected random functions for deterministic tests.
- Reuse spawn blocking, damage, fire and reporting rules; first escort wave is generated and resolved at its first actual step, subsequent waves can use the existing one-turn announcement.
- Medic root cause reproduced: `intentPreview()` creates an invalid-target miss without `delivery`, causing generic straight rendering. Preserve delivery on this outcome; do not change the renderer or ammunition rules.
- No unresolved user gameplay decisions. Choose implementation details from existing patterns.
- Review ruling: preserve both allied and enemy pushes of the escort. If displaced off-route, it returns toward its last route waypoint before resuming the original route; this recovery never changes the stored mission route and does not permit detours around ordinary blockers.
- Review ruling: distant enemies must also use the escort's next planned tile as a tactical goal when no immediate attack is available, while strike forecasts continue to use its actual future position.

## Review focus

1. A locked Medic miss must retain dart geometry through preview and live animation, including target movement during flight (Task 1).
2. A fixed path obstructed by allied units, enemies, water, buildings or map edge must wait safely and resume without rerouting (Task 2).
3. Preview simulation must not mutate live escort position, random state, wave timing or spawn count; immediate waves must not duplicate (Task 2).
4. Generation on authored, narrow and random maps must keep objectives reachable and on their intended sides; extraction cancels attacks and waves (Tasks 2–3).
5. Route, target identity, keyboard/hover feedback and HUD must remain readable on mobile and under reduced motion (Task 3).

## Task 1: Preserve Medic projectile delivery

**Files:** `src/game.ts` (`intentPreview` only), `src/medic-interaction.test.ts`, `tests/medic.html`.

**Interfaces:** Existing `AttackForecast.delivery`, `enemyAttackPreviews(game)` and `enemyTurnActions(game, random)`; no new public interface.

- [x] Add failing regression tests: occupied dart target remains curved; locked target vacated before firing keeps `delivery: 'dart'`, cubic geometry, empty effects and unchanged ammunition in preview and actual execution. Preserve adjacent melee behavior.
- [x] Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/medic-interaction.test.ts && node --test .test-dist/medic-interaction.test.js`; confirm the expected missing-delivery failure.
- [x] Add the missing delivery using the existing distance rule, then rerun the focused tests. Expected: pass.
- [x] Extend the real browser fixture to verify stationary and vacated targets plus movement during dart travel. Parent runs Chrome validation with Task 3.
- [x] Commit only this task's files/lines after coordination with the parent executor.

## Task 2: Fixed escort route, enemy-only push, activation and waves

**Files:** `src/game.ts`, `src/objectives.test.ts`, new `src/escort.test.ts`, `package.json` test list if needed.

**Interfaces:** Add mission route state (`escortRoute: Position[]`) and the minimal persisted wave timing needed. Preserve `escortMovementPreview(game)` returning a single `move` action or null; extend its action only with push effects needed by existing playback. Renderer consumes the stored route and existing mission wave fields.

- [x] Add focused failing tests for enemy-side start/allied extraction, fixed connected route, hidden/inactive movement before talk, and immunity from direct and area enemy attacks before activation.
- [x] Add failing tests for enemy push into a free tile, allied blockage, occupied/water/mountain/building/edge push destinations, preview purity, waiting and resumption on the identical route. Assert no damage or displacement on an impossible push.
- [x] Add failing tests for first-wave timing T, no waves through T+4, next waves T+5 and T+10, inclusive random counts 1 and 3/types 0–4, delayed first step, later blockages, preview purity, repeated execution and terminal cancellation.
- [x] Run the new module with the same `tsc` flags as Task 1 and `node --test .test-dist/escort.test.js`; confirm missing behavior failures before production changes.
- [x] Implement route creation in `configureObjective`, persisted route lookup in `escortMovementPreview`, and atomic legal push/move in `escortTurnActions`. Reuse strike effects and turn playback; apply pushes identically in projected and live turns.
- [x] Filter/protect inactive escort in enemy targeting and effects while preserving soldier and other civilian attacks. Replan existing intents after dialogue so future escort interception is announced correctly.
- [x] Extend the existing reinforcement generator to support this elimination objective at T/T+5, keeping normal timed/survival schedules unchanged and live random generation outside preview simulation.
- [x] Adapt old objective tests only where placements or rerouting were explicitly replaced. Preserve dialogue costs, no direct escort control, future-position attack preview, loss conditions and extraction success assertions.
- [x] Run `pnpm test` (expected: all pass), then commit scoped engine/tests changes.

## Task 3: Objective placement, building defense and interface

**Files:** `src/game.ts` (placement/AI), `src/main.ts` (tile rendering), `src/style.css`, `src/interaction.ts`, `src/objectives.ts`, `src/objectives.test.ts`, `src/escort.test.ts`, `tests/objectives.html`, `tests/browser-server.mjs` only if fixture adaptation is needed.

**Interfaces:** Renderer consumes `game.mission.escortRoute`; `renderCell` receives a set of revealed route keys alongside the existing next-step marker. Existing objective/mission HUD retains every status, with reinforcement cadence added through current wave fields.

- [x] Add failing engine tests for enemy-zone reachable building placement, preference for guarding without a nearby attack, and interception outside the building neighborhood. Preserve existing boss guard behavior and building victory assertions.
- [x] Select/create the target in the enemy side, reusing existing fortress/house sprite. Make the existing objective class tint its sprite red and highlight its tile while preserving damage, selection and hover indicators.
- [x] Favor building proximity in enemy movement when tactical attacks are otherwise equal; permit a better intercept to leave the area. Avoid new AI abstractions.
- [x] Reveal the fixed route only after dialogue using a tile-bound overlay, preserve distinct extraction/next-step markers and add accessible route text. Keep HUD flat, mobile scrolling/zoom and reduced-motion behavior.
- [x] Update objective description/HUD to explain the fixed route and first/recurring reinforcements without removing health, dialogue or soldier-loss guidance.
- [x] Extend browser assertions for route hidden/revealed/stable, enemy start/allied extraction, push and waiting feedback, first-wave reporting, red objective appearance, hover/keyboard, 360px isometry and reduced motion. Adapt fixture speaker positioning to the new enemy-side escort rather than changing mission generation for tests.
- [x] Run focused objective/escort tests, `pnpm lint`, `pnpm build`; expected: pass.
- [x] Open `/tests/objectives.html`, `/tests/medic.html`, `/tests/isometric.html`, `/tests/tactical-flow.html`, `/tests/missions.html` in Google Chrome. Inspect actual PASS states and affected visuals; check reduced motion and 360px presentation. Commit implementation.

## Task 4: Review, integrate and verify

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` and record exit statuses plus browser results. Investigate failures from evidence; do not weaken unrelated assertions.
- [x] Get a fresh whole-branch review against the spec. Fix important issues with focused regression proof, update this plan with material rulings and actual verification evidence.
- [x] Merge latest local `main` into the plan branch; rerun required checks for integrated state. No merge if any required verification is missing.
- [x] Switch to `main`, `git merge --squash maxime_a/2026_11_09/21h59_feature_tactical_objectives`, commit `feat: improve escort and assault objectives`. Keep branch.
- [x] Verify resulting `main` with `pnpm test`, `pnpm lint`, `pnpm build`, plus fresh relevant Chrome checks. Report commit, results and limitations; do not deploy.

## Execution record

- Planning baseline: clean local main at recorded base; lint and build passed. Full test command running (deployment tests are slow). Browser fixture server running at `http://127.0.0.1:5174`; native Google Chrome is available, extension browser control is unavailable.

- Implementation evidence: frozen source passed `pnpm test` (44 pass, 1 existing opt-in SFX skip), `pnpm lint`, `pnpm build` and `git diff --check`. Independent review fixes were verified RED/GREEN; all 16 escort checks pass.
- Google Chrome: objectives 13/13 in normal and reduced motion; Medic 12/12 in normal and reduced motion; isometric 11/11; tactical flow 7/7; missions 10/10. Mobile HUD/route and red building inspected visually. Motion emulation reset and DevTools closed.
- Latest local main still equals the recorded base; `git merge main` reported already up to date.
- Execution ruling: shared engine and Medic edits are committed together to avoid staging incomplete shared-file changes; no scope expansion.

- Final audit correction: when no existing enemy building is available, exclude bridge tiles from objective placement. Regression observed RED (`expected 2, got 3`), then GREEN escort/objective modules; lint/build passed. First local squash: `b3b36a2`; correction follows the same plan branch.

- Final main verification on `b92cea8`: `pnpm test` passed (44 pass, 0 fail, 1 existing optional SFX signal skip); `pnpm lint` and `pnpm build` passed. Fresh Google Chrome checks on main: objectives 13/13 (normal), Medic 12/12 (normal). Reduced-motion and broader fixture results above remain valid; no game source changed afterward. Final metadata amendment records this evidence only.
