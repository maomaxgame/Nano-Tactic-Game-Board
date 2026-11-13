# Combat Damage Adjustment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Increase only attacker-ally blocked enemy collision damage to 2 HP on both teams and reduce player reinforcement-block damage to 1 HP.

**Architecture:** Keep `resolveStrike(game, from, to): AttackForecast` as the shared source for combat, previews and AI projections. Reuse the existing team condition that protects the attacker's ally, applying 2 HP to the opposing pushed unit while preserving all other collision behavior. Change `SPAWN_BLOCK_DAMAGE` to 1 so reinforcement resolution and existing UI consumers remain synchronized.

**Tech Stack:** TypeScript, Vite, Node.js v26.0.0, pnpm 10.20.0, oxlint; headless Google Chrome with audio muted.

**Spec:** `../../../../documents/my_request/request_model.md` (relative to this plan).

**Branch:** `maxime_a/2026_11_13/20h30_fix_combat_damage`
**Base commit:** `ebf0351dfe7162d6689a714517c9d015f254fe91`

## Request and scope

- A pushes enemy B into C, an ally of A: B takes 2 collision HP in addition to any direct attack damage. Apply symmetrically to both teams.
- Preserve C's current immunity, blocked positions, action costs and ordinary collision damage (1 HP), free pushes, terrain and direct-kill behavior.
- A player unit on an announced enemy spawn takes 1 HP when the reinforcement resolves; the reinforcement stays canceled, even when that hit kills the blocker.
- Preserve warning timing, wave membership and cadence, enemy/terrain obstructions, objective results and animation order.
- Existing forecasts, damage feedback, accessible descriptions, reinforcement warnings and history must reflect actual damage.
- Exclude artwork, layout changes, new settings, new dependencies, deployment and remote Git operations.
- Both collision interpretations were confirmed by the user; no unresolved behavior decisions remain.

## Global Constraints

- Work only inside the nano-tactic-board-game workspace; preserve unrelated work.
- Follow `AGENTS.md`, `readme_flow_plan.md` and `readme_flow_implement.md`.
- Keep the 2D isometric board and flat HUD; no presentation redesign.
- Use local Git only; implementation authorizes squash merge into local main after required checks, retaining the plan branch.
- Google Chrome browser checks must run with BGM and SFX inaudible.

## Review Focus

- Both attacker teams and both zero-damage Pusher and damaging Cutter must receive the same collision rule.
- Lethal direct damage must skip collision; lethal collision must preserve the blocking ally and match the forecast.
- Ordinary terrain/edge/building/unit collisions and allied pushes must retain their current damage.
- Reinforcement blockers with 2 HP must survive at 1 HP; 1-HP blockers must die without allowing the canceled spawn.
- Reinforcement warnings, accessible tile cost, damage feedback, history and terminal-wave cancellation must stay consistent.

## Files and consumers

- Modify `src/game.ts`: shared strike resolution and reinforcement-block constant.
- Modify `src/game.test.ts`: both-team collision regression, clamp/death/direct-kill checks and existing Pusher expectation.
- Modify `src/tactical-flow.test.ts`: preserve the existing both-team comparison between ordinary collision and attacker-ally blocked collision.
- Modify `src/mission.test.ts`, `src/objectives.test.ts`, `src/difficulty.test.ts`, `src/escort.test.ts`: existing wave/block/death fixtures and explicit new damage expectations.
- Modify `src/interaction.test.ts`, `src/combat-animation.test.ts`: numeric warning assertions and reinforcement feedback fixtures.
- Modify `tests/combat-preview.html`, `tests/missions.html`, `tests/objectives.html`, `tests/difficulty.html`, `tests/hud-clarity.html`, `tests/browser-server.mjs`: preserve UI assertions and adjust damage/death/history fixtures to new rules.
- Inspect unchanged consumers `src/interaction.ts`, `src/main.ts` and AI strike projections in `src/game.ts`; they already use shared outcomes/constants.
- No exports, package scripts, dependencies or configuration changes expected.

### Task 1: Implement both damage adjustments and preserve their feedback

