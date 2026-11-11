# Mission economy implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Steps use checkboxes for tracking.

**Goal:** Award and persist mission coins, show the balance and possible rewards on the world map, and reset player progress on New Game while preserving settings.

**Architecture:** Keep rewards in one typed configuration and calculate earnings from the existing final game state. Store all player progress in one versioned localStorage record, including an active mission token consumed atomically with its reward. Extend the existing screens and navigation without changing tactical rules.

**Tech Stack:** Existing TypeScript, Vite, CSS, Node tests and browser HTML fixtures; no dependencies.

**Spec:** `../../../../documents/my_request/request_model.md` and `../../../../documents/my_request/economical_system/economical_mission.md` (relative to this plan).

**Branch:** `maxime_a/2026_11_11/13h22_feature_mission_economy`

**Base commit:** `8a9a9f014612defc75367b3ef8d0b199ffd21660`

## Original request and scope

Implement the supplied economic prompt in full: 63 supplied values across seven objectives and three difficulties; cumulative primary, secondary and surviving-building rewards only on victory; no loss of existing coins on defeat or interrupted attempts; exactly-once credit across repeat renders and reloads. World map shows balance at the upper right and three possible gains in the mission card. New Game resets all player progress to zero, preserving audio and display settings. Restart exists only before the mission ends; completed missions lead to new missions in the same run.

Exclude purchases, shop, clinic, recruitment, new map artwork, server storage, full tactical-state saving and unrelated refactors. Keep existing Test/manual mission selection, controls, accessibility, playback and isometric presentation.

## Global constraints

- Work only inside this nano-tactic-board-game workspace. Use local Git only.
- Node.js `^20.19.0` or `>=22.12.0`; pnpm `10.20.0`; use existing dependencies.
- Use Google Chrome for browser testing, including real reported fixture results and visual inspection.
- Preserve all existing behavior assertions; adapt only expectations directly superseded by New Game and end-of-mission restart requirements.
- Flat HUD and screen-space UI; tactical board remains isometric. Coin icon is inline UI SVG, not a new map object.
- Never use `localStorage.clear()`; keep unrelated storage and audio/display preferences.
- No attribution in commit messages. Commit this plan before implementation, then locally squash verified implementation into main per `readme_flow_implement.md`.

## Evidence and implementation decisions

- Clean local main at the recorded base; work in its dedicated branch in this existing workspace. No worktree is necessary to protect unrelated edits.
- Baseline: `pnpm test` passes 47 tests, 0 failures, 1 optional decoded-audio check skipped; lint/build pass.
- Existing cells have no building-team field. Houses and fortresses are neutral/protected; the sole hostile building is the `destroy-building` target. Exclude that target and either defense objective's target from building earnings; do not infer ownership from a unit standing on a building or add a new affiliation system.
- Audio and zoom settings currently live in memory. New Game leaves these settings intact; adding preference persistence is outside this request.
- Preserve the manual Test path: Continue opens a fresh mission picker there; world missions return to three fresh world offers. Both create new missions, without restarting a completed mission.
- Missing/corrupt saves start safely at zero. Storage access/write failures keep play available with an explicit persistence warning. Rewards are integer-safe.

## Review focus

- Duplicate result rendering and reconstructing the save must never award the same active mission token twice.
- Interrupted/restarted, losing, unnamed test and ongoing missions must not earn unintended coins.
- Dead buildings, bridges, the hostile assault target and the protected defense target must not earn building coins; damaged surviving neutral buildings must.
- Corrupt, unavailable or quota-limited storage must not crash play or destroy unrelated data; New Game removes future player fields too.
- Rapid asynchronous world-map navigation, small viewports and keyboard focus must preserve accessible cards and correct per-mission reward values.

## Task 1: Reward calculation

**Files:** Create `src/economy.ts`, `src/economy.test.ts`; modify `package.json` test inputs.

**Interfaces:** Produce `getMissionRewards(objective: ObjectiveID, difficulty: Difficulty)` returning `{ primary, secondary, building }`; `missionEarnings(game: Game)` returning `{ primary, secondary, buildings, savedBuildings, total }`. Pure functions; no DOM, persistence or changes to game results.

