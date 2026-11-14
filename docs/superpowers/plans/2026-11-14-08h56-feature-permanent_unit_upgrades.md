# Permanent unit upgrades, Groupe and shop implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement these tasks inline, with one fresh whole-branch review. Steps use checkbox syntax for tracking.

**Goal:** Implement every request in `../documents/my_request/request_model.md`: two permanent upgrade slots, stacking, Movement, visual Groupe and shop, all required badges and persistent effects.

**Branch:** `maxime_a/2026_11_14/08h56_feature_permanent_unit_upgrades`

**Base commit:** `bca8e0f5e79d5b38b9a43f6e06d5187d1f339463`

**Architecture:** Keep the existing progress, combat and dialog modules. Store optional `upgrades: [UpgradeID | null, UpgradeID | null]` on roster and combat units, migrate legacy `upgrade` without reapplying health, and centralize upgrade metadata/counting and badge rendering. Explicit slot identity makes confirmations stale-safe and allows either empty slot to be filled first.

**Tech Stack:** Existing TypeScript, Vite, CSS, Node assertions, native HTML dialogs, headless Google Chrome. No dependency additions.

**Spec:** `../documents/my_request/request_model.md` (French request and all user clarifications).

## Original request and scope

- Movement adds one tile per copy to any player unit; no extra movement action.
- Each unit has two slots, accepting identical or different upgrades; identical bonuses stack (+2 HP, +2 direct damage per target, +2 tiles for two copies). Protection/Power compatibility and collision rules stay unchanged.
- Inventory installation only, irreversible after confirmation, no replacement or transfer, no refunds on unit death. Management stays outside active missions; free inventory remains saleable.
- Groupe: horizontal unit portraits with two square slots; paginated visual inventory below; drag/drop plus keyboard/touch installation, confirmation/annulation, no invalid-drop or duplicate-confirmation consumption.
- Shared blue PV+, red D+, green M+ badges in Groupe, shop, world unit information, mission selection and mission information. Keep accessible names, statuses, health, focus, warnings and controls.
- Movement sold in shop. Equal buy/sell prices: Protection 25, Power/Dégâts 30, Movement 20 coins. Shop shows badges, descriptions, stock, prices and transaction feedback.
- Preserve old progression, inventories, equipped upgrades, health and active mission resumption; effects must not multiply on reload.
- Exclusions: no new artwork or map objects, no dependencies, no unrelated game rules, no top-down mode, no remote Git or publication. Local squash merge into main follows `../readme_flow_implement.md`.

## Assumptions and resolved decisions

All gameplay questions were answered by the user. Keep the existing Power identifier `power` and its compatibility with Cutter/Rifle/Grenade. Use explicit null slots; units with no upgrades may omit the field. Bump save version from 3 to 4, migrate version 3 including initial mission snapshots, retain the existing treatment of unsupported versions 1/2. A confirmation always records unit ID, upgrade ID and slot index; closing/cancelling changes nothing. Inventory page size is two upgrade types, with previous/next controls and page indicator; this makes all three types reachable even on narrow screens.

## Global constraints

- Work only within nano-tactic-board-game; local Git only. Preserve unrelated work.
- Two-space indentation; TypeScript single quotes and no semicolons; CSS semicolons.
- Node ^20.19.0 or >=22.12.0, pnpm 10.20.0.
- Keep 2D isometric board and flat HUD/menu presentation.
- Preserve applicable behavioral assertions; replace assertions for deliberately removed equipment behavior with assertions for the new rules.
- Google Chrome tests with BGM/SFX muted; status sounds remain separate.
- Commit messages and PR text have no attribution.

## Review focus

- Stale confirmations, full slots, depleted inventory and active missions must refuse atomically.
- Corrupt loadouts and mixed legacy/new save fields must not create inventory or health.
- Old active missions must migrate together with the roster and resume without duplicate bonuses.
- Health/cure caps, Grenade splash and movement forecasts must use stacked per-unit bonuses, leaving collisions and base stats intact.
- Narrow screens, empty inventories, keyboard focus, Escape and touch/click alternatives must preserve access to every applicable command and status.

## Task 1: Upgrade data, save migration, commerce and combat

**Files:** `src/upgrades.ts`, `src/game.ts`, `src/player-progress.ts`, `src/interaction.ts`, `src/service-test-progress.ts`; tests `src/upgrades.test.ts`, `src/player-upgrades.test.ts`, and affected existing fixtures/tests.

**Interfaces:** Produce `UpgradeSlots`, `UpgradeLoadout`, `UPGRADE_IDS`, metadata `price`/`badge`, `upgradeCount(unit, upgrade)`, `unitMovement(unit)`, and `equipUpgrade(id, upgrade, slot: 0 | 1): string | null`. Keep remove/transfer entry points rejecting permanent changes. Consumers in Task 2 read the same loadout and prices.

- [x] Add focused failing assertions for 25/30/20 buy/sell prices, identical/mixed two-slot installs, explicit-slot refusal and inventory conservation, no remove/transfer, no death refund, version-3 roster/mission migration, malformed saves and reloads. Extend combat checks to stacked health, direct/splash damage, movement paths and unchanged shared stats/collisions.
- [x] Run `pnpm test` and capture expected failures for old single-slot behavior and uniform prices before implementation.
- [x] Implement metadata and loadout helpers; apply bonuses at shared health, damage and movement calculations and textual unit effects.
- [x] Implement strict version-3 migration and version-4 validation, preserve active initial snapshot equality, exact purchase/sale prices and free inventory guards; install atomically into only the requested empty slot; discard dead units' loadouts.
- [x] Update typed service fixtures and affected callers/tests. Run `pnpm test`, `pnpm lint`, `pnpm build`; expected all pass. Commit atomically with Task 2 callers as `feat: add permanent stacked unit upgrades`, so the loadout type transition stays buildable.

