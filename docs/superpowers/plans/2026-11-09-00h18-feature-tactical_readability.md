# Tactical readability and move-then-action implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task, with a fresh whole-branch review before integration.

**Goal:** Make tactical information readable and require each player unit to validate movement before aiming or acting.

**Branch:** `maxime_a/2026_11_09/00h18_feature_tactical_readability`

**Base commit:** `df4bc3b14f10779e894f4e067c0ca8edb01dc87a`

**Spec:** `../documents/my_request/request_model.md` (relative to the front-end repository).

**Architecture:** Keep the existing `moved` and `attacked` flags authoritative. Enforce committed attacks in the engine, support a zero-distance movement through the existing movement/undo flow, and derive UI phases from these flags. Reuse the existing isometric tile overlays, SVG intent paths, roster and aim control.

**Tech stack:** TypeScript, Vite, CSS, existing Node tests and browser HTML fixtures. No new dependencies.

## Original request and scope

1. Light green movement and light blue firing areas, more contrast and subtle 2D relief.
2. Known enemy attack/action paths visible without hover, kept current; hover details retained.
3. Movement then action/aiming; clicking the occupied cell validates staying in place; selection cannot reset budgets.
4. Grenadier target markers show enemies only; all currently valid aim cells, blast, fire and friendly damage rules remain intact.
5. Left roster uses restrained but visible green (movement), blue (action), yellow (both used), with readable text and distinct selection.
6. Improve the aim button's appearance without changing its dimensions or hit area.
7. Add a completed-state check to the right of the roster name/health and equal-width health bars with centered xx/xx, contained in every card.

Excluded: new artwork, new game modes, AI/stat/range/damage changes, new settings, dependencies and deployment to a remote service.

## Global constraints and assumptions

- Work only inside `nano-tactic-board-game`; local Git only. Clean starting checkout permits a dedicated branch in place without an extra worktree.
- Map and tile overlays stay 2D isometric; HUD stays flat. Preserve controls, accessibility, previews, undo, deployment, audio and results.
- Numeric colors are implementation choices; movement green and aim blue must remain distinguishable over water/forest/land.
- Geometry forecasts may still calculate future attack outcomes; committing a player action must require `moved === true`. Enemy behavior is unchanged.
- A stationary validation consumes movement, causes no new fire contact, and can be undone before attacking like other movements.
- Cancelling aim retains validated movement. Undoing movement returns the unit to phase 1 and locks attacks again.
- Grenadier filtering affects target markers only, including continued collateral warnings during free aiming.
- Already authored combat tests/fixtures must explicitly enter the movement-complete state where needed; their damage/control assertions remain intact.

## Baseline and review focus

- Baseline: `pnpm test` passes (40 runner tests, 0 failures, 1 existing optional audio signal test skipped); `pnpm lint` and `pnpm build` pass. Chrome: 7 tactical-flow checks pass.
- Review: bypass through ordinary enemy click, Shift-click, A, aim button or direct engine attack; test all paths with movement pending.
- Review: zero-distance validation, undo, switching selection, invalid moves and lethal movement; assert flags and actor identity.
- Review: simultaneous enemy paths, no hover, panning/zoom/resizing, moved/dead targets and playback snapshots; assert path persistence and cleanup.
- Review: Grenadier ally marker filtering must leave empty/ally cell aiming and collateral effects unchanged.
- Review: roster selection versus phase colors, deployment and short/mobile layouts; compare aim-button size to an unstyled copy with the same label.

## Task 1 — Enforce movement then action

Files: `src/game.ts`, `src/interaction.ts`, `src/tactical-flow.test.ts`, affected `src/*.test.ts` combat setups.

- [x] Add failing engine/interaction tests covering all player roles, blocked premature attack, move-in-place, movement/undo history and selection state. Run the focused compiled test and observe failure.
- [x] Extend `moveOutcome(game, from, to)` to validate staying; permit undo with the original unit occupying its origin. Enforce movement completion in `attackOutcome(game, from, to)`.
- [x] Route a selected-unit cell click through stationary movement before deselection, report premature attacks, and keep selection/budgets unchanged for rejected actions. Keep geometry and enemy logic intact.
- [x] Update combat-only test setups to validate movement before firing. Preserve every existing behavior assertion except those explicitly superseded by the new phase order; replace those with phase-aware assertions.
- [x] Run focused tests, then `pnpm test`; commit engine and regression tests.

## Task 2 — Tactical overlays, roster and aim control

Files: `src/main.ts`, `src/style.css`, `tests/tactical-flow.html`, `tests/browser-server.mjs`, affected browser scenarios and a focused tactical-readability scenario.

- [x] Add browser checks for disabled premature aim, automatic aim after moving/staying, reselection, cancellation/undo, enemy-only Grenadier markers, persistent paths, roster states and unchanged aim-button size. Observe expected failures in Chrome.
- [x] Derive initial aim and availability from the selected live unit's flags; restore phase on selection and after movement. Suppress player attack overlays/previews during movement, retain aim cancellation and every existing control.
- [x] Keep all valid known enemy paths rendered during planning; restrict extra blast/damage details to contextual hover as before. Preserve snapshot playback and cleanup.
- [x] Filter Grenadier ally target markers without changing aim geometry or effects. Add phase attributes to roster buttons and a distinct selection treatment.
- [x] Restyle existing overlays and aim button with color, inset highlights and borders only; preserve button dimensions, focus and disabled states.
- [x] Adapt browser combat setups to the new phase order without weakening assertions; run affected scenarios in Chrome and inspect desktop/mobile visuals, water/forest, zoom/pan and multiple threats.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; commit presentation and browser regressions.

## Task 3 — Roster completion icon and uniform health bars

