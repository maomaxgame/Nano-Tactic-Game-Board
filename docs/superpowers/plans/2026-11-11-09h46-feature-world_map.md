# World Map Mission Selection Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. The user explicitly requested planning and implementation; continue after the plan commit.

**Goal:** Add the separate “test map-monde” entry and a lightweight illustrated world with three stable random missions, capital markers and accessible mission cards.

**Architecture:** Reuse `createScenario`, `createGame`, objective/difficulty catalogs and the existing team/deployment flow. A small data module prepares three complete game snapshots; a lazy-loaded screen renders the stored world image and DOM overlays. Launch clones the selected snapshot so the advertised map and objectives cannot reroll.

**Tech Stack:** Existing TypeScript, Vite, native DOM/CSS and test runner. No new dependencies.

**Spec:** Workspace `documents/my_request/request_model.md`; reference `documents/my_request/Capture d’écran 2026-11-11 à 09.41.03.png`. Both live outside the frontend repository, one directory above it.

**Branch:** `maxime_a/2026_11_11/09h46_feature_world_map`

**Base commit:** `01cbe2e4057acb425f3717bfdc48f15a82ff1b7c`

## Request, scope and constraints

- Preserve all existing controls, objective/difficulty choices, audio settings, team selection, deployment, combat, restart, resizing and return paths. Keep “Test” unchanged; add exact label “test map-monde” immediately after it.
- Generate one original minimalist modern pixel-art world, subtly futuristic, using the supplied image as composition reference. Store its optimized image in `src/assets/`, maximum **1,000,000 bytes**. Keep larger generation sources outside runtime assets.
- Use six named regions with one fixed capital per region. All capital points remain visible; exactly three distinct capitals receive mission rings/highlights. Regions have no tactical effect.
- Offer existing random primary objective, difficulty and one secondary objective, with compatible generated terrain. Use three different primary objective IDs to avoid duplicate configurations without retry loops; difficulty may repeat.
- Cards open on hover, keyboard focus or touch. Include region, difficulty, actual primary/secondary conditions and an explicit launch action. Moving from point to card must preserve it; Escape dismisses it. Clamp cards to available space and support 320px screens.
- World background and overlays remain screen-aligned. Tactical boards stay 2D isometric. No campaign, progression, rewards, persistent player save, extra animation assets or dependencies.
- Generate offers on first entry and after leaving a mission, never from hover, selection, resizing or returning from team selection. World-mode restart restores the chosen prepared mission; manual Test retains its current regenerated restart.
- Run browser scenarios in Google Chrome. Preserve existing assertions when adapting the menu to its fourth button.

## Capability coverage and expected files

| Capability | Existing evidence | Changes / additional proof |
| --- | --- | --- |
| Menu, manual selection, team, restart, settings, quit | `tests/menu-flow.html` | Add fourth label to exact menu-order assertion; preserve every other assertion |
| Objectives, difficulty, secondary goals, map validity | `src/{objectives,difficulty,secondary,scenario,deployment}.test.ts` | `src/world-map.test.ts` exercises prepared offers across seeded generations |
| Mission previews and exact launch | `src/interaction.ts`, `src/main.ts` | `tests/world-map.html` compares preview metadata and initial deployment state |
| World artwork, loading, performance | Existing artwork log / Vite build | `src/assets/world-map.webp`, `docs/artwork-prompts.md`, asset budget check and browser resource checks |
| Responsive hover/touch/keyboard screen | Existing DOM/CSS patterns | `src/world-map-screen.ts`, `src/world-map.css`, dedicated browser fixture at desktop and 320 × 480 |

## Task 1: Prepared mission offers and tests

**Files:** create `src/world-map.ts`, `src/world-map.test.ts`; modify `package.json` test inputs.

**Interfaces:** Export `WORLD_REGIONS` (six stable IDs, names, normalized capital positions), `WorldMission` (`region`, prepared `game: Game`) and `createWorldMissions(random?: () => number): WorldMission[]`. Consumers read objective/difficulty from `game.mission` and secondary from `game.secondaryObjective`.

- [x] Write failing tests: exactly three distinct known regions and objectives; existing difficulty/secondary IDs; valid nonterminal deployment and playable escort route; repeatable injected randomness; independent snapshots; unchanged region definitions.
- [x] Run targeted TypeScript/Node test and confirm missing feature failure.
- [x] Implement sampling without replacement and reuse existing scenario/game generation. Prepare all mission parameters once.
- [x] Run targeted tests and existing objective/map/deployment tests; commit `feat: prepare world map mission offers`.

## Task 2: Stored world image and lightweight screen

**Files:** create `src/world-map-screen.ts`, `src/world-map.css`, `src/assets/world-map.webp`, artwork source documentation; update `docs/artwork-prompts.md`.

