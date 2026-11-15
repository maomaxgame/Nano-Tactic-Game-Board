# Combat health labels and rotation controls implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. The user explicitly requested both planning and implementation.

**Goal:** Make map health labels informational and close to their units, and replace the rotation glyphs with the approved lower-semicircle arrows.

**Branch:** `maxime_a/2026_11_15/10h46_fix_pv_rotation`

**Base commit:** `e9da36b6ef065c532390fd1ea1294d388e14e5be`

**Spec:** `../documents/my_request/request_model.md` from the application root; approved SVGs in `../documents/my_request/previews/rotation-icons/preview.html`.

**Architecture:** Keep existing game rules, projected sprites, status groups, collision placement and accessible tile descriptions. Map status hosts become noninteractive elements; the existing HUD overflow list remains an accessible unit control. Reuse the approved SVG paths directly inside the existing rotation buttons.

**Tech stack:** Existing TypeScript, CSS, Vite, Node tests and HTML browser fixtures. No added dependencies.

## Scope and constraints

- Original request: clicks on detached enemy HP labels select the wrong unit; labels must be closer and let input reach the actual underlying map element. Apply the same behavior to allied map labels.
- Original request: two curved rotation icons in a lower semicircle, like a U. Final approved order has the arrowhead on the left for the left button and on the right for the right button.
- Preserve combat, unit selection, native keyboard/touch input, zoom, panning, playback, HP updates, effects, upgrades, all HUD controls and accessibility.
- Keep map isometric and HUD flat at every viewport. Do not create artwork, alter combat rules, redesign menus, add dependencies or publish anything.
- Work only inside this workspace and use local Git. The checkout was clean on local `main`, so use a task branch in place; no additional worktree is needed to protect unrelated work.
- Baseline: `pnpm test` reports 53 passes, zero failures and one optional decoded-audio skip. Lint and build pass. Logs and browser evidence: `../documents/validation/pv-rotation-2026-11-15/` from the application root.
- Browser baseline: combat-clarity, combat-indicators, board-rotation, unit-selection, isometric and objective-visibility pass. Unit-sizing already fails at its hidden source health-bar overlap assertion; adapt that presentation-dependent assertion to check the actual visible status without reducing its geometry coverage.
- No unresolved product decisions: icon geometry and order were explicitly approved. HUD overflow entries remain controls because they are outside the playable map and preserve existing access to hidden units.

## Review focus

- HP rectangles over valid movement cells must not intercept clicks or trigger their owner remotely.
- Crowded units, buildings, poison/upgrades and bosses must retain readable status without labels drifting across the board.
- All four rotations and 50%–200% zoom must retain correct ownership, proximity and direct sprite targeting.
- Small viewports and impossible collision layouts must keep the existing accessible HUD fallback, including touch and keyboard use.
- Approved icon order must not reverse actual rotation handlers, disable states, accessible names, shortcuts, focus or hit areas.

### Task 1: Informational, nearby map health labels

**Files:** `src/main.ts`, `src/style.css`, `tests/health-hit-testing.html`, `tests/combat-clarity.html`, `tests/combat-indicators.html`, `tests/unit-sizing.html`. Expanded validation also touches `tests/tactical-flow.html` and `tests/map-combat.html` as documented in Progress.

**Interfaces:** Existing `positionUnitIndicators()` consumes `.unit-status`, `previewBadgePositions(...)` and map/viewport geometry. Preserve logical row/column ownership, live HP/effect/upgrade content, accessible tile labels and overflow-list actions.

- [x] Add a browser regression using the real combat fixture: ally and enemy map labels are informational, pass real hit testing to underlying map content, and cannot select their owner remotely. Move a real unit by clicking a valid ground position covered by a label. Verify direct unit selection and live damage/HP updates still work.
- [x] Run the new scenario before implementation and record its expected failure on an interactive label. Command from workspace root: `node documents/validation/pv-rotation-2026-11-15/chrome-check.mjs /tests/health-hit-testing.html`.
- [x] Create non-button map hosts with pointer input disabled; retain buttons and event forwarding only in the HUD overflow list. Remove map-label hover pinning that only existed to support their interaction.
- [x] Keep label placement near the source instead of searching the full viewport: bound the existing collision search to the unit's vicinity and use the existing overflow list when no nearby readable position exists. Remove ground-click exclusion zones made unnecessary by click-through labels. Adjust local anchor spacing only if browser geometry proves it necessary.
- [x] Adapt old label-interaction tests to act through real sprites/ground while preserving their exact HP, real attack, touch allied targeting, rotation ownership and HUD fallback assertions. Extend proximity coverage across four orientations, desktop/mobile widths and supported zoom endpoints.
- [x] Run the new fixture and all affected browser scenarios; expect their explicit PASS statuses and no runtime errors. Inspect a dense combat screenshot, including crowded terrain and nearby units.
- [x] Commit the focused fix and update this plan's progress record.

