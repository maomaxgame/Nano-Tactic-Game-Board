# Rewards and campaign restart implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Implementation is explicitly authorized by the user and repository workflow.

**Goal:** Increase mission rewards and allow a confirmed new campaign after leaving an unfinished combat.

**Architecture:** Update the existing reward table, keeping `getMissionRewards()` as the source for previews and payouts. Remove only the new-campaign guards for active missions; reuse the existing confirmation dialog, `PlayerProgress.reset()`, timer cleanup, and stale mission identifier checks.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, existing assertion-based tests and Google Chrome browser fixtures. No new dependencies.

**Spec:** `../documents/my_request/request_model.md` (relative to the frontend repository root).

**Branch:** `maxime_a/2026_11_13/18h29_feature_rewards_new_game`

**Base commit:** `17728c56011c59a141e521cd5ac65a21976065f1`

## Request, scope and decisions

- Add 10 coins to each paid primary reward, 15 to each paid secondary reward, and 2 per eligible saved building, for all seven paid mission types and three difficulties. These are additive increases.
- The final `boss` pays zero, including squad bonuses. `mini-boss` receives all requested increases. Squad bonuses and reward eligibility stay unchanged.
- Existing coins are not recalculated. Preview, result breakdown, credited coins and balancing documentation must agree.
- A saved active mission must not disable “Nouvelle partie”. Preserve the existing warning, default cancellation focus, cancellation and Escape behavior. Only confirmation replaces the old campaign with the ordinary initial state and world map.
- Retain audio preferences, foreign storage and all unrelated mission locks. Abandoned missions and stale results cannot reward the new campaign.
- No changes to combat rules, prices, artwork, map projection, storage format, dependencies, or deployment. Only local Git operations; retain the plan branch after squash merge.
- Use the clean current checkout on a branch from local `main`; an additional worktree is unnecessary. No unresolved product decisions remain.

## Review focus

1. A saved combat after browser reload permits new campaign creation, while cancellation and Escape preserve the save byte for byte and allow continuation.
2. Reset during an active mission invalidates both current and stale `PlayerProgress` instances and any old UI result callback.
3. Both final-boss victories and defeats pay zero; mini-boss rewards increase for all three difficulties.
4. Existing balances and audio preferences survive reload and cancellation; confirmed reset alone clears campaign data.
5. Memory-only play and repeated result rendering remain supported without duplicate payouts.

## Task 1: Increase rewards and keep previews and payouts aligned

**Files:** `src/economy.ts`, `src/economy.test.ts`, `src/player-progress.test.ts`, `tests/economy.html`, `tests/panel-clarity.html`, and `../documents/my_request/economical_system/economical_mission.md`. Inspect other browser fixtures for reward-dependent assertions before editing.

**Interfaces:** Existing `getMissionRewards(objective, difficulty)`, `missionEarnings(game, initialUnitCount)`, and `PlayerProgress.completeMission(id, game)` keep their signatures.

- [x] Establish baseline: `pnpm test`, `pnpm lint`, `pnpm build`; run `http://127.0.0.1:5174/tests/browser-checks.html?world` in Google Chrome using `pnpm test:browser`.
- [x] Update literal expected values for all 21 combinations and persistence/credit assertions first. Example: 15/5/2 becomes 25/20/4 and two saved buildings pay 53, not 24. Hard two-unit reward becomes 94 + 10 = 104. Keep loss, failed secondary, building exclusions, zero final-boss rewards, squad bonuses and immutable calculation assertions.
- [x] Run `pnpm test`, redirect full output into `../documents/validation/rewards-new-game/red-rewards.log`. Expected: reward assertions fail on old amounts, with no compilation errors.
- [x] Change only the 63 paid values in the existing table. Update preview/payout browser literals and the external balancing document with the same amounts, including the unchanged final-boss exception.
- [x] Run `pnpm test`. Expected: all tests pass. Run economy and panel browser fixtures after both requested features are ready.
- [x] Commit tasks 1 and 2 together because they share payout and campaign fixtures: `11cb5e228fa708a4b7c21fdb5e89bae1c7f911d5` (`feat: increase rewards and allow campaign restart`).

## Task 2: Permit confirmed new campaign after an interrupted combat

**Files:** `src/main.ts`, `src/player-progress.test.ts`, `tests/campaign.html`, `tests/services-integration.html`.

