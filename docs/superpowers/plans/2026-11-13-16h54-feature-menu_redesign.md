# Tactical menu redesign implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Track completion below.

**Goal:** Give every existing menu a restrained strategy-game identity while preserving all capabilities, map artwork and combat HUD placement.

**Architecture:** Restyle existing selectors in the three existing stylesheets. Use scoped menu palette tokens, square command panels, compact heading bands and clear interaction states; keep native dialogs, event handlers and layout of the combat HUD. No new production components, dependencies, fonts or bitmap assets.

**Tech Stack:** TypeScript, CSS, Vite 8, pnpm 10.20.0, native HTML dialogs, Google Chrome.

**Spec:** `../../../../documents/my_request/request_model.md` from this plan's directory (workspace file outside the application Git repository). Read workspace `AGENTS.md`, `readme_flow_plan.md` and `readme_flow_implement.md` too.

**Branch:** `maxime_a/2026_11_13/16h54_feature_menu_redesign`
**Base commit:** `cffc8b708c7e9e54c108586fd53853318d5d625b`

## Original request and decisions

Read `./readme_flow_plan.md`, then plan and implement `./documents/my_request/request_model.md`, working only in this workspace. User explicitly approved retaining the combat HUD arrangement while permitting appearance changes.

Local Into the Breach screenshots have been inspected: dark surfaces, fine slate frames, rectangular controls, compact functional grouping, clear type hierarchy. Reuse those principles, without copying art. Palette: near-black/slate panels, pale readable text, muted green primary actions, amber rewards and existing difficulty/error colors. System sans-serif body and local monospace headings avoid font downloads.

Menu scope: main menu (with/without saved campaign), new-game confirmation and warnings; shared options/audio/history; test mission carousel with difficulty and test services; team selection and optional reward; clinic and barracks (campaign and Test); world mission briefing; in-combat gear menu; map-size form and its validation; victory/defeat reports and rewards.

Exclusions: map-world image, markers, reveal animations and map fitting; combat board, tiles, sprites, overlays, projection and HUD positions; gameplay, progress/save formats, audio behavior, new options/screens and unrelated refactors. World-map shell stays as-is except the briefing panel. UI remains flat; maps always remain 2D isometric.

Assumptions: current supported sizes are authoritative. Verify desktop at current Chrome window size and fixture viewports 1440×900, 768×1024, 320×480, 640×360 and existing short-height scenarios. No blocking unresolved decisions.

## Global constraints

- Work only within `nano-tactic-board-game/`; use local Git only.
- Preserve all existing controls, information, settings, accessibility and visual/audio feedback.
- Do not weaken or delete existing assertions. Add focused browser checks for layout gaps.
- CSS effects stay cheap; no new map objects or assets, no new dependencies.
- Keep keyboard focus visible and restored, native dialog Escape/cancel behavior, mouse/right-click navigation, carousel arrows, scroll access, disabled and selected states.
- Only menu-scoped control dimensions may change; combat HUD geometry remains unchanged.
- Node currently v26.0.0; pnpm 10.20.0. Node satisfies the repository's >=22.12.0 range.
- Screenshots/logs go to `../documents/my_request/previews/menu-redesign/`; keep them outside application commits.
- Follow implementation workflow through local squash merge into main once all required gates pass. Keep the plan branch.

## Existing capability coverage

| Capability / surface | Existing evidence to run before and after |
| --- | --- |
| Main menu, continue/new, confirmations, Test objectives/team, in-game menu, resize and focus return | `tests/menu-flow.html`, `tests/campaign.html`, `tests/difficulty.html` |
| Test-only wallet/services and campaign clinic/recruitment, purchases, warnings, close/focus, short screens | `tests/services.html`, `tests/services-integration.html`, `tests/panel-clarity.html`, `tests/clinic.html` |
| World briefings, rewards, boss, arrows and markers preserved | `tests/world-map-cards.html`, `tests/world-map-navigation.html`, `tests/world-map-viewport.html`, `tests/boss-campaign.html` |
| Audio channels/volume and short options scrolling | `tests/audio-options.html` |
| Reports, rewards, mission flow | `tests/economy.html`, `tests/missions.html` |
| Unchanged HUD, board, tactical indicators and keyboard access | `tests/hud-clarity.html`, `tests/tactical-readability.html`, `tests/isometric.html`, `tests/deployment.html` |
| Domain logic, saves, navigation, audio assets, deployment tooling | `pnpm test` |
| Type/unused checks, production bundle, lint | `pnpm lint`, `pnpm build` |

Baseline unit suite: exit 0, 51 passed, 1 existing opt-in audio signal test skipped. Lint and build exit 0. Full output saved in baseline logs. Fixture server requires audio/network sandbox escalation to listen locally; it runs at 127.0.0.1:5174. Vite emits a pre-existing dependency-scan warning about virtual test imports, while serving actual fixtures normally. Browser baseline remains to be recorded before any production changes.

## Review focus