### Task 2: Approved curved rotation arrows

**Files:** `src/main.ts`, `src/style.css`, `tests/board-rotation.html`.

**Interfaces:** Existing `#rotate-left` and `#rotate-right` remain native buttons with unchanged handlers and accessible text. Use the exact two approved SVG arc/filled-head paths from the preview, in the approved permuted order.

- [x] Extend the browser rotation checks to verify visible curved SVG icons and left/right head placement, while retaining actual quarter-turn, state, focus, zoom, keyboard, playback and mobile checks. Confirm the icon assertion fails with the old text glyphs.
- [x] Replace only the decorative glyphs with the approved SVGs, sized explicitly and hidden from assistive technology; preserve button geometry and all existing input behavior.
- [x] Run `/tests/board-rotation.html`; expect explicit PASS. Capture the actual updated controls in the dense-combat screenshot and compare with the approved preview.
- [x] Commit the icon change and update progress.

### Task 3: Final validation, review and local integration

- [x] Run from the application root: `pnpm test`, `pnpm lint`, `pnpm build`. Expect zero failures; document any existing optional skip.
- [x] Run browser scenarios through muted headless Google Chrome: `health-hit-testing`, `combat-clarity`, `combat-indicators`, `board-rotation`, `unit-selection`, `isometric`, `objective-visibility`, `unit-sizing`, plus affected tactical preview/input checks as indicated by the diff. The server command alone is not evidence of success.
- [x] Review the whole branch in a fresh context, resolve material findings, and rerun affected checks. Record evidence and any justified deviations here or in the task ledger.
- [x] Merge latest local `main` into the plan branch; rerun required checks if integration changes code. Commit all task work and keep unrelated changes out.
- [x] Squash merge into local `main` as authorized by `readme_flow_implement.md`, using a short `fix:` commit. Keep the plan branch. Rerun required checks on resulting `main`.
- [x] Deliver a short behavior summary, actual validation results, before/after screenshot paths, any limits and final squash SHA. No push or deployment.

## Progress

- Task 1 complete: informational click-through map labels, bounded nearby placement, preserved HUD commands and keyboard focus. Seven affected browser scenarios pass.
- Task 2 complete: exact approved lower-semicircle SVGs in the requested left/right order. Rotation fixture and native mouse/touch/Enter/Space checks pass.
- Before/after and logs: `../documents/validation/pv-rotation-2026-11-15/` from the application root.
- Validation uses the installed pnpm 10.20.0 binary; no dependency installation or upgrade was needed. Fresh review and the focused fix pass are complete; all required branch checks pass. Local squash integration and verification complete.
- Fresh review found only the known stale-label exception during a match restart. A persistent tactical-flow assertion reproduced it before the fix. Resolve units from the displayed snapshot (`viewMap ?? game.map`) before placing labels; skip absent units and let stale hosts be removed normally.
- Expanded baseline comparison used an archived copy of exact base `e9da36b` inside the workspace. `map-combat` already counted overlay copies as extra units; scope its exact 11-bar assertion to the map table. No game rules change.
- Optional `panel-clarity` already fails on the base revision: it expects obsolete movement wording, and adapting that first assertion exposes outdated reward expectations too. Leave this unrelated team/reward-panel scenario unchanged and report its baseline failure; the required affected map/HUD/rotation scenarios remain gates.
- An unobstructed poisoned/upgraded unit exposed an overly broad sprite obstacle: use the bottom of its complete status group, not the HP bar above its upgrade row. A focused browser assertion failed before this correction, ensuring the group stays at its natural anchor with all status information intact.

- Final branch verification: pnpm 10.20.0 test (53 pass, 0 fail, 1 existing optional audio skip), lint and build pass. All 13 affected Chrome scenarios pass with zero runtime errors; native mouse, touch and keyboard checks pass.

- Resulting main reverified: pnpm test/lint/build pass, all 13 affected browser scenarios pass with zero runtime errors, all three native-input checks pass, and after.png was refreshed and inspected. Final closeout changes only this plan status; application and test sources remain identical to the verified squash. The task branch is retained and nothing was pushed or deployed.