**Interfaces:** Reuse `updateMainMenu()`, `startNewCampaign()`, existing dialog handlers and `PlayerProgress.reset(random?)`; keep `completeMission()` ownership checks and other active-mission locks.

- [x] Add browser assertions after saving and reloading a combat: “Nouvelle partie” is enabled; click opens the existing dialog without writing storage; cancellation and Escape retain the exact save and restore focus; “Continuer” still restores the same mission.
- [x] Add a confirmed active-mission replacement path covering initial coins/roster/progression, preserved preferences and foreign storage, no old mission or reward, and persistence after reload. Exercise an old result through the existing fixture API after reset, and a stale progress instance in the unit test.
- [x] Replace only obsolete browser assertions that forbid intentional new-campaign creation, retaining hidden-handler and Test/world-map access guards.
- [x] Run the affected campaign fixture in Chrome before changing production code. Expected: FAIL because the active mission still disables “Nouvelle partie”.
- [x] Remove the active-mission guards from the new-game button and `startNewCampaign()`, and its obsolete unavailable tooltip. Keep confirmation and existing cleanup/reset behavior. Change shared persistence code only if tests show a gap.
- [x] Run `pnpm test` and the campaign/services integration fixtures. Expected: all assertions pass, including exact cancellation and stale-result protection.
- [x] Included in the shared implementation commit recorded in task 1.

## Task 3: Verify, review, integrate and deliver

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` and the 18-scenario Chrome world/menu/campaign suite. Inspect mission previews and result panels plus the interrupted-combat confirmation visually. Save logs and screenshots under `../documents/validation/rewards-new-game/`.
- [x] Record actual verification results and deviations here. Independent whole-branch review completed without findings or deferred items.
- [x] Commit implementation and completed plan on the recorded branch. Latest local `main` merged into the task branch: already up to date; no code changes or conflicts.
- [ ] Squash merge into local `main` using `feat: improve mission rewards and campaign restart`. Keep the task branch and use no remote operations.
- [ ] Verify resulting `main` with `pnpm test`, `pnpm lint`, `pnpm build`, and browser fixtures against the final checkout. Check clean Git state and record squash SHA.
- [ ] Report behavior, validation, plan/branch and commit in French. Mention external documentation remains outside the frontend Git repository.

## Verification record

- Baseline: `pnpm test` → 51 passed, 0 failed, 1 existing optional audio signal test skipped; lint and build passed. The first 15 Chrome world scenarios passed before fixture edits reloaded Vite; the remaining three unrelated baseline scenarios were interrupted. The final suite must run without edits in flight.
- TDD rewards: full `pnpm test` failed on old payouts as expected. Updating the central table exposed additional old expectations in clinic memory balances and isolated Test rewards; those literal assertions were updated without weakening behavior coverage.
- TDD restart: Chrome campaign fixture failed at “nouvelle partie disponible malgré le combat sauvegardé”, then passed all 9 groups after removing four blocking lines. No persistence implementation changes were needed.
- Focused economy/progress/service suite: 3/3 passed. Final branch `pnpm test`: 51 passed, 0 failed, 1 same optional skip; lint/build passed.
- Balance audit: all 63 paid values have exactly the requested increments, all 9 final-boss values remain zero, all 21 external documentation rows match.
- Independent read-only review of `17728c5..11cb5e2`: no actionable findings; ready to merge subject to final checks; nothing declined or deferred.
- Development-only observation: the virtual browser fixture kept serving an old transformed `main.ts` after disk changes. Confirmed by checking the served source, then restarted the fixture server. No application workaround was added.
- Shared implementation commit replaces two planned commits to keep the payout/campaign test updates together.
- Full logs and browser evidence: `../documents/validation/rewards-new-game/`. Full branch Chrome suite passed 18/18 (normal motion), including 48 difficulty controls. Local integration and final main verification pending.

- User follow-up: persist muted browser tests by default in parent `AGENTS.md`; keep agent status sounds separate. Prefer headless Chrome and avoid native mouse control because it interrupts access to the Dock. Final checks will use a separate headless Chrome process with `--mute-audio`, without changing game audio defaults or weakening audio assertions.

- Pre-merge visual verification: separate Google Chrome headless with `--mute-audio` passed preview 25/20/4, byte-exact active-mission cancellation, confirmed replacement and actual credit of 53. Preview, confirmation and result screenshots were visually inspected; dialogs and reward details remain readable. Remaining integration steps below are executed after this pre-merge snapshot, with final outcomes saved in the external validation directory.
