# Tactical Building Defense Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task with TDD and a final independent review.

**Goal:** Deliver a playable building-defense battle with exact enemy attack intentions, predictable pushes/collisions/terrain, and accurate previews.

**Branch:** `maxime_a/2026_11_04/22h53_feature_tactical_building_defense`

**Base commit:** `a84b0ec31f47ea404e938d08742a65b2e0f4cbc5`

**Spec:** `../documents/my_request/request_model.md` (relative to application root); user confirmed anticipation, displacement/collisions/terrain, and building defense in conversation.

**Original request:** Read `readme_flow_plan.md`, then plan and implement all requests in `documents/my_request/request_model.md`, working only in this workspace.

**Architecture:** Extend the current game model and pure interaction helpers. Use one strike resolver for committed actions and cloned-state previews; record enemy intent by unit reference and relative target offset, preserving identity through displacement. Resolve attacks before enemy repositioning so all movement for the next round is visible before player input resumes.

**Tech stack:** Existing TypeScript, Vite, pnpm 10.20.0, native DOM and existing assert-based tests. No dependencies added.

## Global constraints

- Work in the existing application repository; clean local `main` permits an in-place feature branch without a separate worktree.
- Preserve map resizing, panning, keyboard navigation, selection portraits, and existing art.
- Retain movement of up to three orthogonal steps, allied passage, existing unit health/damage/range, and one movement plus one attack in either order.
- Replace capture/elimination/deadline victory rules with building defense; tests asserting replaced behavior must be updated, not accommodated with another game mode.
- No campaign, progression, multiplayer, unrelated redesign, new dependencies, network Git operations, or branch deletion.
- Two-space indentation, single-quoted TypeScript strings, no statement semicolons.
- Follow `../readme_flow_implement.md`: commit plan, implement on its branch, integrate local main, verify, squash locally to main, verify main again.

## Evidence and chosen assumptions

Steam reference https://store.steampowered.com/app/590380/Into_the_Breach/ explicitly describes telegraphed attacks, turn-based combat, and defending civilian buildings. https://subsetgames.com/itb.html returned HTTP 403 during research. The following are project adaptations, not claims about exact reference rules:

- Defend for **5 complete rounds**, keeping **at least one building** alive. Houses and fortress each have **4 HP**; bridges are not protected buildings. Lose immediately if all protected buildings or all player units are lost. Eliminating enemies or entering a fortress never grants early victory.
- Every unit attack pushes a surviving unit **one orthogonal cell** away. Choose the dominant axis of the attack; horizontal wins ties. A direct kill does not push.
- A unit, live building, mountain, or map edge blocks displacement: deal **1 collision damage** to the pushed unit and, where applicable, the blocking unit/building. No chain pushes. Destroyed buildings become traversable ruins.
- Unbridged water destroys a pushed unit; bridges remain safe. Land and forest remain safe; live houses/fortress block movement. Enemy and friendly fire use identical strike rules.
- Enemies lock attacks against cells, expressed as offsets relative to their attacker. Displacing an enemy translates its target; a dead attacker cancels its attack, an off-map target cancels, and an empty target misses. Never retarget during resolution.
- Resolve locked intentions in original row-major order, simulating earlier strikes when previewing later ones. Then advance the defense counter once. If battle continues, enemies move toward surviving buildings (players as fallback), choose next attacks, and hand control back to refreshed players. Initial enemies plan from their authored positions without a hidden movement phase.
- Keep existing map terrain/buildings and adjust two enemy starting positions near the player squad so pushes and the river are useful immediately.

No blocking decisions remain. These balancing values are initial defaults, not additional user-confirmed requirements.

## Review focus

1. A pushed/killed enemy must not shoot from its stale location or silently retarget (Task 2).
2. Later attacks must reflect preceding collisions, deaths, and displacement; previewing must never mutate live state (Tasks 1–2).
3. Final-round building destruction must defeat the player before survival can win; an interrupted generator must not double-count rounds (Task 2).
4. Pushes at map edges, into occupied cells, live/destroyed buildings, water, and bridges must preserve units and action flags correctly (Task 1).
5. Mouse/keyboard previews, restart during enemy animation, resize, and small screens must remain usable and show the same rules (Task 3).

## Task 1: Shared strike and displacement rules

**Files:** `src/game.ts`, `src/game.test.ts`.

**Interfaces:** Extend `GameCell` with building health and define exported strike outcome/effect types. Keep `attackForecast(game, from, to)` and `attack(game, from, to)` as the player-facing preview/commit pair. Add a shared internal resolver; forecast runs it on `structuredClone(game)`. Preserve `reachableCells`, `movementPath`, `attackRange`, `previewUnit`, `unitStatus`, and `hasAvailableActions` signatures.

- [x] Write focused failing tests with literal expectations: 4 direct damage plus a one-cell push, 1 extra collision damage to both units, building collision, blocked mountain/edge, water death, safe bridge, no push after a direct kill, exact preview/commit agreement and no preview mutation.
- [x] Run `pnpm test`; inspect expected assertion failures before production edits.
- [x] Implement building durability, traversal blocking, damage effects, deterministic push direction, and the shared resolver. Keep action validation and terminal-state guards.
- [x] Update replaced fixtures/rules and retain tests for allied passage, pathfinding, unit ranges, action budgets, and rejected commands.
- [x] Run `pnpm test` and commit `feat: add tactical displacement and collision rules`.

