# Persistent squad implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Track checks below and evidence in the execution ledger.

**Goal:** Own three random distinct units, deploy one to four owned units, preserve wounds and losses, resume interrupted missions, and reward small victorious squads.

**Architecture:** Extend `PlayerProgress` with a versioned campaign save and an immutable initial mission snapshot. Keep combat in `game.ts`, reward calculation in `economy.ts`, and existing DOM dialogs in `main.ts`; reuse existing sprite assets. Campaign missions carry stable roster identities while Test scenarios remain separate.

**Tech Stack:** Existing TypeScript, Vite, pnpm, native HTML dialogs, localStorage. No new dependency or artwork.

**Spec:** `../documents/my_request/request_model.md` (relative to repository root).

**Branch:** `maxime_a/2026_11_11/15h00_feature_persistent_squad`

**Base commit:** `8af4dd75bed27e70ba2a67e6b1335531e813ad90`

## Global constraints

- Work only in this workspace, use local Git, preserve unrelated files and preferences.
- Start from latest local `main`; commit plan before implementation; retain branch after final squash into local `main`.
- Initial roster: 3 distinct playable types (Cutter, Rifle, Grenade, Pusher, Medic), full PV, 0 coins.
- Campaign deployment: 1–4 owned instances, no duplicates or free units. Initial roster supports 1–3.
- Permanent wounds and deaths after victories and defeats; reserves unchanged. Empty total roster ends campaign permanently and returns to main menu.
- No mission abandonment; restarting or Continue after reload restores the same initial mission, units and PV. Completed missions and lost campaigns cannot restart.
- Main menu first on load; Continue first only for an active campaign. Replacing a campaign requires the exact French warning and explicit confirmation; cancel changes nothing.
- Easy bonuses for 1/2/3/4 units: 5/0/0/0; medium: 10/5/0/0; hard: 20/10/0/0. Count initial deployment, pay once on victory, stack existing rewards.
- Reset previous save format once; preserve new progression, preferences and foreign storage. No legacy migration.
- Clinic and barracks deferred. Test modes stay usable without changing campaign data.
- Keep 2D isometric board, flat HUD, accessibility and existing controls. Use Google Chrome for browser checks.

## Original request and scope

Implement all eight sections of the spec: initial roster, Continue/new-game confirmation, visual owned-unit selection, persistent PV, restart and irreversible game over, persistence and legacy reset, small-group reward, automated and browser validation. No recruitment, between-mission healing, new assets, online service, publication or remote Git operations.

## Assumptions and decisions

- User has authorized planning, implementation and local squash integration. Execute directly on the dedicated branch; clean checkout needs no second worktree.
- Opening/reloading shows the main menu; Continue restores an active mission at its initial deployment state.
- Serialize the initial deployment state, not a mid-turn game. Rebuild enemy intent references on restoration because JSON does not preserve object identity.
- Campaign map-size regeneration would bypass the fixed mission/restart rules. Retain map-size controls in Test mode and disable them during campaign missions; retain audio and other useful settings.
- No unresolved gameplay decision blocks this plan.

## Review focus

- Corrupt or unavailable localStorage: reject unsafe data, warn, keep an in-memory campaign playable.
- JSON snapshot hydration: enemy intents must reference restored map units, not detached copies.
- Stale/completed result tokens: cannot pay twice, resurrect dead units or overwrite a newer campaign.
- Defeat with reserves versus total loss: campaign can continue only when at least one owned unit survives.
- Hidden alternate controls (resize, quit, test screens): cannot abandon or mutate an active campaign.

### Task 1: Campaign model and rewards

**Files:** `src/player-progress.ts`, `src/player-progress.test.ts`, `src/economy.ts`, `src/economy.test.ts`, `src/game.ts`.

**Interfaces:**
- `RosterUnit = { id: string, unitID: 0 | 1 | 2 | 3 | 4, health: number }`.
- `GameUnit.rosterId?: string` keeps campaign identity through deployment, movement and combat; `Game.campaign?: boolean` makes defeat depend on owned soldiers instead of protected civilians only for campaigns.
- `PlayerProgress.units`, `.hasGame`, `.gameOver`, `.coins`, `.persistent` expose campaign state.
- `reset(random?: () => number): void` creates a new campaign; `startMission(game: Game, unitIds: readonly string[]): { id: string, game: Game }` validates selection and records initial state; `resumeMission(): { id: string, game: Game } | null` returns a fresh restored attempt; `completeMission(id: string | null, game: Game): void` settles once.
- `squadBonus(difficulty: Difficulty, count: number): number`; `missionEarnings(game: Game, initialUnitCount?: number)` adds a separate `squad` field, keeping all existing base rewards and default Test payouts unchanged.
- Export existing `planEnemyAttacks(game: Game): void` to restore snapshot references.