User extension received during final integration on 2026-11-09: add a completed-state check to the right of the unit name/health and show health as uniform bars with centered xx/xx values. The original six requirements remain in scope. Local main already contains squash `30304a291abb61ea0bd3fff2f58c09a14cecad24`; resume the same plan branch and integrate that main before continuing.

Files: `src/main.ts`, `src/style.css`, `tests/tactical-readability.html`.

- [x] Add browser assertions for health-meter values, centered text, equal contained widths, partial versus complete check visibility, health updates and next-turn reset; observe failure before implementation.
- [x] Replace only roster health text with an accessible 80px health meter. Reserve a 16px completion slot to the right of name/health; show a check only for `phase === 'done'`. Preserve selected detail, statuses, controls and aim-button dimensions.
- [x] Keep the 100px name/health/check group within its available width, including 320/360px layouts; inspect visually and run existing relevant browser checks plus test/lint/build.
- [x] Commit the extension on the existing plan branch and integrate locally through the existing squash workflow.

## Task 4 — Review, integrate and prove acceptance

- [x] Fresh reviewer checks the complete diff against the six requests and review focus. Resolve material findings with regression checks.
- [x] Merge latest local `main` into the plan branch; rerun required checks after any integration changes.
- [x] Local squash merge into `main`, retaining the plan branch; use `feat: improve tactical phases and readability`.
- [x] Verify `main` with `pnpm test`, `pnpm lint`, `pnpm build`, plus Chrome checks of the resulting sources. Record acceptance evidence and report the squash SHA.

## Exact validation commands

From `nano-tactic-game-board-front/`:

```sh
pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/tactical-flow.test.ts
node --test .test-dist/tactical-flow.test.js
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

Open relevant `tests/*.html` in Google Chrome and inspect their reported results, not only server startup. Include tactical flow/readability, movement planning, unit selection, enemy hover, ranged combat, combat previews, fire, isometric controls and affected support/feedback scenarios. Record actual results in this plan before completion.

## Acceptance evidence before integration

- All six requests implemented with existing engine flags and rendering layers; no dependency or artwork added.
- New phase tests were observed failing before implementation. Extra surrounded-unit availability test was also RED→GREEN.
- `pnpm test`: 40 passed, 0 failures, 1 pre-existing optional decoded-audio signal check skipped. `pnpm lint` and `pnpm build` passed.
- Chrome: tactical-readability 5, tactical-flow 7, movement-planning 10, unit-selection 9, enemy-hover 8, ranged-combat 7, combat-preview 8, forest-fire 13, isometric 11, tactical-support 8, map-combat 13, battle-feedback 10 checks passed.
- Native Chrome Run click verified actual MP3 playback and synchronization; a synthetic runner click had correctly encountered browser autoplay restrictions.
- Desktop visual inspection confirmed distinct green/blue/yellow roster states, selection, disabled/active aim appearance, projected relief and persistent enemy arrows. Movement tint was placed below upright artwork so buildings remain readable. Browser scenarios cover narrow screens, water, forest, pan and zoom; aim dimensions are compared to the original button rules with the same label.
- Fresh reviewer found ordinary allied map clicks could fire after automatic aiming. Reproduced in a failing browser check, then fixed: automatic aim retains normal allied selection; Shift/A and deliberate aim-button activation preserve allied-cell fire. Grenadier and Rifle selection plus deliberate allied-cell fire now pass through real browser input. Pusher's existing ordinary allied push remains intact.
- The fire-contact automatic-aim regression was separately reproduced with the old snapshot guard and verified green after the fix.
- No deferred review findings or unresolved decisions remain. Final integration and main verification are recorded below when complete.

## Roster extension evidence

- The browser check first failed with `every roster unit needs an accessible health bar`, then passed after implementation.
- Each roster card now uses an 80px health meter in a 100px group with a reserved 16px check slot and 4px spacing. Current/max values, centered text, equal widths and containment are checked on desktop and 360px layouts.
- Actual grenade damage updates the ally from 5/5 to 4/5 and the rendered fill to 80%. The check appears only after both phases, sits to the right of name/health, and disappears at turn reset.
- Native Chrome accessibility inspection exposes all four meters with current/max PV values and the completed-state image label. Desktop screenshot inspection confirmed aligned bars, centered 5/5, 7/7, 6/6 and 10/10 values, and a readable gold check beside the completed unit.
- Chrome rerun after the extension: tactical-flow 7, unit-selection 9, deployment 6 and tactical-readability 5 checks passed. `pnpm test` again passed 40 runner tests with 0 failures and the same optional signal skip; lint/build passed.

## Final verification on main

Implemented sources were verified on main commit `2aa325a3bf3c97e43ef3fdf20101ef91e024752c`, after local feature squash `30304a291abb61ea0bd3fff2f58c09a14cecad24` and the roster extension squash. The plan branch is retained.

- `pnpm test`: exit 0; 40 passed, 0 failed, 1 existing optional decoded-audio signal check skipped.
- `pnpm lint`: exit 0, no warnings.
- `pnpm build`: exit 0, TypeScript and production bundle succeeded.
- Chrome final suite: **12/12 scenarios passed** — tactical-readability 5, tactical-flow 7, movement-planning 10, unit-selection 9, deployment 6, enemy-hover 8, ranged-combat 7, combat-preview 8, forest-fire 13, isometric 11, tactical-support 8, map-combat 13.
- Separate native trusted-click battle-feedback run: 10 checks passed, including actual bounded MP3 playback, synchronization, restart cancellation and unavailable-audio behavior.
- Final source and test trees match the retained plan branch. Desktop/mobile visual and accessibility inspection passed. No unresolved findings or source work remain.
- This final record changes documentation only; the verified application source is unchanged.
