# Reduced-group rewards and main-menu SFX implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Track checkbox steps and verify the whole branch before merging locally.

**Goal:** Increase reduced-group victory bonuses and play exactly one existing `confirm` SFX per valid main-menu button activation.

**Branch:** `maxime_a/2026_11_15/09h46_feature_rebalance_squad_menu_sfx`

**Base commit:** `4aa87b4377505b6d5159c4facfa33a61eb37e067`

**Architecture:** Keep reward values in `squadBonus`; existing preview, result and settlement callers consume that function. Add confirmation playback only to menu paths without it, preserving playback already provided by `startMatch`, `startNewCampaign` and `openOptions`. Extend existing tests and use real browser fixtures for UI integration.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, existing assert-based Node tests and HTML scenarios, muted headless Google Chrome over CDP. No new dependency.

**Spec:** [Confirmed request](../../../../documents/my_request/request_model.md). Original request: increase reduced-group bonuses by 15 / 30 / 20 / 50 / 30 coins and add `confirm` SFX to main-menu buttons. User confirmed increases are additive and group size means units engaged at mission start.

## Global constraints

- Work only inside the nano-tactic-board-game workspace; use local Git only.
- New bonuses: easy `[20, 0, 0, 0]`, medium `[40, 25, 0, 0]`, hard `[70, 40, 0, 0]` for initial groups of 1–4 units. Invalid counts return zero.
- Victory only; final `boss` pays zero, mini-boss remains eligible. Other reward components remain unchanged.
- Preview, result and persisted coins must agree; rerender, return and reload must never repeat payment.
- Five menu buttons: Continue, New game, Options, Test, test world map. Preserve disabled states, keyboard access, destructive-action confirmation, channel mute, volume and `back` sounds.
- Preserve all existing behavior assertions. Keep map projection, artwork, UI layout, assets and dependencies unchanged.
- Existing checkout is clean. Use its plan branch in place; another worktree is unnecessary under the project workflow.
- Implementation and local squash merge into `main` are explicitly authorized. Keep the plan branch afterward.

## Scope and exclusions

Production changes: `src/economy.ts`, targeted menu handlers in `src/main.ts`.
Tests: `src/economy.test.ts`, `src/player-progress.test.ts`, `tests/campaign.html`, new focused `tests/squad-bonus.html` and `tests/menu-audio.html`, and optional audio tracking in `tests/economy-frame.html`.
Inspect existing callers in `src/player-progress.ts`, `src/main.ts` and audio behavior in `src/sfx.ts`; change them only if integration tests expose a task-related gap.
No economic migration, retroactive payment, survivor-based bonus, new audio engine, new assets, refactor, new setting or deployment.

## Assumptions and open decisions

No unresolved gameplay decision. Retain existing initial-unit counting and boss exclusion. Audio settings remain session-scoped as currently implemented. Mouse and native Enter/Space activation share click handlers.

## Review focus

- First user gesture must unlock audio and play confirmation once, excluding silent media priming.
- Continue with an active snapshot must not double the confirmation already played by `startMatch`.
- New game with an existing save must sound when opening its warning and preserve save until separately confirmed.
- Hard two-unit victory with one survivor must pay 40 bonus coins, using initial count, and never pay again after reload.
- Disabled Test/world-map buttons and muted/zero-volume effects must remain silent without losing navigation or channel preferences.

### Task 1: Rebalance reduced-group rewards

**Files:** `src/economy.ts`, the bonus preview in `src/main.ts`, `src/economy.test.ts`, `src/player-progress.test.ts`, `tests/campaign.html`, `tests/squad-bonus.html`.

**Interfaces:** Preserve `squadBonus(difficulty: Difficulty, count: number): number`, `missionEarnings(game: Game, initialUnitCount = 0)` and `PlayerProgress.completeMission(id, game)`. Existing callers need no new API.

