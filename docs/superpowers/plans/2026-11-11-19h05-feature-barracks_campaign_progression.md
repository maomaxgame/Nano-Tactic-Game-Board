# Barracks and campaign progression implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add persistent recruitment, ordered service unlocks, weighted campaign missions and isolated service testing while preserving campaign restart and existing gameplay.

**Architecture:** Extend `PlayerProgress`, the existing owner of campaign units, coins and immutable mission snapshots. Keep recruitment in that model, mirror the clinic's native dialog for the barracks, and reuse both panels with an in-memory test progression. Keep the approved two-tent symbol as a small vector map marker.

**Tech Stack:** TypeScript, Vite, CSS, native HTML dialogs, existing assert-based Node tests and Google Chrome browser scenarios. No new dependencies.

**Spec:** `../../../../documents/my_request/request_model.md` from this plan's directory (workspace request); approved artwork: `../../../../documents/my_request/previews/world-map-caserne-preview-v2.png`.

**Branch:** `maxime_a/2026_11_11/19h05_feature_barracks_campaign_progression`

**Base commit:** `2d7f0623013aee9ef7895ab580b193bff99dd8fd`

**Execution:** Native implementation in this clean checkout's dedicated branch, then one independent review. The explicit request authorizes planning, implementation and the local squash merge described in `readme_flow_implement.md`; no remote operations.

## Original request and behavior

- Every new campaign starts with Pusher (3), Grenade (2), Rifle (1), full health and the existing zero coins. Resuming never resets units.
- First completed campaign combat, victory or defeat, unlocks barracks then clinic with short sequential reveal animations. Remember the reveal and respect reduced motion.
- Barracks sits to the right of Hélion, matching the approved pair of black, staggered triangular tents with visible entrances and a Caserne label.
- Generate three different unit types on unlock and each completed combat; prices: Pusher 50, Grenade 75, Cutter 100, Rifle 125, Medic 150. Each offer sells one instance of each type, without immediate replacement. Persist offers and sold states.
- Recruitment uses the existing wallet and unlimited persistent roster; duplicates are separate instances. Preserve four-unit deployment and all clinic rules.
- Test screen opens either service immediately with the same isolated 300-coin wallet, wounded test units and real business rules. Test purchases and care never write the campaign save.
- Mission difficulties for combat ranks 1–3: 75/25/0%; 4–8: 20/50/30%; 9+: 0/25/75%, ordered easy/medium/hard. Count victories and defeats exactly once, persist count, reset on new campaign, exclude test mode.
- No abandonment or switching campaign missions before a result. Closing and reopening restarts the same immutable initial mission without rewards, stock renewal or count changes.

## Global constraints

- Work only inside `nano-tactic-board-game`; local Git only. Preserve unrelated work and commits.
- Use Node.js `^20.19.0` or `>=22.12.0` and pnpm `10.20.0`; installed Node `v26.0.0` satisfies the floor.
- Two-space indentation; TypeScript single quotes and no semicolons. No speculative abstraction or dependency.
- Keep tactical rendering 2D isometric and HUD flat. No tactical art or mechanics change.
- Preserve controls, information, accessibility, error handling and all existing test assertions except those explicitly superseded by fixed starting units and weighted difficulty.
- No historical-save migration: use a new validated save version, with no guessed historic combat count.
- Existing immutable mission snapshots remain the restart authority; do not save mutable mid-combat state.
- New map symbol follows the approved concept/reference; keep vector source and record artwork provenance. Its reveal is a UI transform/opacity animation, not a new animated tactical building.

## Scope and exclusions

Expected changes: `src/player-progress.ts`, its tests, `src/world-map.ts` and tests, `src/world-map-screen.ts`, `src/world-map.css`, `src/main.ts`, `src/style.css`, `src/clinic-panel.ts`, `package.json`, `docs/artwork-prompts.md` and browser fixtures affected by save initialization or service visibility.

New files: `src/barracks-panel.ts`, `src/barracks-panel.css`, `src/assets/barracks-marker.svg`, `src/service-test-progress.ts` and test, and a tracked browser scenario covering the new flow. Retain the approved reference under `docs/artwork/barracks/` so the Git commit contains its visual provenance.

Exclude new currencies, roster limits, extra units, clinic redesign, save migrations, alternate tactical views, a new abandonment feature, deployment limits above four, and remote publication.

## Baseline and review focus

Baseline on the recorded base: `pnpm test` has 49 passed, 0 failed, 1 pre-existing optional signal test skipped; `pnpm lint` and `pnpm build` pass. Logs: ignored `logs/baseline-*.log`.

High-risk conditions, each covered by the owning task:

