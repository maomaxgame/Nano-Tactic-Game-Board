# Tactical Feedback and Map Interface Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans and test-driven development. The request explicitly authorizes implementation and the local squash merge.

**Branch:** `maxime_a/2026_10_31/22h57_feature_improve_tactical_feedback`  
**Base commit:** `6b51601435e53a7ae538c0b37746a3a96aa92dee`

**Goal:** Make tactical choices, unit readiness, enemy actions and combat outcomes immediately legible on a map-focused interface without changing the game rules.

**Architecture:** Keep movement, combat and AI rules in `src/game.ts`; expose read-only previews and stepwise enemy actions based on those rules. A small interaction controller handles selection, inspection and explicit attack attempts. The existing DOM renderer presents the current game, action statuses and short effects while a cancellable timer advances enemy actions.

**Tech stack:** TypeScript, Vite, native browser APIs, existing Node test script and CSS sprite assets.

**Spec:** Original request copied below; source is `../../../../documents/my_request/request_model.md` from this plan. Screenshot: `../../../../documents/my_request/Capture d’écran 2026-10-31 à 22.45.01.png`.

## Original request

# Improve tactical feedback and the game interface

Update the existing game in `nano-tactic-game-board-front/`. Use [this in-game screenshot](<./Capture d’écran 2026-10-31 à 22.45.01.png>) as a reference for the current target highlight and layout. Keep the existing visual style, but make actions easier to understand.

## Selection and attack indicators

- When a friendly unit is selected, show its attack range across the map, not only enemy-occupied cells. Clearly distinguish movement cells, attack range, and enemy units that can currently be attacked. Improve the target marker shown in the screenshot so it remains visible over the unit and health indicator.
- If a friendly unit is selected and can legally attack the clicked enemy, attack immediately with one click. Otherwise, inspect the enemy instead, including when no friendly unit is selected, the enemy is out of range, or the friendly unit has already attacked. Keep the friendly selection clear and provide equivalent keyboard interaction.
- When inspecting an enemy, preview its movement possibilities and attack range from its current position, including player units it could target. Calculate the preview as if the enemy were starting a fresh turn, using the existing movement and attack rules. Inspection must not move the enemy, attack, or alter game state; do not treat an inspection click as a failed attack.
- Clear or update highlights when selection, position, action availability, or turn changes. Do not present a spent attack as available.

## Map-focused interface

- Make the map fill the available screen. Remove nonessential surrounding panels and keep the HUD compact, with **End turn** as the only persistent gameplay button. Retain essential turn, match-result, and selected-unit information, plus a way to start a new match after it ends.
- Show each friendly unit's action status on the map or in the compact HUD:
  - **Ready**: neither action has been used.
  - **Walked**: movement has been used, but attack has not.
  - **Attack used**: attack has been used, but movement has not.
  - **Used**: both actions have been used.
- Keep End turn available during the player's turn. While the match is ongoing, when every friendly unit has no legal move or attack remaining, show a prominent End turn button in the center of the screen. Do not end the turn automatically.
- Keep the map usable at smaller screen sizes and preserve keyboard navigation, readable status text, and accessible controls.

## Movement and combat feedback

- Animate enemy moves and attacks in sequence so the player can follow each action. Keep player actions disabled during the enemy turn, and stop the sequence when the match ends or is restarted.
- Show a short, readable effect for attacks by either team, including damage dealt and unit defeat where applicable. For an invalid attack attempt, show a distinct brief failure effect and its reason, without showing damage or consuming an action.
- Respect reduced-motion settings while keeping outcomes understandable.

## Constraints and verification

- Preserve existing gameplay rules, including movement and attack in either order, enemy AI decisions, and victory conditions. Attacks are currently deterministic: do not introduce random misses or change damage values to create a failure animation.
- Add focused tests for new or changed nontrivial behavior. Run `pnpm test` and `pnpm build` from `nano-tactic-game-board-front/`.
- Manually check friendly selection and attack range, immediate attacks on valid targets, enemy inspection in all other cases, all unit states, early and centered End turn, sequential enemy actions, damage and defeat feedback, keyboard use, and reduced motion.

## Additional user request

Animate player unit movement as well, using the same path-based presentation and reduced-motion behavior as enemy movement.

## Scope and decisions

- Retain movement and attacks in either order, deterministic damage, terrain, existing AI target/path ordering, results, map resizing and original reset behavior.
- Normal clicks and Enter/Space immediately attack legal enemies and otherwise inspect them. Inspection uses a fresh-turn, non-mutating view; an inspection is never an attempted attack.
- An explicit attack command (keyboard `A` or Shift-click) can target a cell and reports a failure reason without damage or action consumption. Ordinary enemy inspection remains separate.
- Friendly attack coverage is shown only while the attack remains available. Enemy inspection previews fresh movement, range and targetable player units, independently of actual enemy action flags.
- Keep End turn continuously available on player turns, with a second centered prompt only when no friendly unit has a legal action. Keep map settings and restart in a compact non-gameplay menu; show New match after a result.
- Respect reduced motion, retain readable outcome text, preserve keyboard focus and board scrolling; cancel pending enemy work on restart or match end.
- No random misses, damage changes, automatic turn endings, new dependencies or unrelated features.
- No unresolved product decision blocks implementation. Presentation details and timings are implementation choices.