- [x] Change literal payout expectations in existing tests to the specified 12 values. Expand invalid-count coverage and retain non-victory, immutable calculation and boss tests. Update hard two-unit settlement assertion from 104 to 134 coins (94 base + 40 bonus); assert identical persisted balance after duplicate result and reload.
- [x] Run `pnpm test`, saving RED output; expect reward assertions to fail because old amounts remain.
- [x] Change only the payout table in `squadBonus` to the three arrays above. Update existing campaign browser assertions from `+5` to `+20` without weakening behavior checks.
- [x] Browser RED evidence exposed an existing preview inconsistency: boss selection announced a positive bonus although settlement excludes it. Make its preview zero in `src/main.ts`, preserving boss eligibility rules.
- [x] Add a focused browser scenario using the existing economy fixture: verify all 12 preview cases, five positive payouts including a two-unit group reduced to one survivor, unchanged base components, final boss exclusion, single saved credit and reload stability. Exercise narrow and desktop layouts and save screenshots in the validation directory.
- [x] Run `pnpm test`; expect all tests passing. Run `node ../documents/validation/reduced-group-menu-sfx/browser-checks.mjs task1 squad-bonus campaign economy`; expect every scenario state `passed`.
- [x] Commit with `feat: rebalance reduced-group rewards` and record completed checks.

### Task 2: Complete main-menu confirmation sounds

**Files:** `src/main.ts`, `tests/menu-audio.html`, `tests/economy-frame.html` if tracking is needed. Reuse `src/sfx.ts` unchanged.

**Interfaces:** Existing `SoundEffects.play(cue)`, `setEnabled`, `setVolume`, `unlock`; existing menu click handlers and native button semantics. No shared interface with Task 1 beyond the unchanged browser economy fixture.

- [x] Add a browser scenario that tracks calls while forwarding to real `SoundEffects` and native media. Test every menu button, fresh and saved New game, Continue with and without an active mission, mouse and keyboard-generated clicks, disabled buttons, focus/hover, mute and volume. Check first-gesture native confirmation playback and retain `back` sounds and save-warning behavior.
- [x] Run `node ../documents/validation/reduced-group-menu-sfx/browser-checks.mjs task2-red menu-audio`; expect failure on a missing menu confirmation.
- [x] Add one `sounds.play('confirm')` to the New-game warning branch, Continue-without-snapshot branch, Test handler and world-map handler. Preserve existing calls on other paths; no delegated global audio handler or optional helper flag.
- [x] Run the focused scenario to GREEN. Use trusted CDP mouse and Enter/Space input to verify actual production navigation in muted Chrome, including fresh-page first interaction and saved campaign resume.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; expect exit 0. Run `node ../documents/validation/reduced-group-menu-sfx/browser-checks.mjs branch squad-bonus menu-audio campaign economy menu-flow audio-options`; expect all scenario states `passed` and no runtime errors.
- [x] Commit with `fix: complete main-menu confirmation sounds` and record evidence.

### Task 3: Review, integrate and verify

- [x] Review complete diff against the confirmed request with one independent reviewer. Fix relevant blocking findings with focused RED→GREEN proof; record any remaining limitation.
- [x] Merge latest local `main` into the plan branch. Rerun `pnpm test`, `pnpm lint`, `pnpm build` and the six browser scenarios above; require every check to pass.
- [x] Mark plan complete, commit validation notes, switch to `main`, squash merge the plan branch and commit `feat: rebalance squad bonuses and complete menu sounds`.
- [x] On resulting `main`, rerun the three required commands and six browser scenarios; inspect result and mobile preview screenshots. Verify clean Git status and report squash SHA, plan link, validation and limitations. Keep branch; do not push or deploy.

## Validation evidence

Store logs, browser JSON, screenshots and transient CDP scripts in `../documents/validation/reduced-group-menu-sfx/` (outside the application Git repository, within this workspace). Baseline uses the same tests and existing campaign/economy/menu-flow/audio-options scenarios before behavior changes. Browser server is `pnpm test:browser` on 127.0.0.1:5174; isolated Chrome uses port 9358 and `--mute-audio`.

## Execution record

Implemented and independently reviewed with no findings. Reward and menu tests were observed RED then GREEN. Baseline, branch and integrated checks passed; final main verification and squash SHA are recorded in `../documents/validation/reduced-group-menu-sfx/verification.md`. The optional SFX signal test remains opt-in; assets are unchanged.
