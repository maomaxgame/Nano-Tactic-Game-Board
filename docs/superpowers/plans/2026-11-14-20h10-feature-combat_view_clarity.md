# Combat View Clarity Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Checkboxes track verified deliverables.

**Goal:** Make dense battles readable, support four isometric board orientations, investigate black tiles, and reduce measured rendering/simulation stalls without changing gameplay.

**Branch:** `maxime_a/2026_11_14/20h10_feature_combat_view_clarity`

**Base commit:** `603e7d9b1abc843be662812c07ea1ff84b8c41ae`

**Spec:** `../documents/my_request/request_model.md` from the application root. User explicitly requests both planning and implementation; continue after committing this plan.

**Architecture:** Preserve the DOM table, 2D isometric ground matrix, upright sprites, screen-aligned HUD, and logical game coordinates. Rotate presentation coordinates and table row/column ordering only. Keep exact health, upgrades, poison, forecasts and accessibility; simplify their grouping and emphasis. Optimize confirmed hotspots with equivalent outputs, using existing modules and no dependencies.

**Tech Stack:** TypeScript, Vite, CSS, native browser APIs; pnpm 10.20.0; Node.js ^20.19.0 or >=22.12.0. Google Chrome headless, muted at browser level.

## Request and scope

1. Analyze all 18 supplied combat captures; simplify visual hierarchy without removing information or controls.
2. Add accessible curved-arrow buttons for clockwise/counterclockwise 90-degree view changes; four orientations, unchanged game state.
3. Improve identifying/selecting/targeting units behind other objects while preserving gameplay visibility rules.
4. Reproduce and diagnose black cells during camera motion/zoom, fix confirmed causes, and document unconfirmed symptoms honestly.
5. Measure rendering, UI, audio and combat simulation; improve proven bottlenecks and compare fluidity/memory in matching scenarios.

No combat-rule changes, new art, new dependencies, top-down fallback, decorative effects, or unrelated refactoring. If new map art proves essential, follow `../readme_flow_artwork.md`.

## Evidence and baseline

- Clean local `main` at recorded base; working in place on dedicated branch, no unrelated changes to isolate.
- `pnpm test`: passes (53 Node subtests passed, 1 pre-existing optional signal test skipped; TypeScript assert suites also execute).
- `pnpm lint`, `pnpm build`: pass. Logs: `../documents/validation/combat-readability/baseline-*.log`.
- Screenshot contact sheet: `../documents/validation/combat-readability/references.png`. Repeated displaced health/upgrade labels and overlapping forecasts obscure dense units.
- Chrome baseline started with existing isometric, combat-indicator, readability, selection, preview, poison, facing, terrain, tactical-flow, audio and performance scenarios; save all results before changing affected code.
- Simulation investigation found allocation-heavy `updateResult()` invoked repeatedly inside candidate enemy forecasts. Alternating paired scan experiment preserves exact preview/action/final-state output; record full numbers and limits in validation report.
- Black-cell cause remains unconfirmed. Test camera/zoom before claiming a fix.

## Global constraints and review focus

- Preserve every current action, setting, feedback, accessibility path, and numeric health/upgrade/poison information. Adapt presentation assertions only, preserving their behavior guarantees.
- Reuse current artwork and animations (at most four drawn frames per animation); no newly drawn map objects planned.
- Keep rectangular maps correct in all orientations, including ground edges, bridges, projectile/push/movement paths, facing, and depth.
- Test selected-cell focus, keyboard navigation, pointer/touch targeting and viewport changes after rotation. Disable rotation during playback rather than interrupting combat.
- Keep low-zoom and narrow-viewport labels legible, nonoverlapping, reachable and bounded; preserve exact current/maximum health and duplicate upgrades.
- Verify animation/reduced-motion parity, uninterrupted audio settings/music, and cleanup of stale overlays after death/movement.
- Do not infer native audio performance from JS mocks, headless FPS from physical display refresh, or a black-cell fix from passing logic tests.

## Task 1: Rotation geometry and interaction contracts

**Files:** `src/isometric.ts`, `src/isometric.test.ts`, `src/combat-animation.ts`, `src/combat-animation.test.ts`, `src/unit-animation.ts`, `src/unit-animation.test.ts`, `src/navigation.ts`, `src/navigation.test.ts`.

**Interfaces:** Add `rotateCell(position, rows, columns, rotation = 0)` returning view row/column. Extend `projectCell(position, rows, size = 100, rotation = 0, columns = rows)`, `projectVector(from, to, size = 100, rotation = 0)`, `intentConnections(plans, hovered?, rows = 0, rotation = 0, columns = rows)`, `unitFacing(teamID, from, to?, rotation = 0)`, and `nextCell(key, position, rows, columns, rotation = 0)` without breaking existing defaults.

- [x] Add failing tests for all four rotations on 3x5 geometry, inverse rotations, projected cell/vector consistency, arrow paths, screen-relative keyboard steps and sprite facing. Confirm expected failures with `pnpm test`.
- [x] Implement integer quarter-turn transforms and propagate optional orientation through existing pure helpers. Four clockwise turns and opposite turns must return original values without mutating inputs.
- [x] Run `pnpm test` and `pnpm lint`; commit this independently testable geometry change.

## Task 2: Four playable isometric views

**Files:** `src/main.ts`, `src/style.css`, `tests/board-rotation.html`, existing browser fixtures as needed.

**Interfaces:** A view-only `rotation` state, two accessible `#rotate-left`/`#rotate-right` buttons; existing `renderMap`, `fitMap`, `animateMovement`, previews and connections consume orientation. Map datasets expose orientation for fixture assertions.

