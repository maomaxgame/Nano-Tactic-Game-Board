# Deployment Cell Clicks Fix Plan

**Branch:** `maxime_a/2026_11_08/23h27_fix_deployment_clicks`

**Base commit:** `960da9da58c1179fbe7223e2e04dec25980560e5`

## Request and scope

Player reports that initial deployment requires clicking the bottom-left part of an available cell. Every exposed part of the isometric cell must accept the same placement click. Preserve sprite selection in combat, keyboard and touch input, deployment swaps, panning, zoom and the isometric projection. No change to placement rules or artwork.

## Investigation

`src/style.css` makes real unit silhouettes clickable through `.tile-unit::after { pointer-events: auto }`. Movement previews already override this; deployment ghosts currently do not. The deployment hover handler recreates its ghost, so an interactive ghost can intercept the pointer and disappear before the click completes. Confirm the mechanism using actual rendered hit targets, rather than the existing direct `button.click()` checks.

Affected paths: `src/main.ts` (`unitSprite`, `renderDeploymentPreview`, table hover/click handlers), `src/style.css` (unit silhouette and preview pointer rules), `tests/deployment.html` (deployment regression), existing `tests/isometric.html`, `tests/unit-selection.html`, `tests/movement-planning.html`, `tests/tactical-flow.html` and `tests/bridge-exits.html` (nearest shared selection/preview gates). Keep the production change at the CSS layer if hit-testing proves this cause.

### Task 1: Reproduce and correct pointer interception

- [x] Establish automated baseline with `pnpm test`.
- [x] Extend `tests/deployment.html` with rendered `elementFromPoint` probes at the center, near all four diamond tips and four interior diagonals for every unit type. Assert the correct tile is hit, no deployment ghost intercepts input, and clicking the actual hit target places the pending unit on that tile.
- [x] Open this scenario in Google Chrome and observe the expected failure before changing production CSS.
- [x] Apply the smallest correction, reusing the existing pointer-transparent preview rule and keeping real unit hitboxes clickable.
- [x] Verify the scenario passes; check native coordinate clicks over different parts of available cells.

### Task 2: Validate and integrate locally

- [x] Run `pnpm test`, `pnpm lint` and `pnpm build` from the frontend root. Preserve all existing behavior assertions.
- [x] In Google Chrome verify deployment, tactical flow, isometric geometry, real unit selection, movement previews and bridge layering. Inspect actual placement and hover behavior.
- [x] Obtain one fresh read-only review of the narrow diff; resolve important findings.
- [x] Record evidence here, commit on the fix branch, merge latest local `main`, then perform the authorized local squash merge. Keep the fix branch.
- [x] Verify resulting `main` with required commands and the focused Chrome scenario; report the squash SHA and any limitations.

## Acceptance

- All nine tested positions within every deployment diamond reach its tile, across all four pending unit sprites.
- Preview graphics never receive pointer input; clicking an exposed area places on that logical cell.
- Real unit silhouettes, swaps, keyboard/touch input, panning, zoom and isometric presentation remain functional.

## Evidence

- Baseline `pnpm test`: 40 passed, zero failed, one pre-existing opt-in decoded-audio check skipped.
- Browser RED: `FAIL: sprite 0: deployment ghost must not intercept point 0,0`. The center actually hit the preview silhouette, confirming the CSS mechanism.
- Production correction: add `.deployment-ghost .tile-unit::after` to the existing `pointer-events: none` preview exemption. Real unit silhouettes retain `pointer-events: auto`.
- Browser GREEN: `tests/deployment.html` reports **6 deployment checks passed**, including all 36 hit probes and placement through the actual hit targets.
- Native Chrome clicks at the north of cell 0,0, upper-right of cell 0,1, center of cell 1,1 and upper portion of cell 2,0 placed Cutter, Rifle, Grenade and Pusher respectively. The counter advanced 4 → 3 → 2 → 1 → complete.
- Focused Chrome runner: **PASS — 6/6 browser scenarios (normal motion)**: deployment (6 groups), tactical flow (7), isometric (11), unit selection (9), movement planning (10), bridge exits (16).
- Full `pnpm test` after the correction: 40 passed, zero failed, same one opt-in audio skip. `pnpm lint` and `pnpm build` passed.
- Fresh independent review: no substantive findings, no declined judgments. No unrelated behavior, artwork or geometry changed.
- Local integration preserves the fix branch; post-squash test/lint/build and the focused deployment scenario are the final gate, with the resulting SHA reported in the final response.
- The full 18-scenario browser suite is intentionally not repeated for this isolated deployment-ghost selector change; the six nearest scenarios cover the affected pointer, selection and projection paths.
