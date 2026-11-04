# Compact Fortress Mission Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Ship the approved first milestone: a default 12-column × 10-row fortress mission with two crossings, eight player turns, safe resizing, and attack-damage forecasts.

**Architecture:** Keep the existing map/game/interaction/rendering modules. Build the authored scenario in map.ts, keep terminal mission rules and a shared damage forecast in game.ts, and use interaction.ts for accessible descriptions. The HUD consumes those rules without introducing a framework or dependency.

**Tech Stack:** Vite, TypeScript, pnpm 10.20.0, existing assertion-based tests run by Node.

**Spec:** ../../../../documents/my_request/request_model.md (from repository root: ../documents/my_request/request_model.md).
**Original request:** Read readme_flow_plan.md, then plan and implement request_model.md in the current workspace.
**Branch:** maxime_a/2026_11_04/20h56_feature_compact_fortress_mission
**Base commit:** 54c7717efa79e751f6f709732a8ba5f6d4fb19f8

## Global Constraints

- Work only in the current nano-tactic-board-game workspace; the goal's nano-convoit name is stale and the spec explicitly identifies this workspace.
- Node.js ^20.19.0 or >=22.12.0; pnpm 10.20.0. No new dependencies.
- Two-space indentation, single-quoted TypeScript strings, no statement semicolons.
- Preserve all unit statistics, allied passage, move/attack in either order, enemy inspection, keyboard controls, panning, and reduced motion.
- First implementation excludes the danger toggle, cover, AI changes, action indicators, mission selector, and other deferred features.
- Implement and commit on this branch; integrate latest local main, squash into main, verify main, retain branch. No remote operations.
- Clean baseline: pnpm test passed on the recorded base. Existing checkout is clean; use a dedicated branch in place, without creating a worktree outside the requested workspace.
- The user explicitly requested planning and implementation together; continue after committing the plan without another approval round.

## Review Focus

1. Capture must occur only at a legal player destination, never when an enemy occupies the fortress or a player crosses it in transit.
2. Ending turn 8 must return an accepted action and render defeat without scheduling an enemy callback; capture/elimination on turn 8 still wins.
3. Forecasts must clear on mouse leave, invalid focus, deselection, actions, turn changes, restart, and terminal results without spending actions.
4. Resize validation must enforce independent row/column minima before changing state, including NaN, fractional and excessive dimensions.
5. Restart during enemy animation must cancel old callbacks, reset the full authored map and player turn, and leave no stale forecast or result.

## Decisions and Scope

Approved values are fixed: 12 columns, 10 rows, two crossings, immediate capture/elimination victory, eight player turns, and no cropping of the authored layout.
New match and Restart restore 12×10; valid resizing restarts with added empty margins; expanded margins may shrink back to 12×10.
Forest and AI defaults remain unapproved and deferred. No unresolved product decision blocks this milestone.

Layout choice (delegated to planning): zero-based river columns 5 and 6, with complete bridges on rows 2 and 7.
Fortress: row 4, column 10. Houses: (4,2), (8,9).
Player melee/medium/long: (3,2), (5,2), (6,3).
Enemy melee/medium/long: (3,8), (6,9), (4,9).
Mountains stay in the upper-left corner; forest patches decorate the upper-right and lower-left banks. Keep both approaches open.
This places armies near enough for first-turn ranged contact while leaving distinct north/south routes; playtests assess viability.

## Task 1: Author the compact map and protect mission dimensions

**Files:** Modify src/map.ts, src/map.test.ts, and the existing example-bridge fixture in src/game.test.ts.
**Interfaces:** Retain createExampleMap(): Cell[][], EXAMPLE_MAP_SIZE, isValidDimensions(rows, columns): boolean, resizeMap(map, rows, columns): Cell[][].
EXAMPLE_MAP_SIZE becomes { rows: 10, columns: 12 }. isValidDimensions and resizeMap enforce those minima and the existing maximum 100; they have no external callers requiring smaller resizes.