- [x] Write/adjust focused model tests, retaining existing economy, stale-token, reset, corruption, storage-failure and balance-limit assertions. Add roster distinctness/full-PV/stable-identity, selection 0/1/4/5/foreign/duplicate, wound and loss persistence on both outcomes, reserve survival, terminal loss, restart isolation, JSON round-trip and enemy-intent identity checks. Assert no legacy save resumes and preferences survive.
- [x] Add literal bonus matrix assertions, losing/ongoing zero payout and hard two-unit victory with one survivor still +10. Run focused TypeScript compilation/tests; expected RED for missing campaign state and reward behavior.
- [x] Implement the interfaces using existing patterns. Validate persisted schema at read boundary; store completed outcome and clear active snapshot together before UI shows result. Keep storage denial/quota fallback.
- [x] Run `pnpm test` (expected zero failures), review diff, commit `feat: persist campaign squads and mission bonuses`.

### Task 2: Campaign UI and browser behavior

**Files:** `src/main.ts`, `src/style.css`, `src/world-map-screen.ts`, `tests/browser-server.mjs`, `tests/economy.html`, `tests/menu-flow.html`, `tests/world-map-navigation.html`, new `tests/campaign.html` (reuse economy frame loader).

**Interfaces:** Consume Task 1 campaign API; use an explicit campaign-mode flag so all Test entry points avoid campaign writes. Keep existing Test picker behavior and fixture APIs except justified campaign additions.

- [x] Add browser assertions for Continue visibility/order, exact confirmation and cancellation with byte-identical saved data, owned miniatures/PV, 1–3 initial choices, selected marker and bonus preview, exact deployment identity/PV, no quit/resize bypass, restart/F5/Continue, wounded next mission, reserve defeat, irreversible total loss and unchanged campaign during Test. Run in Chrome; expected RED before UI implementation.
- [x] Add Continue and an accessible replacement dialog. Populate campaign cards from roster with existing sprite classes and explicit selection marks. Allow 1–4 owned instances; retain four-class Test selection.
- [x] Start/resume campaign attempts through `PlayerProgress`; keep generic `startMatch` presentation shared. Settle a result as soon as combat winner is known, before animations/bilan; preserve terminal loss on reload. Show game-over message in main menu and hide Continue.
- [x] Disable campaign abandonment/regeneration controls while keeping Test controls and audio settings. Show squad bonus in selection and result. Update world-card hint.
- [x] Adapt existing economy browser checks without weakening base-reward, cancellation, payout-once, preferences, reload or denied-storage assertions. Run campaign/economy/deployment/objective fixtures in Chrome and inspect desktop/narrow UI.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` (expected zero failures), commit `feat: add campaign continuation and owned unit selection`.

### Task 3: Review, evidence and local integration

**Files:** Plan checkboxes and `docs/superpowers/validation/2026-11-11-persistent_squad.md`; screenshots under `docs/screenshots/` when available.

- [x] Record requirement-by-requirement automated/browser evidence, baseline and any limitations. Baseline: test 49 pass / 0 fail / 1 optional audio-signal skip; lint/build pass; Chrome economy fixture passes 4 groups.
- [x] Dispatch one fresh whole-branch reviewer using `gpt-6.1-terra` with `xhigh` reasoning, per allowed model list. Review against full spec and Review Focus. Fix important findings with a focused RED→GREEN regression check and rerun affected/full required checks.
- [x] Commit validation evidence. Merge latest local `main` into plan branch, resolve if needed, rerun required checks after integration.
- [x] Switch to local `main`, squash completed branch, commit `feat: add persistent campaign squads`. Run `pnpm test`, `pnpm lint`, `pnpm build` on resulting `main`, and revisit Chrome campaign/economy results. Keep plan branch.

## Exact validation commands

From `nano-tactic-game-board-front/`:

```sh
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

`test:browser` only starts the server: open `http://127.0.0.1:5174/tests/campaign.html`, `/tests/economy.html`, `/tests/deployment.html`, `/tests/missions.html` in Google Chrome and inspect PASS results and affected screens. Focused model loop: `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/player-progress.test.ts src/economy.test.ts && node --test .test-dist/player-progress.test.js .test-dist/economy.test.js`.
