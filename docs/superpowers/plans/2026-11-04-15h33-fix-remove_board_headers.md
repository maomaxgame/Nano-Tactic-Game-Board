# Remove Board Headers Implementation Plan

> Implement inline using superpowers:executing-plans. Track completion below.

**Goal:** Remove the board coordinate headers and their reserved space without changing gameplay.

**Branch:** `maxime_a/2026_11_04/15h33_fix_remove_board_headers`

**Base commit:** `e86418401e5532f9bfc6726c12c6e0ea31c1aed6`

**Spec:** Original request captured below. Source was `../documents/my_request/request_model.md`; the user replaced it during implementation with a separate movement-rule request, then explicitly confirmed to finish only the headers. Leave the new request untouched.

**Original request:** Remove top column numbers, left row numbers, top-left `+`, and header strips shown in `../documents/my_request/Capture d’écran 2026-11-04 à 14.23.09.png`.

**Original acceptance criteria:** No coordinate headers, corner marker, or empty header strips. Preserve terrain, units, health labels, selection, dimensions, and gameplay. Keep square cells and responsive fitting; keep click/hover targeting aligned after panning and browser zoom. Run `pnpm build` and verify affected board behavior in the browser.

**Architecture:** Keep the existing HTML table, cell buttons, accessible caption, and data-row/data-column event targeting. Remove header markup and styles; remove the 28 px header allowance from the existing tile-size calculation.

**Tech stack:** TypeScript, Vite, CSS, existing assert-based Node tests; Node >=22.12.0 and pnpm 10.20.0.

## Scope and constraints

- Touch `src/main.ts` (renderMap), `src/style.css` (header rules), `src/panning.ts` (fitTileSize), and `src/panning.test.ts` (fitting regression).
- Preserve terrain, units, health labels, selection, dimensions, square cells, keyboard navigation, accessible cell descriptions, and outer shadow/border.
- Keep the existing two-tile stage padding, panning, and readable tile limits (28–72 px). These are outside the header strips; small viewports continue scrolling.
- No new dependency, renderer abstraction, gameplay change, or custom zoom feature. Zoom verification uses browser zoom.
- Callers: renderMap/fitMap and ResizeObserver; pointer targeting uses DOM cell attributes, not pixel offsets. No fixture, export, configuration, or gameplay test changes needed.
- No unresolved decisions. No lint script exists; use tests, build, diff review, and browser checks.

## Review focus

- First/last cells remain targetable after header removal.
- Dragging suppresses clicks and preserves cell alignment.
- Browser zoom and viewport resizing preserve square cells and readable scrolling.
- Health labels and selection highlights remain visible.
- Accessible caption, cell descriptions, and keyboard navigation survive removal of table headers.

## Task 1: Remove headers and reclaim their space

- [x] Update fitting assertions to require the largest fitting tile size without the 28 px header reservation, retaining four tile widths of existing stage padding. Run `pnpm test`; confirm the new assertions fail on the old calculation.
- [x] Remove column heading generation, row heading cells, thead/corner markup, and four obsolete CSS header rules. Preserve caption/tbody and all cell markup.
- [x] Remove the 28 px subtraction in fitTileSize and update its comment. Run `pnpm test` and `pnpm build`; expect all existing test modules and build to pass.
- [x] Start `pnpm dev --host 127.0.0.1`; inspect desktop and narrow viewports in browser. Confirm no th/thead or header strips, board dimensions, square cells, border, cell hover/click, unit/health/selection rendering, keyboard navigation, panning, and browser zoom. Save visual evidence in `docs/superpowers/evidence/`.
- [x] Review diff against spec, record checks, and commit implementation on this branch.
- [x] Confirm local main remains at the recorded base before integration. Squash merge and post-merge checks follow the implementation commit per `../readme_flow_implement.md`; report their results and final SHA in the completion message. Keep plan branch.

## Validation record

- Baseline: `pnpm test` passed (6 test modules); `pnpm build` passed. Working tree clean on local main at Base commit.
- Regression: new maximal-fit assertion failed on the old 28 px reservation (5 modules passed, panning failed), then passed after removing it.
- Implementation: `pnpm test` passed (6/6 modules), `pnpm build` passed, `git diff --check` passed. No lint script is configured.
- Chrome: desktop and responsive 320 px inspected; no coordinate bands or corner marker, square cells, border, terrain, health labels, and selection highlights visible. Pointer selection remained correct after panning and browser zoom; ArrowRight + Enter moved the medium-range unit from row 9/column 6 to row 9/column 7. Accessible caption and row/column button descriptions preserved. Native titles remain attached to the same buttons; hover has no separate coordinate conversion.
- Visual evidence: `docs/superpowers/evidence/2026-11-04-board-without-headers-desktop.png` and `docs/superpowers/evidence/2026-11-04-board-without-headers-narrow.png`.
- Independent read-only review found no actionable issues and independently passed tests/build/diff checks.
- Ruling: retain existing stage padding and minimum tile size; they support panning/readability and are not coordinate header gutters. No gameplay or movement-rule changes.
- Execution was kept in this clean checkout on the requested plan branch, inside the authorized workspace; no additional worktree or dependency needed.