## Task 2: Locked intentions and defense mission

**Files:** `src/game.ts`, `src/game.test.ts`, `src/map.ts`, `src/map.test.ts`.

**Interfaces:** `Game` owns `enemyIntents`, completed defense rounds, current player turn and explicit result reason. Export `enemyAttackPreviews(game)` to return ordered projected attacks/waits, including source, target, strike effects and cancellation/miss status. Retain `endTurn`, `enemyTurnActions`, and `runEnemyTurn`; attack actions carry their complete outcome for UI feedback.

- [x] Write failing tests: initial visible target, no reroll after player movement, translated intent after push, dead attacker cancellation, friendly fire, ordered multi-strike preview matching actual results, target outside map/miss, building destruction, final-round defeat precedence, no early elimination/capture win, one counter increment and frozen terminal commands.
- [x] Run `pnpm test` and inspect expected failures.
- [x] Implement fixed intentions, building-prioritized enemy planning, strike-resolution then preparation movement, five-round victory and immediate loss conditions. Reuse current BFS for preparation movement and existing generator animation interface.
- [x] Adjust two authored enemy positions for immediate displacement/terrain opportunities; update map layout tests while retaining map/bridge/resize coverage.
- [x] Run `pnpm test` and commit `feat: add telegraphed building defense battles`.

## Task 3: Playable combat UI and final verification

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `src/main.ts`, `src/style.css`, this plan; screenshots in `docs/screenshots/`.

**Interfaces:** Extend `attackPreviewText` with complete strike consequences. Export small text helpers for ordered enemy intention descriptions, strike feedback and defense mission status. Main renders these from engine data, with target/source order markers, building HP and ruins. Keep `chooseCell`, existing controls, live regions and animation timers.

- [x] Write failing interaction tests for push/water/collateral forecast text, building target and friendly-fire announcements, defense win/loss status, and legal/illegal mouse and keyboard commands.
- [x] Run `pnpm test`; implement text helpers and interaction updates, then wire the mission HUD, ordered intent list, board badges, clear rules, previews, building damage and restart messages. Preserve fixed HUD layout with scrollable content.
- [x] Run `pnpm test` and `pnpm build`. No standalone lint script exists; TypeScript build is the configured static check.
- [x] Start Vite locally; manually exercise move/attack, water push, collision, enemy intent changes, enemy phase, full battle win/loss, restart, keyboard, resize, mobile layout and reduced motion. Capture screenshots of the changed interface. Add an end-to-end assert-based engine battle check if browser action constraints prevent a full outcome walkthrough; report exact limits.
- [x] Commit `feat: show defense objectives and exact combat previews`.
- [x] Request a final independent code review; fix important findings with a failing regression test first and rerun suite/build.
- [ ] Record validation evidence and any deviations below. Merge latest local `main` into branch; rerun tests/build after integration. Squash locally into `main` as `feat: add tactical building defense`, retain feature branch, and verify main again.

## Completion evidence

- Engine, interaction, map, navigation, panning and selection checks pass with `pnpm test` (6 test files). `pnpm build` passes. No lint script is configured; TypeScript performs static checks.
- Engine RED evidence: missing displacement/intent/defense assertions before implementation. UI RED evidence: missing water/collateral detail; keyboard target-retention regression failed before fix. Idle-defense regression failed with 6 building HP, then passed with 4 HP. A full authored winning strategy is also covered by an engine regression test.
- Independent read-only review of `a84b0ec..72a72c2` found one important keyboard preview issue. Fixed in `05ba60c` with RED→GREEN regression; native Chrome verified `P` focuses consequences, `Escape` returns, and the attack shortcut commits the forecast.
- Reviewer additionally compared ordered forecasts with resolved outcomes in 1,500 generated states, and compared interrupted/resumed generators at eight yield boundaries; no engine defect found.
- Native Chrome: final 4-HP mission won after five rounds with western house at 2/4 HP; previewed water push removed river-side enemy; successive pushes translated intentions and made attacks miss; blocked push caused the announced 1 collision damage to both participants; restart during enemy resolution cancelled old timers; 12×14 resize retained the mission; 390×844 layout and reduced-motion emulation inspected. Final idle playthrough lost on round four when the last building fell; New match restored all 4-HP buildings.
- Screenshots: `docs/screenshots/defense-overview.jpg`, `defense-water-preview.jpg`, `defense-victory.jpg`, and `defense-mobile.jpg`.
- Research limitation: the developer website returned HTTP 403; the linked Steam description was read successfully. No real mobile hardware or exhaustive balance study was used.
- Local integration and post-squash checks follow the final workflow step; the resulting Git history and final command output are the authoritative evidence.

## Decisions recorded during execution

- Tasks 1–2 were implemented in one engine RED→GREEN cycle because both replace the same combat fixtures and share the resolver. Existing result-text callers were updated with the model change rather than leaving invalid capture/deadline branches.
- Building durability changed from the initial 6 HP to 4 HP: the default map otherwise won by skipping every turn, with one building at 2 HP. The new idle-loss and active-defense-win regressions protect both playability boundaries.
- Existing Manhattan attacks continue through intervening terrain. Line of sight was not added; doing so would change the existing range contract and the selected tactics.
- One final review finding was fixed; no minor review findings were deferred. Other balancing values remain initial defaults and can be adjusted after playtesting.