- [x] Add browser regression checks: 10x12 and rectangular custom maps, logical coordinate hit-testing, flat HUD, exact four-turn/opposite-turn restoration, stable combat state, selection and focus, arrows/keyboard/facing, movement and push paths, terrain edges, zoom/pan, 390px and desktop layouts, reduced motion.
- [x] Confirm checks fail before controls exist.
- [x] Reorder rendered table cells by view coordinates, compute rotated depths/edge sides, update every projection/facing caller and fit dimensions, preserve logical data attributes. Disable controls during playback/result; preserve zoom and selected-cell anchor when rotating.
- [x] Run geometry suites and affected Chrome scenarios, inspect screenshots for all four orientations; commit.

## Task 3: Dense-combat clarity, hidden-unit access and render diagnosis

**Files:** `src/main.ts`, `src/style.css`, `src/combat-animation.ts` if measured layout hotspot warrants it; `tests/combat-indicators.html`, `tests/combat-clarity.html`, existing preview/poison/readability checks.

- [x] Capture reproducible dense baseline (24 enemies, 5 allies, upgrades/poison, fixed 1200x800 and 390px viewports, 50/100/200% zoom). Record render timing, long frames/tasks, layout cost, heap after GC, and CPU profile; test pan/zoom at board corners and save before screenshots.
- [x] Add failing checks that status information remains associated with its unit, obscured units can be selected/targeted through visible labels, labels do not cover HUD or overlap, and detailed damage/poison/push consequences remain accessible.
- [x] Group related status information into compact, consistently placed labels using existing health/upgrades/poison markup. Reduce competing outlines/stripes/text decoration while keeping all values and danger distinctions. Evidence-led adjustment: use cached foreground HTML labels with tethers instead of SVG foreignObjects; forward interaction to existing logical-cell behavior.
- [x] Batch geometry reads and style writes; avoid repeating unchanged preview/layout work during continuous zoom/pan. Only optimize rendering code with baseline evidence.
- [x] Diagnose any reproduced black-cell failure and add focused regression. If not reproduced, document exact camera/zoom scenarios, screenshots and environment limitation; do not claim correction.
- [x] Run all affected Chrome scenarios, inspect dense/narrow/edge and four-orientation screenshots, compare measured frame/layout/heap data, and commit.

## Task 4: Measured simulation improvement and final proof

**Files:** `src/game.ts`, relevant existing `src/*.test.ts`, `docs/validation/combat-view-clarity.md`, `docs/screenshots/`.

- [x] Add a regression test exercising ordered survivor/objective resolution on dense maps; retain every existing mission/difficulty/escort/combat assertion. Confirm test coverage and baseline behavior before optimizing.
- [x] Replace allocation-heavy map flattening in `updateResult()` with an equivalent ordered nested scan. Keep result predicates and gameplay rules unchanged. Run paired benchmarks against the base snapshot with exact preview/action/final-state equality across objective/difficulty cases.
- [x] Examine audio reuse/decode/play dispatch and browser audio scenarios. Leave audio unchanged unless native/profile evidence identifies a bottleneck; document measurement limits.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; complete browser checks and performance comparisons in matching environments. Save before/after screenshots and concise French evidence report covering every requested item and limitation.
- [x] Review full branch diff against specification, fix findings, merge latest local `main` into plan branch and rerun affected gates if it advanced.
- [x] Once acceptance and required checks pass, squash merge into local `main` with `feat: improve combat clarity and rotation`, rerun required checks on resulting main, retain plan branch, and report squash SHA.

## Verification commands

From application root: `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm test:browser` (fixture server only).

From workspace root, with isolated muted Chrome on port 9244: `node documents/validation/combat-readability/browser-checks.mjs <phase> <scenario...>`. Check each page's final pass state and report content; server startup alone is insufficient. Benchmark scripts/results live in that same validation directory. Store committed summary and selected screenshots in application `docs/`.

## Acceptance

All five request sections are either implemented and verified or, for an unconfirmed reported artifact, accompanied by reproducible investigation evidence and explicit remaining uncertainty. Rotation works in all four orientations while preserving HUD and game state. Exact existing information and controls remain accessible. Paired measurements prove improvement at confirmed hotspots without altered combat output or retained-memory regression. Required checks pass before local squash integration.

## Execution notes

- Validation details and source fingerprints: `docs/validation/combat-view-clarity.md` and `docs/validation/combat-view-results.json`.
- Status overflow reuses the existing unit roster. Native pointer/keyboard, viewport saturation, cache resizing and panel growth have focused RED→GREEN checks.
- Interactive label metadata uses `data-unit-row` / `data-unit-column`; map-cell `data-row` / `data-column` stays unambiguous.
- Legal ground centers and objective markers are reserved during label placement. Existing objective route-forest occlusion was reproduced on the base and corrected by clipping route foliage to its ground footprint.
- No new result-rule unit test duplicates the implementation: existing suites plus exact equivalence across 48 objective/difficulty/terrain cases and 877 actions prove the traversal optimization.
- Black-cell symptom remains unconfirmed after 72 final camera checks and 24 active captures. Investigation and limitations are delivered; no unsupported fix claim.

Latest local main integrated before squash: `603e7d9b1abc843be662812c07ea1ff84b8c41ae` (already up to date). Local squash completed. Resulting main passed fresh `pnpm test` (53 pass, one existing optional skip), lint, build, and both clarity/rotation Chrome scenarios. All 17 recorded source/test fingerprints match. Plan branch retained; final squash SHA is reported with delivery.
