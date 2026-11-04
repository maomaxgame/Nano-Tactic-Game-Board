# Allied movement implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Allow both teams to cross allies without ending a move on an occupied cell.

**Architecture:** Keep breadth-first pathfinding and separate traversable cells from empty destinations. Share the terrain/team check between movement options and computer pathfinding; trim computer moves to the furthest empty cell within three steps.

**Tech Stack:** Existing TypeScript, Vite, pnpm 10.20.0, and assert-based tests; no new dependencies.

**Spec:** `../../../../documents/my_request/request_model.md` (workspace request, outside the front-end Git repository).

**Branch:** `maxime_a/2026_11_04/16h08_feature_allied_movement`

**Base commit:** `7c624a9352fc8bc299674aa5ae9d2abae45a522a`

## Request and scope

Original request: a team unit can pass through another team unit to move ahead, but cannot stop on it. The expanded spec applies this to both teams, counts every crossed cell toward three orthogonal steps, preserves crossed allies, and retains enemy/terrain blocking and all other rules.

Assumptions: all unit types follow the rule; allies remain traversable regardless of spent actions. Work stays in the current nano-tactic workspace, which contains both requested files; “nano-convoit” in the goal is treated as a naming mismatch, not a request to access another project. The clean checkout needs no additional worktree.

Exclusions: no swaps, stacking, attack changes, UI redesign, new dependencies, unrelated refactors, or remote Git operations. No unresolved behavior decisions.

## Global constraints

- Preserve three orthogonal steps, shortest legal paths, turn/action restrictions, terrain restrictions, and attacks.
- Enemy cells cannot be crossed or used as destinations; allied cells can only be intermediate path cells.
- Preserve crossed units, their health, and action flags.
- Preserve existing UI selection behavior; previews list empty destinations and animations include traversed allies.
- Follow existing two-space indentation, single quotes, and no TypeScript statement semicolons.

## Review focus

- An ally on impassable terrain must not open a route (terrain regression).
- An occupied third step must not make the computer skip an available shorter move (computer regression).
- An ally in attack range must not terminate computer pathfinding before an empty attack position (computer regression).
- Enemy inspection must use its own team without changing live state (preview regression).
- Fully occupied movement budgets must not overwrite units or create an invalid animation (computer regression).

## Task 1: Implement and verify allied passage

**Files:** Modify `src/game.ts`, `src/game.test.ts`, `src/interaction.test.ts`, and `docs/game-rules.md`. Inspect `src/interaction.ts` and `src/main.ts` callers; change only if integration tests or browser checks expose a need. No fixture, export, dependency, or configuration change is expected.

**Interfaces:** Preserve `reachableCells(game, from)`, `movementPath(game, from, to)`, `moveUnit(game, from, to)`, `previewUnit(game, from)`, and `enemyTurnActions(game)`. Keep returned movement paths orthogonal, excluding the source and including the destination.

- [x] Add tests for both teams and all corridor examples: `A F .` reaches column 2; `A F F .` reaches column 3; `A F . . .` reaches columns 2 and 3 but not 4; `A E .` cannot reach beyond the enemy. Assert occupied destinations and out-of-budget moves fail without mutation, allies retain object identity/state, and paths include allied cells.
- [x] Add terrain/bridge and shortest-path regressions, read-only previews for both teams, and a player interaction test asserting the animation path crosses an unchanged ally. Adjust the old occupied-cell test wording to distinguish passage from destinations.
- [x] Run `pnpm test`; expect an assertion failure for reaching an empty cell beyond an ally before production edits.
- [x] Replace the private empty-cell traversal check with a terrain/team traversal check, enqueue allies in `movementOptions`, and add only empty cells to returned destinations. Preserve all public signatures.
- [x] Add computer regressions: crossing allies to attack; shortening a move when step 3 is occupied; skipping occupied attack positions; waiting if all first three steps are occupied. Run `pnpm test`; expect computer assertions to fail before its pathfinding changes.
- [x] Apply the shared traversal check in `pathToEnemy`, accept only empty attack positions (or its starting cell), and choose the furthest empty destination within its first three steps. Yield only the actual traversed prefix.
- [x] Update movement paragraph in `docs/game-rules.md`. Run `pnpm test` and `pnpm build`; expect all tests and production build to pass. No standalone lint command is configured.
- [x] With a local Vite server, manually check previews, allied passage animation, occupied-cell selection, and computer movement in an available browser. Record any limitation.
- [x] Review the whole diff against every rule, commit implementation on this branch, integrate latest local `main`, and rerun validation.

**Final integration:** Squash merge locally and rerun `pnpm test` and `pnpm build` on `main`. Keep the plan branch.

## Acceptance criteria

All four corridor examples pass for both teams; terrain/enemies still block; allied cells count toward the move limit and never appear as legal endpoints. Rejected moves do not mutate state. Player/inspection previews and both animation routes agree with legal movement. Computer pathfinding crosses allies, stops on empty cells, and still attacks when possible. Tests, build, manual checks, documentation, and local integration are complete or explicitly reported as blocked.

## Evidence

- Baseline: `pnpm test` passes (6 test files), before changes.

- TDD: initial allied movement and player animation regressions failed on expected assertions, then passed after the shared traversal change. Computer regressions separately failed on an occupied third step and an occupied attack position before their fixes.
- Validation: `pnpm test` passes (48 assert-based scenarios across 6 test files); `pnpm build` and `git diff --check` pass.
- Browser: native Chrome at `http://127.0.0.1:5173/`. Moved Close combat from 5,5 to 7,6, then Medium range from 9,6 through that ally to 6,6. Preview offered 6,6 and excluded occupied 7,6; crossed ally retained 12 HP and Walked status. Clicking it selected it without moving either unit. End turn started computer movement (6,16 to 7,14). Movement animation routes for both teams are asserted in tests; intermediate animation frames were not captured manually.
- Final review: independent GPT-6.1 Terra xhigh reviewer found no actionable issues and judged the branch ready to merge. Intermediate animation appearance was not judged because no intermediate frames were captured; existing animation rendering is unchanged, exact route payloads are tested, and browser checks confirm movement results. Remaining risk: a transient visual artifact during allied crossing could escape these checks.
- Browser computer turn completed normally and returned control to the player; units reached 7,14, 10,13 (bridge), and 13,14.
- Latest local `main` integrated without changes; `pnpm test`, `pnpm build`, and `git diff --check` passed again before squash integration.
