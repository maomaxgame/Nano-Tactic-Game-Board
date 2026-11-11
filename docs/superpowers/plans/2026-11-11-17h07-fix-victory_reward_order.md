# Victory reward order

**Branch:** `maxime_a/2026_11_11/17h07_fix_victory_reward_order`
**Base commit:** `a2df23dfca053b374350b1d8d82393ea96f6283c`
**Request:** Integrate the approved Chrome preview (`.superpowers/victory-total-first-panel.jpg`): total coins, reward breakdown, secondary objective, then balance. User approved this layout in chat.

## Scope and approach

Keep the result structure stable: an earnings slot, existing secondary card, then balance inside the result section. Render only earnings into its slot; keep defeat earnings empty/hidden and Test mode explanatory text. Reuse existing styles and add only the gap between breakdown and secondary card. Rename the total caption to « Total gagné » as approved.

Affected files: `src/main.ts`, `src/style.css`, `tests/panel-clarity.html`, updated victory screenshots and validation note. Preserve all existing selectors, exact values, controls, focus, saved state and reward calculations. No dependency, animation, economy or other HUD changes.

## Work

- [x] Establish baseline with `pnpm test`, `pnpm lint`, `pnpm build` and Chrome `/tests/panel-clarity.html`.
- [x] Add a focused assertion for both DOM reading order and visible geometry: total before breakdown before secondary before balance at 1200×820, 320×480 and 640×360. Read its expected failure in Chrome before editing production code.
- [x] Implement the approved structure with existing rendering/styling. Check victory, failed secondary, defeat, Test mode, Continue and mobile scrolling using existing assertions.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; read Chrome results for panel-clarity and economy. Inspect desktop/mobile victory and update their captures. Review the small diff.
- [x] Commit only this task on its branch, merge latest local `main`, squash locally with `fix: show victory total before details`, retain branch and verify final main.

## Acceptance

Exact approved order is visible and accessible. All four reward amounts, saved-building count and total/balance remain correct. Defeat still has no earnings. Test-mode notice, secondary states, saving warning, focus and Continue remain available. All required checks pass with only the existing optional audio-signal skip allowed.

## Evidence

Baseline and implementation: `pnpm test` 49 passed, 0 failed, 1 optional audio skip; lint/build passed. Chrome panel-clarity: 5 groups passed, including DOM and visible order at all three sizes; economy: 4 groups passed. New reading-order assertion failed before the markup change and passed afterward. Actual desktop/mobile captures updated. Independent diff review found no issues.

Final main verification: 49 tests passed, 0 failures, 1 optional audio-signal skip; lint/build passed. Fresh Chrome server: panel-clarity 5 groups and economy 4 groups passed. Branch retained.