- [x] Write failing tests for 10 rows × 12 columns, one of each unit per team, legal starting terrain, exactly one fortress, and two full crossings.
- [x] Test each bridge permits movement across both banks for both teams; block either crossing in a test fixture and verify the other still provides a route to the fortress.
- [x] Replace obsolete shrinking tests with expansion followed by shrinking only empty margins; assert authored cells remain intact.
- [x] Test rejection of rows <10, columns <12, non-integers, NaN, Infinity and >100; resizeMap must throw before mutating input.
- [x] Run pnpm test; expect new layout and minimum-bound tests to fail against the old map.
- [x] Implement the authored layout and shared bounds; update old bridge coordinates without changing its movement assertion.
- [x] Run pnpm test; expect all assertion groups to pass. Commit: feat: add compact mission map.

## Task 2: Implement mission results and consistent attack forecasts

**Files:** Modify src/game.ts, src/game.test.ts, src/interaction.ts, src/interaction.test.ts.
**Interfaces:**
- Game adds playerTurn: number and resultReason: 'capture' | 'elimination' | 'deadline' | null.
- Export PLAYER_TURN_LIMIT = 8.
- Export attackForecast(game: Game, from: Position, to: Position): { damage: number, remainingHealth: number, defeated: boolean } | null.
- Export attackPreviewText(game: Game, selected: Position | null, target: Position | null): string from interaction.ts.
- Keep createGame, moveUnit, attack, endTurn, enemyTurnActions, chooseCell and matchStatus caller signatures.

- [x] Write failing engine tests for legal destination capture, passing over a fortress without winning, enemy fortress occupation without winning, and post-result action rejection.
- [x] Test playerTurn starts at 1 and increments exactly once after a completed enemy turn; a blocked enemy still completes its turn.
- [x] Test no-opponent elimination, no-player elimination, turn-8 capture and elimination wins, and endTurn at player turn 8 yielding immediate deadline defeat with no enemy actions.
- [x] Test forecast values against hand-calculated damage and clamped HP, defeated flags, invalid/friendly/out-of-range/spent/out-of-turn/terminal targets and an unchanged serialized game.
- [x] Test committed attack, chooseCell feedback and enemy damage use the same forecast; preserve both move/attack orders.
- [x] Test attackPreviewText returns an empty string without a friendly selection/legal target and after turn/result changes; valid copy includes damage, HP transition and defeat.
- [x] Test matchStatus/liveFeedback distinguish capture, deadline and elimination with a restart instruction.
- [x] Run pnpm test; expect missing state/forecast/result behavior failures before implementation.
- [x] Implement the fields and immediate transitions. moveUnit checks only its destination for player capture. endTurn handles deadline before switching teams; enemyTurnActions increments playerTurn only after an unfinished enemy turn completes.
- [x] Make attack use attackForecast as the single source for applied damage; reuse forecasts for player/enemy feedback and display.
- [x] Run pnpm test; expect all groups to pass. Commit: feat: add fortress objective and attack forecasts.

## Task 3: Wire HUD, hover/focus forecasts and mission controls

**Files:** Modify src/main.ts, src/style.css, docs/game-rules.md. Keep package.json unchanged unless a new test file is genuinely needed.
**Consumes:** Task 1 map bounds; Task 2 mission fields, PLAYER_TURN_LIMIT and attackPreviewText.
**Produces:** Visible objective/turn HUD and accessible hover/focus forecast, with the existing controls and animations preserved.