- [x] Write failing tests using literal expected victory payouts for all 21 objective/difficulty combinations. Verify the exact supplied values through their observable payouts, secondary failure, all building exclusions, partial damage, defeat, interrupted/ongoing and unnamed games. Assert calculation does not mutate game state.
- [x] Run `pnpm test` and confirm the new reward module is missing, then implement the minimal module with the supplied 63 values and final `winner` / `secondaryObjective.failed` state.
- [x] Run `pnpm test`; expected 0 failures. Commit `feat: calculate mission rewards`.

## Task 2: Player save and exactly-once settlement

**Files:** Create `src/player-progress.ts`, `src/player-progress.test.ts`; modify `package.json` test inputs.

**Interfaces:** Consume `missionEarnings(Game)`. Produce `PLAYER_SAVE_KEY` and `PlayerProgress` with `coins`, `persistent`, `startMission(): string`, `completeMission(id: string | null, game: Game): void`, `reset(): void`. Constructor accepts a minimal Storage-compatible dependency or null; normal browser constructor safely acquires localStorage.

- [x] Write failing tests for zero/roundtrip balance, victory addition, no premature/loss credits, duplicate completion after reload, stale attempt tokens, restart then victory, reset of the entire record including unknown future fields, preservation of unrelated keys, malformed/negative/fractional/unsafe values and denied/quota storage.
- [x] Run `pnpm test`, expected missing progress module. Implement one `nano-tactic:player` versioned record with coins and active UUID. Persist coins and consumed active token in a single write. Validate decoded records. Catch storage failures and expose persistence availability; saturate at the safe-integer representation limit rather than corrupting coins.
- [x] Run `pnpm test`; expected 0 failures. Commit `feat: persist player mission progress`.

## Task 3: World map, game lifecycle and browser verification

**Files:** Modify `src/main.ts`, `src/world-map-screen.ts`, `src/world-map.css`, `src/style.css` only if result styling needs it; update `tests/menu-flow.html`, `tests/world-map-navigation.html`, `tests/world-map.html`, `tests/objectives.html`, `tests/difficulty.html` and the browser runner; add `tests/economy.html` and a minimal controlled frame/fixture in `tests/browser-server.mjs` as needed. Preserve other fixtures and behavior checks. The old draft-cancellation scenarios replayed completed missions; replace that superseded setup with unchanged completed-state checks followed by a fresh active mission, retaining all exact objective/team/difficulty/restart/resize assertions.

**Interfaces:** Consume `getMissionRewards`, `missionEarnings` and `PlayerProgress`. Extend world-screen `open(offers, coins, persistent)` with defaults preserving fixture callers. Main owns active mission tokens, begins them in `startMatch`, settles only once final results are displayed after playback, and presents result earnings.

- [x] Start `pnpm test:browser`. Establish Chrome baselines for world map, navigation, menu flow and result/playback behavior. Add browser checks for wallet, all 21 card reward combinations, no coins from inspection, win/loss/restart, reload idempotence and persistence, new-game reset with retained audio/display preferences, storage failure, desktop and 320 × 480 layout. Confirm new checks fail before wiring the UI.
- [x] Add accessible upper-right wallet (number followed by coin icon), a conditional-gains section in mission cards using the shared configuration, and persistence warning only on storage failure. Keep the launch control visible/reachable and existing card keyboard/mouse/touch behavior.
- [x] Enable menu New Game: reset progress and team/offer state, then open fresh world offers without touching audio/zoom. Guard async load cancellation. Start/settle tokens in existing mission flow; change result action to Continue, preserve manual Test next-mission selection, disable/guard completed-mission restart and resize paths. Add earned-coins result feedback without changing existing objectives or playback gating.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; expected all pass. In Chrome inspect the affected fixtures, their PASS summaries, real app desktop/mobile views, and save screenshots in `docs/screenshots/`. Commit `feat: show and award mission coins`.

## Final acceptance and integration

- [x] Review every prompt requirement against current code and tests; record browser results and screenshots in `docs/superpowers/validation/2026-11-11-mission_economy.md`.
- [x] Obtain one fresh whole-branch review. Fix important findings with focused RED→GREEN proof; rerun affected checks.
- Integrate latest local main into this branch. Once checks pass, locally squash into main with `feat: add mission economy`, retaining the plan branch.
- Run `pnpm test`, `pnpm lint`, `pnpm build` on resulting main and verify clean status; report commit SHA and any remaining limitations.