**Interfaces:** Consumes existing `attackForecast(game, from, to)`, `attackOutcome(game, from, to)`, `enemyTurnActions(game)` and shared `SPAWN_BLOCK_DAMAGE`. Produces the same interfaces with corrected damage; no new public API.

- [x] Record the clean baseline: `pnpm test`, `pnpm lint`, `pnpm build`. Expected: exit 0. Evidence: `../documents/verification/2026-11-13-20h30-combat_damage/baseline-*.log`.
- [x] Add a collision regression in `src/game.test.ts` for teams 0/1, attacker unit IDs 0/3, and remaining target HP after direct damage 0/1/2/3/12. Assert 2 collision HP capped to health, direct damage added separately, forecast purity/equality, no movement and no blocker damage. Update only the old Pusher collision expectation affected by this rule.
- [x] Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/game.test.ts`, then `node --test .test-dist/game.test.js`. Expected: failures on the new 2-HP collision assertions with the old engine.
- [x] In `resolveStrike`, reuse the existing opposing-target/attacker-ally team predicate once for the victim's 2-HP collision and blocker immunity. Preserve `COLLISION_DAMAGE = 1` for all other cases. Rerun the two commands above. Expected: pass.
- [x] Adapt reinforcement tests to 1 HP, preserving every existing wave/objective/death assertion. Use a 2-HP survivor in the assault block fixture and 1-HP blockers in lethal fixtures; update numeric HP, warning and history assertions.
- [x] Compile affected modules with `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/mission.test.ts src/objectives.test.ts src/difficulty.test.ts src/escort.test.ts src/interaction.test.ts src/combat-animation.test.ts`, then `node --test .test-dist/mission.test.js .test-dist/objectives.test.js .test-dist/difficulty.test.js .test-dist/escort.test.js .test-dist/interaction.test.js .test-dist/combat-animation.test.js`. Expected: failures on 1-HP assertions with the old reinforcement constant.
- [x] Set `SPAWN_BLOCK_DAMAGE = 1`. Rerun the two affected-module commands. Expected: pass.
- [x] Adapt browser assertions to collision 2 HP and spawn block 1 HP; change only the lethal reinforcement fixture from 2 to 1 HP. Assert the collision preview announces 2 damage and the ally remains unharmed.
- [x] Start `pnpm test:browser`. Run `node ../documents/verification/2026-11-13-20h30-combat_damage/chrome-checks.mjs combat-preview missions objectives tactical-support map-combat difficulty hud-clarity` using a temporary headless Chrome runner in that verification directory. Expected: all seven existing HTML scenarios report passed, no browser errors, audio muted. Inspect the collision preview and spawn-block feedback screenshots.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` and `git diff --check`. Expected: exit 0; the existing optional audio signal check may remain skipped.
- [x] Commit only the plan and related implementation/test files with `fix: adjust collision and reinforcement damage`. Complete the task ledger using `node --test .test-dist/game.test.js .test-dist/tactical-flow.test.js .test-dist/mission.test.js .test-dist/objectives.test.js .test-dist/difficulty.test.js .test-dist/escort.test.js .test-dist/interaction.test.js .test-dist/combat-animation.test.js`.

## Completion and integration

- Perform one independent whole-branch review against the spec, plan and baseline; fix any important findings with regression evidence.
- Integrate latest local `main` into the plan branch. Rerun required checks; no remote fetch/push.
- Squash merge into local `main`, commit with `fix: adjust collision and reinforcement damage`, retain the task branch.
- Verify `main` with `pnpm test`, `pnpm lint`, `pnpm build`, `git diff --check` and the same seven Chrome scenarios.
- Report implemented behavior, verification, limitations and squash commit SHA. Verification artifacts live at `../documents/verification/2026-11-13-20h30-combat_damage/`.

## Branch verification evidence

- Baseline and final branch full suite: 51 pass, 0 fail, 1 existing optional audio-signal check skipped; lint and build pass.
- Both requested behavior changes have recorded RED/GREEN regression runs.
- Seven muted Chrome scenarios passed all 110 checks, with no runtime errors; collision preview/result and spawn-block feedback screenshots inspected.
- Existing test contracts and behavioral assertions are retained; only affected damage/death fixtures changed.