## Affected files and callers

- `src/game.ts` / `src/game.test.ts`: movement paths and attack previews, remaining actions, action status, cancellable stepwise AI; retain `runEnemyTurn` for existing callers/tests.
- `src/interaction.ts` / `src/interaction.test.ts`: player click/keyboard intent and combat feedback, called from `src/main.ts`.
- `src/main.ts` / `src/style.css`: compact HUD, map indicators, keyboard handling, animation, timers, settings and result controls.
- `package.json`: include new controller tests in `pnpm test`.
- `docs/game-rules.md`: document current controls, feedback and map settings.
- Existing map, navigation and combat tests remain regression coverage; assets and rules are unchanged.

## Global constraints

- Node `^20.19.0` or `>=22.12.0`; pnpm `10.20.0`. No added dependencies.
- Preserve two-space indentation, TypeScript single quotes and no statement semicolons.
- Work locally, keep unrelated work, preserve the plan branch and integrate latest local `main` before squash merging.

## Review focus

- A unit whose attack is spent never shows a usable friendly range or target; enemy inspection ignores its own spent flags without mutating them.
- Attack range includes empty, blocked and occupied map cells at Manhattan distance 1 through unit range, bounded by the map.
- A unit blocked from moving but able to attack, or able to move after attacking, prevents the centered prompt.
- A restarted or finished game cannot be altered by a pending enemy animation; attacks and moves happen in original AI order.
- Keyboard focus, status text and damage/defeat/failure outcomes remain understandable at narrow widths and with reduced motion.

## Ordered tasks

### Task 1: Tactical rules and previews

**Files:** `src/game.ts`, `src/game.test.ts`.

- [ ] Write focused failing tests for full bounded Manhattan range, spent attack suppression, fresh enemy previews without mutations, all four status labels, and legal-action detection including blocked and partially spent units. Run `pnpm test` and confirm the new failures.
- [ ] Implement `attackRange(game, from)`, `previewUnit(game, from)`, `unitStatus(unit)`, and `hasAvailableActions(game)` using the existing movement and targeting rules.
- [ ] Run `pnpm test`; confirm new and existing tests pass.

### Task 2: Player interaction and effects

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `package.json`.

- [ ] Write failing behavior tests for direct legal attacks, inspecting enemies without selection/out of range/after attack, changing friendly selection, moving after attacking, and explicit invalid attacks without state changes or damage. Run `pnpm test` and confirm failure.
- [ ] Implement one controller for mouse and keyboard intent; return selection, message and optional attack/failure effect. Preserve exact deterministic damage and unit defeat.
- [ ] Run `pnpm test`; confirm all tests pass.

### Task 3: Sequenced enemy turns

**Files:** `src/game.ts`, `src/game.test.ts`.

- [ ] Write failing tests for ordered move then attack, multiple units, deterministic outcomes, victory termination and resumable steps. Confirm failure with `pnpm test`.
- [ ] Implement `enemyTurnActions(game)` as an iterator yielding each real move or attack and preserve `runEnemyTurn(game)` as a synchronous wrapper. Advance no later action after a result.
- [ ] Run `pnpm test`; confirm both stepwise and existing AI regression tests pass.

### Task 4: Map-focused interface and animation

**Files:** `src/main.ts`, `src/style.css`, `docs/game-rules.md`.

- [ ] Render distinct movement, full attack range, visible target markers, enemy inspection previews and all friendly action states; keep labels and keyboard interactions equivalent.
- [ ] Replace surrounding panels with a compact HUD and map filling the viewport; keep End turn available and show the centered button only when no legal action remains. Retain map resizing and restart in a small settings menu, and offer New match on results.
- [ ] Animate player movement along the legal path; advance the enemy iterator one action at a time with the same movement presentation and visible attack effects, readable damage/defeat/failure text, cancellation on restart/result and reduced-motion support.
- [ ] Document controls and run `pnpm test` and `pnpm build`.

### Task 5: Manual acceptance and integration

- [ ] In a browser, exercise friendly selection and full range; immediate attacks; inspection without selection, out of range and after attack; all four action states; early and centered End turn; player movement animation and sequential enemy moves and attacks; damage, defeat and explicit invalid-attack feedback; keyboard navigation; small viewport and reduced motion; restart cancellation and new match.
- [ ] Review against every item in the original request, run `pnpm test` and `pnpm build`, and commit implementation on the plan branch.
- [ ] Merge latest local `main` into this branch, rerun checks, then squash merge into local `main` with a short conventional commit. Rerun checks on resulting `main`; report SHA and any limitation. Do not delete the plan branch.