1. Stale result callbacks/reloaded tabs must not count, reward or refresh stock twice (Task 1).
2. Invalid saved stock, counts or reveal state must not create free purchases or bypass unlocks (Task 1).
3. Hidden/revealing markers must not take focus or corrupt responsive collision layout (Task 2).
4. Repeated opening of test panels must share the remaining wallet, never reseed it or touch campaign storage (Task 3).
5. Campaign settings or the test map entry must not bypass an active immutable mission, including after page reload (Tasks 3–4).

## Task 1: Persistent progression and difficulty

**Files:** Modify `src/player-progress.ts`, `src/player-progress.test.ts`, `src/world-map.ts`, `src/world-map.test.ts`.

**Interfaces:**
- Keep `new PlayerProgress(storage?)`, `reset(random?)`, `startMission`, `resumeMission`, `completeMission` and clinic APIs; retain the injected random function for deterministic stock generation rather than random starting units.
- Add `completedCombats`, `servicesUnlocked`, `servicesRevealed`, `barracksStock` getters, `markServicesRevealed(): void`, `recruitmentOffer(unitID: number): { cost: number, error: string | null }`, `recruit(unitID: number): string | null`.
- Export `RECRUITMENT_PRICES`, `createBarracksStock(random?: () => number)` and the validated save type/version for the test-mode factory.
- Extend `createWorldMissions(random?: () => number, completedCombats?: number)`; add `missionDifficulty(completedCombats: number, roll: number): Difficulty` for deterministic probability boundaries.

- [x] Write failing behavioral tests for fixed `[3,2,1]` starters, locked services, counter/stock creation on both outcomes, exact price and insufficient funds, sold-state persistence, duplicate owned types, no total roster cap, four-unit deployment, stale outcomes, malformed save fields and immutable restarts. Preserve the existing wound, care, reward and storage-denial assertions; seed their new fields through fixtures.
- [x] Run `pnpm test > logs/task-1-red.log 2>&1`; inspect the named assertion failures. Expected: new behavior fails against the base implementation.
- [x] Extend validated save state with completed count, three stock entries `{ unitID, sold }` after unlock and a remembered reveal flag. Use partial Fisher–Yates selection, no retry loop. Gate care and recruitment on unlock and no active mission; refresh before mutations; use existing write/error behavior. Starting units become `[3,2,1]`. Completing a valid active snapshot increments once and replaces stock once.
- [x] Test difficulty boundaries with literal cases: counts 0/2 at rolls .749999/.75; 3/7 at .199999/.2/.699999/.7; 8+ at .249999/.25. Check three offers and existing objective/secondary coverage across all phases.
- [x] Implement the weighted difficulty helper and use it when preparing world missions.
- [x] Run `pnpm test > logs/task-1-green.log 2>&1`. Expected: no failed tests, existing optional signal skip only. Commit `feat: add persistent recruitment and mission progression`.

## Task 2: Barracks dialog, map marker and service reveal

**Files:** Create `src/barracks-panel.ts`, `src/barracks-panel.css`, `src/assets/barracks-marker.svg`; modify `src/clinic-panel.ts`, `src/world-map-screen.ts`, `src/world-map.css`; add `tests/services.html`; update affected clinic/map fixtures and artwork documentation/reference.

**Interfaces:**
- `createBarracksPanel(host: HTMLElement, getProgress: () => PlayerProgress | undefined, changed: () => void, backLabel?: string)` returns `open(trigger: HTMLElement): void`, `close(restoreFocus?: boolean): void`, readonly `isOpen`, matching clinic behavior. Adapt the existing clinic to the same progression-provider parameter and optional footer label so both contexts use the current model without duplicate screens or dialogs.
- Extend world-map `open(offers, coins?, persistent?, progress?)` to select the current campaign/test progression while keeping existing callers compatible. Both dialogs resolve that same current progression; close one before opening the other.
- World-map marker coordinates: barracks about `left: 86%; top:31%`, clinic retains `13%;31%`. Layout must avoid labels/markers at supported sizes.

- [x] Add a browser scenario using real progress and dialogs. Assert locked services cannot be focused or opened, then complete a combat and assert ordered reveal, remembered state, correct marker, keyboard dialog opening/closing, price display, purchase feedback, sold state, insufficient funds and wallet updates. Run the scenario in Google Chrome to observe missing behavior.
- [x] Implement the native barracks dialog using the clinic's existing presentation, portraits, live status, scrollable content, close controls and focus restoration. List three stock entries with full health, price and sold/unavailable reasons.
- [x] Trace the approved two-tent pictogram into a small flat SVG and retain its reference/provenance. Do not introduce a new tactical sprite or raster dependency.
- [x] Add hidden service markers/legend entries, a one-time barracks-then-clinic reveal, and immediate display for reduced motion. Persist reveal consumption before animation; cancel timers/animations on close and never replay on reopen. Exclude hidden markers from layout and keyboard navigation.
- [x] Run `pnpm build` and the browser scenario; inspect desktop and 320×480/640×360 layouts, marker spacing, dialogs, focus and reduced motion. Expected: all scenario assertions pass, no clipped controls or overlapping labels. Commit `feat: add barracks and ordered service unlocks`.