- [x] Add objective/turn text and a forecast status element to the existing HUD. Mark the existing fortress sprite as the objective using text/border without new assets.
- [x] Use delegated pointer/focus events to show attackPreviewText. Track hovered cell separately from active keyboard focus; do not rerender the board merely to preview.
- [x] Clear hover state on board replacement and dragging; recompute or clear forecast after every state/selection change. Valid keyboard focus may supply the forecast when pointer leaves.
- [x] Update dialog min attributes, bounds hints, per-field validation and error copy to 10 rows /12 columns through 100. Use valid counterpart minima for individual field checks.
- [x] Keep valid resize restart behavior; invalid input must leave current game unchanged. New match/Restart restore createExampleMap().
- [x] Make beginEnemyTurn handle accepted deadline defeat without creating an action generator/timer. Cancel pending callbacks/animations at terminal transitions and restarts while retaining visible outcome feedback.
- [x] Update game-rules.md with layout, objective, eight-player-turn timing, forecast controls and resize bounds; remove obsolete 20×15/cropping rules.
- [x] Run pnpm test and pnpm build; expect both exit 0. No lint command exists.
- [x] In browser, verify legal/invalid hover and keyboard forecasts, no state mutation, used-attack clearing, enemy inspection and both action orders; verify preserved panning through its existing tests and unchanged event routing if native coordinate control is unavailable and objective visibility.
- [x] In browser, verify turn-8 deadline, capture, elimination, restart/New match, invalid resize state preservation, expansion/shrinking empty margins, and restart during enemy animation.
- [x] Inspect desktop and narrow viewport plus reduced-motion behavior. Save a screenshot under documents/ for visual evidence if browser capture allows.
- [x] Play north and south opening routes and record first-contact turns and outcome observations. Do not claim statistical balance.
- [x] Commit: feat: present compact fortress mission.

## Final Review and Integration

The final three gates run after this plan is included in the squash commit; their results and final SHA are recorded in the completion report.

- [x] Fresh whole-branch review against spec and Review Focus; fix material findings with focused regression checks.
- [x] Merge latest local main into this branch; resolve by preserving both intents. Re-run pnpm test, pnpm build and git diff --check.
- Squash merge locally into main and commit feat: add compact fortress mission. Retain feature branch.
- Run pnpm test and pnpm build on resulting main; verify clean status and record final SHA.
- Audit every first-milestone requirement against tests, browser observations and docs. Deferred roadmap features remain explicitly excluded.


## Execution evidence

- Full test suite: 61 named behavior checks across six executable test files passed; pnpm build passed. No lint command is configured.
- Browser: legal hover/focus forecast showed 2 damage, HP 10 to 8; committing it removed exactly 2 HP and cleared the forecast. Invalid focus/hover cleared it; hover/focus alone preserved unit health and action flags.
- Independent review found a hover target masking keyboard focus. Cleared stale hover on focusin/focusout; a real focused-page DOM check verified valid hover, invalid focus clearing and valid focus restoration. No other material findings were reported.
- Browser playthroughs used actual UI controls and the unchanged enemy-turn sequence: north crossing captured on player turn 7, south crossing captured on turn 5, first combat on turn 1 for both. A separate playthrough eliminated all enemies on player turn 8.
- Browser deadline: ending player turn 8 showed deadline defeat immediately; unit positions and HP remained unchanged after 1.2 seconds. The first HTML-only comparison was replaced because clearing selection legitimately changes rendered markup.
- Browser resets: New match after defeat restored turn 1, three units per team and full starting health. Restart during an enemy turn remained at the initial state after 1.6 seconds, with no stale forecast or enemy action.
- Browser resizing: 9 rows was rejected with only the row field invalid and no map mutation; 12 rows by 14 columns restarted correctly; shrinking margins to 10 rows by 12 columns preserved the fortress and initial armies.
- Visual inspection: desktop and 375 by 812 responsive viewport retained readable HUD, objective, controls and health labels. Native screenshots were inspected in the tool; no image artifact was exported.
- Actual prefers-reduced-motion emulation: zero movement animations, impact animation name none, damage text still visible. Emulation settings were restored afterwards.
- Validation-method ruling: native coordinate dragging returned noWindowsAvailable. Camera behavior is covered by the existing panning tests and inspection of unchanged pointer capture, drag suppression, scrolling and click routing. A native drag was not claimed as passed.
- Balance limitation: these reproducible playthroughs demonstrate viable openings and completion within eight turns, not statistical balance. Deferred roadmap features remain excluded.