**Interfaces:** `createWorldMapScreen(host: HTMLElement, choose: (mission: WorldMission) => void, back: () => void)` returns `open(missions: WorldMission[]): void` and `close(): void`. The screen owns card interaction only; caller owns offer lifetime and gameplay.

- [x] Inspect supplied reference and existing palette. Generate a single static cartographic background with built-in ImageGen; retain prompt and generation source. This is a flat menu illustration, not a new tactical object/sprite: no isometric sprite or animation chain is applicable.
- [x] Inspect output, derive six stable region/capital positions on land, optimize raster and assert runtime file size ≤ 1,000,000 bytes. Keep exact source outside distributed assets.
- [x] Write browser fixture assertions for all capitals, three mission markers, matching card text, hover/focus/touch, Escape and bounds before implementing the screen.
- [x] Implement static DOM markers and CSS rings/glow, one reusable anchored card with mobile layout, failure feedback for image loading, native controls and reduced-motion support. No animation loop or image variants.
- [x] Commit `feat: add illustrated world map screen` after relevant checks.

## Task 3: Integrate menu and mission lifecycle

**Files:** modify `src/main.ts`, `tests/menu-flow.html`, `tests/browser-server.mjs`, `tests/browser-checks.html`; finish `tests/world-map.html`; add `tests/world-map-navigation.html` and `scripts/world-map-assets.test.mjs`.

**Interfaces:** Main lazily imports the screen on button activation. `startMatch(map: Cell[][], message: string, prepared?: Game)` clones an optional prepared snapshot and otherwise keeps existing behavior. Team back preserves offers. World-mode quit/new mission returns to a fresh series; world-screen back returns to the main menu and restores focus.

- [x] Observe new browser scenario fail on missing menu entry, then update only the existing menu-order assertion for the fourth button.
- [x] Add button, hidden host and guarded lazy screen initialization; preserve existing Test route and recover from load errors.
- [x] Route a chosen offer through existing four-class team selection into its exact prepared deployment. Retain manual controls, resizing and audio behavior.
- [x] Handle team back/cancel, card dismissal, restart, quit, result/new-mission and return focus; cancel old playback before leaving gameplay.
- [x] Run world-map/menu-flow/objectives/difficulty/tactical-flow/mission browser checks and unit suite. Commit `feat: connect world map mission flow`.

## Task 4: Verify, review and integrate locally

**Files:** update this checklist and create `docs/validation/2026-11-11-world-map.md` with authoritative results and asset sizes.

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; capture complete output in ignored scratch logs and inspect failures/summaries.
- [x] Start `pnpm test:browser`; open relevant `/tests/*.html` in Google Chrome and inspect final PASS results. Inspect actual screen at desktop and 320 × 480, keyboard and reduced-motion conditions.
- [x] Verify the image is absent from initial menu network resources, loads only on world entry, is reused during consultation/reentry and all added shipped assets total ≤ image budget plus small JS/CSS. Record actual measurements, not estimates.
- [x] Review full branch with a fresh reviewer; address material findings with focused regression checks. Confirm every specification requirement with current evidence.
- [ ] Commit validation, merge latest local `main` into plan branch, run affected checks, then locally squash merge into `main` per `readme_flow_implement.md`. Run required checks on resulting `main` and keep plan branch.

## Review Focus

- Full pre-generated game cloning must retain enemy intent/unit references and advertised secondary goal, with no new random rolls during launch.
- Hover-to-card transition, Escape and focus transfer must not reopen dismissed cards or strand keyboard users; mobile cards/buttons must remain visible.
- Fast repeated menu clicks and leaving during arrivals must not create duplicate offers/screens or let stale animation alter a later game.
- Three valid unique offers must terminate even with constant injected randomness; region geography must not bias tactical generation.
- Static image URL must not be eagerly requested, and large generation sources must not enter `dist/`.

## Execution evidence

- Baseline: `pnpm lint` and `pnpm build` pass; full `pnpm test` finished with 45 passes, 1 optional audio skip and no failures. Chrome menu-flow baseline: 8 checks pass.
- Browser fixture server required sandbox escalation to listen on loopback; it is running at `http://127.0.0.1:5174/`.

## Review corrections

- Fresh review found two material issues: normal Tab traversal could not reach every offer, and a pending lazy import could override another menu action. Both received failing Chrome regressions before correction. Tab/Maj+Tab now connects each capital to its card, and another menu button cancels the pending opening. No declined judgments or deferred minor findings.
- Legacy virtual-main browser fixtures also needed their dynamic imports rewritten to `/src/`; all existing behavior assertions are retained.
- Backgrounded iframe focus tests explicitly dispatch the matching focus event, as pointer tests do; native keyboard interaction remains part of manual visual validation.
