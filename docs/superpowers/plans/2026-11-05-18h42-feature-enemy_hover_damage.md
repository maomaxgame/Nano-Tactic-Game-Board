# Enemy Hover Damage Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan inline. Track the steps below.

**Goal:** Show the hovered or keyboard-focused enemy's next planned attack and forecast damage without selecting a friendly unit.

**Architecture:** Add a read-only presentation helper around the existing sequential `enemyAttackPreviews` simulation and `enemyIntentText`. Render its text in a separate existing-style preview paragraph so the friendly attack preview and its board marks remain intact.

**Tech Stack:** TypeScript, Vite, existing assert-based tests and browser fixture pages; no new dependencies.

**Spec:** `../documents/my_request/request_model.md` relative to the application repository root.

**Branch:** `maxime_a/2026_11_05/18h42_feature_enemy_hover_damage`

**Base commit:** `480727622dce54901ab53f65be926cec5443738f`

## Original request and scope

“When I hover over an enemy unit during my turn, show the damage that enemy is predicted to deal to its planned target on the upcoming enemy turn.”

Include target coordinates, direct and additional damage, HP before/after, defeat/destruction, push/collision effects, misses, off-map attacks and waiting enemies. Refresh on board changes and navigation; suppress during playback, panning and finished matches. Hover/focus must not change game state.

Exclude changes to combat rules, enemy targeting, balance, movement, selection behavior, assets, dependencies and unrelated refactoring.

## Global constraints and decisions

- Follow the workspace `AGENTS.md`; use local Git only and preserve unrelated work.
- The application checkout is clean on local `main`; use the new task branch in place. No extra worktree is needed.
- Use Node.js `^20.19.0` or `>=22.12.0` and pnpm `10.20.0`.
- Preserve two-space indentation, single-quoted TypeScript strings and no statement semicolons.
- Keep the friendly preview primary. Show the enemy's outgoing forecast separately, including when a friendly unit is selected.
- Reuse the existing preview styles and keyboard reading pattern: P opens the friendly preview when present, otherwise the enemy preview; Escape returns to the board.
- Match an enemy's intent by its stable attack order, not simulated coordinates: earlier attacks can move or remove a later attacker.
- If earlier simulated actions remove the enemy or end the match, explain that its attack will not occur.
- No blocking decisions remain. No lint script exists; TypeScript build and `git diff --check` provide available static checks.

## Review Focus

1. Hover and keyboard focus diverge: both must identify the same enemy, and an empty cell must clear stale enemy text.
2. Earlier enemy attacks move/remove later attackers: keep identity and sequential HP accurate.
3. Pure pushes and collisions: show zero direct damage, actual total target damage, collateral HP and lethal effects.
4. Both preview paragraphs are visible: friendly marks remain intact and keyboard reading retains its source cell.
5. Playback, panning, restart and match end: hide stale previews and avoid any state mutation.

## Task 1: Deliver enemy hover forecasts and verify existing interactions

**Files:**
- Modify `src/interaction.ts`: `enemyHoverPreview` presentation helper, importing the existing forecast API.
- Modify `src/interaction.test.ts`: real-game fixtures covering forecast selection and text.
- Modify `src/main.ts`: second preview paragraph, shared suppression and keyboard reading lifecycle.
- Modify `src/style.css`: enemy preview accent/spacing using the existing preview class.
- Modify `tests/browser-server.mjs`: deterministic enemy-hover fixture and test game exposure only in that fixture.
- Create `tests/enemy-hover.html`: browser regression checks using the real game iframe.
- No package scripts, exports outside these modules, production fixtures or dependencies need changes.

**Interfaces:**
- Consumes `enemyAttackPreviews(game: Game): EnemyAttackPreview[]` and `enemyIntentText(preview: EnemyAttackPreview): string`.
- Produces `enemyHoverPreview(game: Game, position: Position | null): string`, returning empty text outside valid player-turn enemy inspection.

- [x] **Step 1: Write failing tests.** Add assert-based tests for an unselected enemy's outgoing damage/HP, direct versus collision damage and building destruction, pure push HP, waiting/missing/off-map attacks, two ordered attacks on one target, moved/removed later attackers, invalid cells, enemy turn, terminal game, state refresh and immutability. Literal checks include `4 direct damage`, `HP 12 → 8`, and `HP 10 → 7` for a subsequent ranged hit after an earlier 2-damage hit. Add the browser fixture/page to verify hover, focus, P/Escape, simultaneous friendly preview, empty-cell clearing, actual resolution matching forecast, restart, terminal state, panning and narrow layout.
- [x] **Step 2: Verify RED.** Run `pnpm test > /tmp/nano-enemy-hover-red.log 2>&1` and inspect the failure. Expected: the new helper assertion fails because `enemyHoverPreview` does not exist. Start `pnpm test:browser`, open `/tests/enemy-hover.html` in Google Chrome, and confirm failure because the new enemy preview UI is missing.
- [x] **Step 3: Implement minimal helper and UI.** Match current enemy identity to its intent order, obtain its existing sequential forecast, reuse intent/effect wording and add target HP/total/direct damage summary. Reuse the current hover/focus target and suppression logic for both preview paragraphs, retaining source when reading either paragraph. Do not add enemy board badges that could replace friendly attack marks.
- [x] **Step 4: Verify GREEN.** Run `pnpm test`, `pnpm build`, and `git diff --check`. Expected: all tests pass, production build succeeds and diff check is silent. Run `/tests/enemy-hover.html` and existing `/tests/combat-preview.html` in Google Chrome; expected both pages finish with PASS and no browser errors. Inspect the real fixture visually at normal and narrow sizes.
- [x] **Step 5: Commit implementation.** Commit only the listed files and updated plan with `feat: add enemy hover damage preview`.

## Completion and integration

- Obtain one fresh code review; resolve important findings with focused regression tests.
- Merge latest local `main` into the plan branch and rerun `pnpm test`, `pnpm build`, and `git diff --check`.
- Switch to local `main`, squash merge this branch and commit `feat: add enemy hover damage preview`.
- Verify resulting `main` with the same automated checks and the two Chrome browser pages; retain the task branch.
- Report plan/branch/commit, implemented behavior, verification evidence and any limitations. No remote operations.

## Validation evidence

- RED: `pnpm test` failed on the missing enemy hover helper; Chrome enemy-hover page failed on the missing panel.
- GREEN: `pnpm test` passed all 11 test files, including five new enemy hover cases; `pnpm build` and `git diff --check` passed.
- Google Chrome: `/tests/enemy-hover.html` and `?narrow` passed all five groups, `/tests/combat-preview.html` passed all eight groups. Real fixture visually checked at normal size and 360 × 500. No fixture browser errors.
- Fresh review found two important source-identification cases. Added regressions, observed RED, then fixed Escape to return to the inspected cell and labeled current/future positions for displaced attackers. Full suite and build passed again; no deferred findings.