1. Long French confirmation labels at 320px: all controls must wrap and remain reachable without horizontal overflow.
2. Native dialogs in short landscape viewports: scroll to every action; clinic/barracks footers stay accessible.
3. Selected, disabled and keyboard-focus states: distinguishable without removing text/ARIA meaning.
4. Lazy world/service CSS: consistent menu look regardless of whether world screen has loaded, with no changes to map artwork or dimensions.
5. Shared button styles: combat controls retain their rectangles and positions; preserve tile-bound indicators and map projection.

## Task 1: Capture baseline and close layout coverage gaps

**Files:** create `tests/menu-layout.html`; extend `tests/browser-checks.html` to include it. Run `audio-options` separately with its explicit Run button. No production code yet.
**Interfaces:** uses actual `/` application in same-origin iframe and existing public DOM IDs; preserves/restores campaign localStorage in the fixture.

- [x] Run existing relevant scenarios in Chrome before production edits; record status and failures.
- [x] Capture comparable initial main/options/objectives/team/services/briefing/result surfaces in Chrome.
- [x] Add focused checks for long new-game confirmation actions and reachable dialog content at narrow/short sizes. Assert actual DOM rectangles, scroll access and functional returns; no CSS source-string tests.
- [x] Run new layout test in Chrome and record expected failing narrow confirmation overflow before fixing it.
- [x] Record browser baseline and any pre-existing failures separately.

## Task 2: Restyle all existing menu surfaces

**Files:** modify menu selectors in `src/style.css`, service selectors in `src/clinic-panel.css`, briefing selectors in `src/world-map.css`. Touch TypeScript only if presentation cannot be achieved with existing markup.
**Interfaces:** keep all existing classes, IDs, ARIA, event bindings, button labels and native dialog behavior intact. No exported API changes.

- [x] Apply scoped slate menu palette and typography; square panels and compact borders; remove menu-specific glow, blur and gradients where unnecessary.
- [x] Restyle main menu, options and size form (including warnings/errors), mission carousel, team selection/bonus, gear menu and end-of-battle reports.
- [x] Harmonize campaign/Test clinic and barracks, and world mission briefing without changing map/marker CSS.
- [x] Make long menu actions wrap within narrow dialogs; keep dialog/footer/scroll controls available at short heights.
- [x] Preserve primary/secondary/hover/focus/selected/disabled/error distinction; retain difficulty/reward/status information.
- [x] Pass the new layout regression and existing browser suite without weakening any behavior assertion. Inspect visuals in Chrome and iterate.
- [x] Confirm `git diff` has no gameplay, save, audio, map artwork/projection or HUD position changes.

## Task 3: Verify, document and integrate

**Files:** update this plan and create `docs/menu-redesign-validation.md`; screenshots and full logs outside application Git in workspace preview directory.
**Interfaces:** reuse existing test scripts; no new package or deployment configuration.

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` from application directory; retain outputs and exact pass/skip counts.
- [x] Start `pnpm test:browser`; in Chrome run `http://127.0.0.1:5174/tests/browser-checks.html` and press Run. Read final results, including every named relevant scenario above, plus `tests/audio-options.html` and new layout test.
- [x] Exercise actual mouse/keyboard navigation, focus-visible/return, selected/disabled controls and scroll reachability. Use existing tests for precise viewport geometry, plus manual visual inspection of narrow/landscape views.
- [x] Capture after images at the same Chrome size and states as before; record CSS viewport dimensions and screenshot paths.
- [x] Write concise validation record: changed surfaces, capability mapping, before/after links, exact commands/results, browser sizes/scenarios, known limitations.
- [x] Fresh whole-branch code review; fix material issues and rerun affected checks.
- [x] Commit implementation on plan branch; merge latest local main into it and rerun required gates after integration.
- [x] Squash merge locally into main with `feat: restyle tactical menus`; rerun required checks on resulting main. Keep branch, do not push/deploy.
- [x] Audit every spec acceptance item and only then mark goal complete.

## Acceptance criteria

All scoped menus share restrained tactical hierarchy, rectangular panels and readable type. Existing capabilities and their accessible names remain available. No essential clipped text, unreachable actions or unwanted horizontal overflow at verified sizes. Map-world artwork/markers, combat artwork/projection, tile-bound indicators and combat HUD layout remain intact. Unit/lint/build and relevant browser scenarios pass; pre-existing warnings/skips and unavailable checks are reported accurately. Representative before/after screenshots and validation record exist. Local main contains the reviewed squash commit.


## Completion evidence

All steps completed. The functional squash `dbc3c2702c6338698899c32246d09aeeae4f0216` passed `pnpm test` (51 pass, 0 fail, 1 existing optional skip), `pnpm lint` and `pnpm build` on local main. Chrome passed 39/39 scenarios plus 5/5 audio groups. See `docs/menu-redesign-validation.md` and workspace preview `main-verification.json` for the final checkout record. No push or deployment; plan branch retained.
