# Ruin unit sizing implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task.

**Goal:** Render units on destroyed buildings at the same size as the same unit type on a cell without a building.

**Branch:** `maxime_a/2026_11_05/18h08_fix_ruin_unit_size`

**Base commit:** `279c7b5e32663f6ec2a296ea83d2d4949948dc51`

**Spec:** `../documents/my_request/request_model.md` (relative to the repository root).

**Architecture:** Keep rendering in `src/main.ts`. The existing `isRuin` flag must prevent destroyed buildings from requesting the compact stacked layout or drawing an empty building health bar over unit health. Reuse the Vite browser fixture server for regression checks against the real renderer and stylesheet.

**Tech stack:** TypeScript, CSS, Vite, pnpm 10.20.0, Google Chrome.

## Request and scope

Original request: "when a unit is on a cell with a destroyed building then show unit normal size in cell, actually the unit visual is small in a cell with destroyed building."

The clarified request requires normal sizing when entering ruins, immediate sizing updates when an occupied building becomes destroyed, and no stale sizing after moving between cells. Preserve sizing on intact buildings and cells without buildings, and preserve gameplay.

## Global constraints

- Work only in the nano-tactic-board-game workspace; use local Git only.
- Start from the latest local `main`, preserve unrelated work, and retain the plan branch after the authorized local squash merge.
- Node.js `^20.19.0` or `>=22.12.0`; pnpm 10.20.0. No new dependencies.
- Use existing two-space indentation and TypeScript conventions.
- Run existing tests, the build, and Google Chrome browser checks. No standalone lint command is configured.

## Assumptions and decisions

- "Normal size" means the same unit type on a cell without a building.
- `buildingHealth === 0` is the existing destroyed-building state; the building ID remains present for rendering ruins.
- Live buildings cannot be entered under current movement rules. Use occupied-building fixtures to verify their rendering and a controlled health update to verify destruction underneath a stationary unit; do not change movement or damage rules.
- The checkout is clean on local `main`; use a dedicated branch in this checkout. No additional worktree is necessary.
- No unresolved implementation decisions.

## Review focus

- Both houses and fortresses must release the compact layout when destroyed.
- Both teams and all four unit types, including the Pusher's transform, must retain correct size and placement.
- The unit base and health bar must expand together with the sprite.
- Bridges, bare cells, and intact occupied buildings must retain existing sizing.
- Moving onto and away from ruins must not retain stale layout during or after movement playback.

## Task 1: Fix and verify ruin unit sizing

**Files and callers:** Modify `src/main.ts:180` (`renderCell`, called by `renderMap` during selection, movement, and combat playback). Extend `tests/browser-server.mjs` with a deterministic `unit-sizing` fixture and create `tests/unit-sizing.html` using existing browser-check patterns. Read `src/style.css` for layout rules; no stylesheet, engine, exports, package, or dependency changes are expected.

**Interfaces:** Consume existing `GameCell.buildingID`, `GameCell.buildingHealth`, `GameCell.unit`, `renderMap`, and `/tests/fixture.html?fixture=unit-sizing`. A test-only game reference may be exposed by the fixture server; production code receives no test hooks.

- [x] Add a browser regression checking computed geometry for sprites, bases, and unit health bars. Compare ruins and bridges with bare-cell references for both teams and all four unit types; assert intact buildings retain their half-size sprites. Cover both building IDs, destruction under a stationary unit, real movement onto and away from ruins, and zero fixture errors.
- [x] Run `pnpm test:browser`, open `http://127.0.0.1:5174/tests/unit-sizing.html` in Google Chrome, and confirm the regression fails because ruined-building units remain half size.
- [x] In `renderCell`, exclude `isRuin` from the condition adding `tile--stacked`. Reuse existing CSS and rendering flow; leave gameplay unchanged.
- [x] Reload the browser regression and confirm every check passes. Run the adjacent existing `/tests/map-combat.html` checks. Save a screenshot showing unit sizes.
- [x] Run `pnpm test`, `pnpm build`, and `git diff --check`. Expected: all tests pass, production build succeeds, and no whitespace errors.
- [x] Record validation evidence here, commit the implementation on the plan branch, and obtain a focused independent review.
**Final integration gate:** Merge latest local `main` into the plan branch. Repeat required checks after integration, then squash merge locally into `main` using `fix: restore unit size on ruins`. Run `pnpm test` and `pnpm build` on resulting `main`, verify browser checks and clean Git status, and report the squash commit.

## Validation evidence

- Baseline: `pnpm test` passed all 11 test files before changes.
- RED, Google Chrome: before the fix, the regression reported a ruined-house sprite of 25 × 25 px, offset within its cell, versus the 50 × 50 px bare-cell reference. Intact-building and bridge checks already passed.
- GREEN, Google Chrome: all five unit-sizing checks passed after the one-line fix. Coverage includes houses and fortresses, both teams, all four unit types, sprite/base/health-bar geometry, a fixture-controlled destruction underneath stationary units, real movement onto and away from ruins, and zero fixture errors.
- A Chrome screenshot was captured and visually inspected in the session.
- Adjacent `/tests/map-combat.html`: all 13 checks passed. Its first run failed the existing cursor-anchor zoom assertion; reloading the unchanged suite produced a complete passing run. No zoom code was changed.
- `pnpm test`: all 11 test files passed, zero failures.
- `pnpm build`: TypeScript and Vite production build succeeded.
- `git diff --check`: passed.
- No standalone lint command exists. No additional dependency or gameplay change was needed.
- Independent review found an empty ruin-building health bar covering the newly expanded unit health bar. Verified against the CSS stacking contexts and the captured screenshot; added assertions for absent ruin bars and preserved intact-building bars. Chrome observed the new expected failure before the second rendering condition was corrected.
- The fix now changes two rendering conditions, both using existing `isRuin`; no CSS or gameplay changes.
- After the health-bar fix: Chrome unit sizing 5/5, Chrome map/combat 13/13, all 11 Node test files, production build, and whitespace checks passed again. Independent follow-up review found no remaining issues.
- Final local integration follows the gate above; the completion report records the squash commit and post-merge validation.