## Task 2: Groupe, shop and shared badges

**Files:** `src/group-panel.ts`, `src/shop-panel.ts`, `src/upgrades-panel.css`, new `src/upgrade-badges.ts`, targeted `src/main.ts` display sites; browser tests `tests/upgrades.html`.

**Interfaces:** Consume Task 1 loadouts, `unitMovement` and explicit-slot install API. Produce shared badge markup for static upgrade IDs, two square slot buttons per roster unit, paginated inventory buttons and confirmation dialog.

- [x] Update browser assertions first: new prices, two slots including identical/mixed combinations, drag/drop and click/keyboard paths, cancelled/escaped/stale/duplicate confirmation, mission lock, no obsolete commands, opaque roster IDs, patients and focus, pagination and empty inventories, named badges in all three contexts. Run headless Chrome against `tests/upgrades.html` and confirm expected failure against old interface.
- [x] Add shared accessible badge rendering and restrained CSS using current menu tokens. Render horizontal unit cards and two square slots, then a two-item inventory pager beneath; expose descriptions/compatibility without requiring color.
- [x] Implement drag/drop and click/touch/keyboard selection using the same confirmation. Capture IDs and slot explicitly, revalidate after confirming, clear pending state on every close and never consume on cancelled/invalid operations.
- [x] Show three shop cards with permanent descriptions, per-type prices, free/equipped counts and existing purchase/sale statuses. Remove obsolete removal and uniform-price copy.
- [x] Show both badges and effective movement/statistics in world/deployment/mission unit cards and information. Preserve focus, HP meters, Medic/poison details and isometric rendering.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, and headless Chrome upgrades/clinic/services/campaign/deployment/movement/combat/menu scenarios. Inspect desktop/mobile screenshots. Include the interface changes in the atomic implementation commit shared with Task 1.

## Task 3: Completion audit and local integration

**Files:** Plan progress, any corrections proven necessary by review; visual artifacts in `../documents/my_request/previews/permanent-upgrades/`.

- [x] Audit every numbered request against current implementation and real test evidence. Record browser outcomes and screenshots; a running fixture server alone is not a pass.
- [x] Request one fresh whole-branch review using the approved GPT-6.1 Terra xhigh reviewer. Fix important findings with focused failing/passing regression checks and rerun suite. Record decisions in the execution ledger.
- [ ] Commit all task changes. Merge latest local main into plan branch and rerun applicable `pnpm test`, `pnpm lint`, `pnpm build` and affected Chrome checks if integration changes code.
- [ ] Squash merge locally into main using `feat: add permanent unit upgrades`, preserve plan branch, and verify resulting main with `pnpm test`, `pnpm lint`, `pnpm build` and Chrome upgrades scenario.
- [ ] Report implemented behavior, exact verification results, screenshots, limits and squash SHA; complete goal only after full evidence audit.

## Validation commands

From `nano-tactic-game-board-front/`:

- `pnpm test` — existing complete Node/assertion suite, including upgraded regression modules.
- `pnpm lint` — zero warnings/errors.
- `pnpm build` — type-check and production bundle.
- `pnpm test:browser` — fixture server on 127.0.0.1:5174.
- Headless Google Chrome with `--mute-audio`, isolated profile within the workspace, opening `/tests/upgrades.html`, `/tests/clinic.html`, `/tests/services.html`, `/tests/services-integration.html`, `/tests/campaign.html`, `/tests/deployment.html`, `/tests/movement-planning.html`, `/tests/combat-preview.html`, `/tests/menu-flow.html` and `/tests/menu-layout.html`; inspect each page's reported pass/fail status.
- Screenshots at 1280×720, 640×360 and 320×480 for Groupe/shop, and real mission unit information. Store under `../documents/my_request/previews/permanent-upgrades/`.


## Execution evidence before local integration

- Baseline: full Node suite 53 passed / 1 pre-existing optional audio signal check skipped; lint/build passed; old Chrome upgrades scenario passed.
- RED→GREEN: per-type prices and stacked HP, redesigned two-slot interface, closed-dialog late confirmation, and strict v3 schema migration.
- Final branch suite: 53 passed / 1 optional audio signal check skipped, zero failures; lint/build passed.
- Chrome: upgrades (6 groups), clinic (8), services, services integration, campaign (9), deployment (7), movement planning (10), combat preview (8), menu flow (8), menu layout all passed. Focus emulation is required for headless focus checks.
- Real native Enter/Escape and touch selection/confirmation passed at 320×480. Groupe/shop screenshots inspected at 1280×720, 640×360 and 320×480; mission selection and live battle screenshots inspected with both badges and effective movement.
- One fresh whole-branch review found an Important legacy-schema validation gap; its focused regression failed before the fix and passed afterward, followed by a green full suite. No deferred findings or declined-to-judge cases.
- Model and UI callers share an atomic implementation commit to keep the type transition buildable; tradeoff is a larger related review diff. No gameplay decisions remain unresolved.
- Artifacts and final post-merge audit: `../documents/my_request/previews/permanent-upgrades/`. The remaining integration steps are verified after this plan snapshot is committed; their actual results are recorded in `validation.txt`.