## Task 3: Isolated test access and campaign integration

**Files:** Create `src/service-test-progress.ts` and `src/service-test-progress.test.ts`; modify `src/main.ts`, `src/style.css`, `src/clinic-panel.ts`, `package.json`, browser integration fixtures.

**Interfaces:**
- `createServiceTestProgress(): PlayerProgress` constructs the same validated progression against private in-memory storage, starts with 300 coins, unlocked services/stock and at least one wounded unit. No reads or writes to campaign localStorage.
- Both dialog factories accept an optional `idPrefix` after their footer label to keep map and Test dialog IDs distinct. Add `PlayerProgress.hasActiveMission` to enforce menu guards without cloning a mission.
- Create Test dialogs only when opened, preserving the initial combat DOM. `completePracticeCombat(game: Game): void` advances private Test care, stock and displayed rewards exactly once, sharing service advancement with campaign results. Never apply Test results to campaign progression.
- Existing Test mission picker gains Clinic/Caserne buttons and a test-wallet status. Panels share one factory instance for the current page's test session. Closing and reopening panels does not reseed it.
- World map uses the campaign progression in campaign mode and the isolated progression in test-map mode. Pass the appropriate completed count to world mission generation; keep test and campaign offer caches distinct or invalidate on mode switch.
- Key campaign offers on the saved completed-combat count as well as mode. Revalidate when choosing an already-visible mission and when launching from team selection, so another tab cannot leave old-tier offers usable.

- [x] Write failing factory tests: 300 initial coins, working purchase and care against the same remaining balance, wounded fixtures, repeat openings cannot seed coins, separate instances isolated, and campaign storage unchanged. Include the new test module in `pnpm test`.
- [x] Run `pnpm test > logs/task-3-red.log 2>&1`. Expected: test access/factory behavior is missing.
- [x] Implement the factory and real panel integration in the existing Test picker; make clinic footer context-correct when opened from Test. Show explicit test status rather than a campaign save claim.
- [x] Route world-map dialogs to the current progression, weight campaign offers using `completedCombats`, preserve all existing mission picker/test controls, and block access to another campaign mission while its snapshot is active. Preserve existing restart and quit guards and test-mode capabilities.
- [x] Extend the real-app browser scenario: both Test buttons work without combat, wallet persists between panels and test-map visits, campaign raw save remains byte-for-byte unchanged, recruits appear in campaign team selection with unique identities, four-unit cap holds, active mission cannot be abandoned or replaced, and reopening starts the same map/health/state.
- [x] Run `pnpm test > logs/task-3-green.log 2>&1`, `pnpm lint`, `pnpm build`, and the browser scenario in Chrome. Expected: all behavior assertions pass. Commit `feat: add isolated service testing and campaign flow`.

## Task 4: Acceptance audit, review and local integration

**Files:** Plan, `docs/validation/2026-11-11-barracks-campaign.md`, screenshots under `docs/screenshots/`, plus focused fixes justified by evidence.

- [x] Start `pnpm test:browser`; open relevant campaign, clinic, world-map navigation/layout and new services scenarios in Google Chrome. Read each reported result; a running server is not a pass. Preserve original scenario assertions while adapting fixtures to the new save/unlock requirements.
- [x] Capture final desktop world map showing the approved marker, mobile barracks and Test-service access. Record scenario results, commands and direct requirement-to-evidence mapping for all ten spec acceptance criteria in the validation document.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Expected: no failed checks; document the existing optional signal skip. Review the entire branch with one fresh reviewer; fix important findings with focused RED→GREEN proof and rerun affected checks.
- [x] Commit implementation and documentation on this plan branch. Merge the latest local `main` into it, preserving unrelated commits. Rerun required checks after integration.
- [x] Switch to local `main`, squash merge this branch and commit `feat: add barracks and campaign progression`. Keep the plan branch. Run `pnpm test`, `pnpm lint`, `pnpm build` on resulting `main` and confirm clean Git status.
- [x] Audit the original spec against current source, unit output, browser reports and screenshots. Mark the goal complete only if every requirement is proven. Report branch, plan, squash SHA, validation and remaining limitations.
