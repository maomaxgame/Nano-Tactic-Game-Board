# Map layout and selection panel implementation plan

**Branch:** `maxime_a/2026_11_04/14h16_feature_map_layout_selection`
**Base commit:** `231f049dee8f596d3156efbc3f9d79638e324df7`
**Spec:** `../documents/my_request/request_model.md` (outside frontend repository).

**Goal:** A 20-column × 15-row board with bounded camera breathing room and an understated, reference-inspired top selection panel.
**Architecture:** Preserve the accessible HTML table, native scrolling, existing gameplay and settings. Centralize example dimensions, use a padded scroll stage for camera bounds, and render a selection preview from existing sprite atlases. No dependencies.
**Tech stack:** TypeScript, Vite, CSS, Node assert-style tests.

## Original request and scope

Implement every functional requirement and acceptance criterion in the spec: 20 × 15 now, easily changeable to 30 × 15; square tiles; responsive 16:9 layout; bounded non-playable margins; top information panel with current-selection image and neutral fallback; preserved gameplay, keyboard, drag and settings controls. Use the supplied graphical references (portraits, framed panels, team accents, readable stats), without copying screenshot art.

## Decisions and exclusions

- Existing renderer is a table, not canvas. Keep accessibility and existing engine; no rendering rewrite.
- Two tile widths of background padding on every edge. Native scrolling supplies hard outer limits without inertia or bounce.
- Size tiles from the available viewport and actual grid dimensions; retain a readable lower bound and scroll for larger boards/smaller screens.
- No dedicated face portraits exist. Reuse unit/building sprites for the selection image, terrain sprites where appropriate, and a neutral empty-selection fallback. Missing face artwork is a delivery limitation.
- Preserve existing map size dialog; do not add another size selector. Browser zoom is the existing zoom mechanism; no new game zoom controls.
- No gameplay redesign, asset library, new character identities, dialogue or battle scene system.

## Review focus

- Last row placements and bridge traversability after rectangular generation.
- Restart and resize do not restore obsolete dimensions or stale selection.
- Margins never create tile buttons or game coordinates; drags must not act as clicks.
- Portrait updates for both teams, empty cells, deselection and turn transitions.
- HUD wrapping, viewport resizing/browser zoom, keyboard focus and bounds at all four edges.

## Tasks

### Task 1: Rectangular example map
Files: `src/map.ts`, `src/map.test.ts`, `src/game.test.ts`, `src/main.ts`, `docs/game-rules.md`.
- [x] Change dimension expectations to 15 rows, 20 columns; keep all ground/building/unit kinds and three units per team. Run `pnpm test` and observe failure.
- [x] Export one example-size constant; use it in generation and reset text. Relocate out-of-bounds last enemy to an in-bounds land cell. Keep existing bridge. Update fixtures that assume 20 rows and document default dimensions.
- [x] Run `pnpm test` and `pnpm build`; expected success.
- [x] Commit task changes.

### Task 2: Camera stage and selection HUD
Files: `src/main.ts`, `src/style.css`, `src/panning.ts`, `src/panning.test.ts`; add `src/selection.ts` and `src/selection.test.ts` only for independently testable selection presentation; update `package.json` test compilation.
- [x] Add failing checks for viewport tile sizing at 20 × 15 and 30 × 15, very small viewports and size limits. Add failing selection checks for both teams, buildings, terrain, empty selection and neutral missing art.
- [x] Implement small pure sizing/presentation helpers. Use a two-tile padded scroll stage, centered initial view, native bounded panning and tile size recalculated on viewport/grid changes. Keep scroll offset on selection renders.
- [x] Add compact framed preview beside existing HUD information; render selected sprite with correct team/type or neutral fallback. No image requests for missing art. Frame/team accents and panel depth follow references; preserve all status/action content.
- [x] Verify `pnpm test` and `pnpm build`; commit task changes.

### Task 3: Browser proof, review and integration
- [x] Serve using `pnpm dev --host 127.0.0.1`. Inspect at 1366 × 768 and 1920 × 1080 (16:9), plus narrow viewport/browser zoom.
- [x] Exercise selection/deselection, both teams, movement, combat/turns, keyboard, drag suppression, all four margin bounds, restart and 30 × 15 resize. Confirm square cells, readable HUD and no overlap. Capture screenshots.
- [x] Run fresh whole-branch review; fix relevant findings and rerun affected checks.
- [x] Update plan with evidence and limitations. No standalone lint script exists; TypeScript build checks source.
- [x] Commit implementation; integrate latest local main on this branch, then squash locally to main per `readme_flow_implement.md`. Preserve branch.
- [x] Rerun `pnpm test` and `pnpm build` on main; report plan, branch, squash SHA, camera margin and missing face portraits.


## Execution evidence and rulings

- Baseline: `pnpm test` (five test files), `pnpm build` passed on base `231f049`.
- Task 1 RED: map assertion failed with `expected 15 rows of 20 cells`. GREEN: all five test files passed after default dimensions/last enemy placement and fixture updates.
- Task 2 RED: test compile failed on the not-yet-created selection module; added sizing assertions also required the missing sizing helper. GREEN: six test files and production build passed after implementation.
- Pure tests cover default rectangular dimensions, all terrain/building/unit types, three units per team, bridge traversability, resizing, selection presentation for every team/type, terrain/building/neutral fallback and viewport sizing limits at 20 × 15 and 30 × 15.
- Browser proof via native Chrome: exact responsive viewports 1366 × 768 and 1920 × 1080 showed complete square-tile boards and non-overlapping HUD. A 320-pixel viewport showed wrapped readable HUD/actions with scrollable map. Screenshots inspected in the tool results.
- Browser interactions: allied selection, mouse and arrow-key/Space movement, all three enemy previews, blank-margin deselection, repeated drags to both diagonal limits, resize to 30 × 15, restart back to 20 × 15, and enemy turn clearing the preview were exercised. Dragging the blank margin did not select or move a unit. Combat regression is covered by the existing automated tests rather than a complete manual match.
- Browser zoom checked at 80% and 100%; board/HUD remained usable. No dedicated game zoom existed to preserve.
- Ruling: stage adds two tile widths per edge plus any extra centered viewport space. This guarantees pan travel even when the board fits; the margin is a minimum, not an exact background width.
- Ruling: actual window resize now also recenters after recalculating tile size; browser testing showed retaining the old scroll offset after a large viewport change could leave the board against an edge.
- User-reported enemy preview offset reproduced. Atlas red sprites sit higher than blue sprites. Preview-only vertical background position adjusted to 95%; all three enemy previews visually checked. Board sprites unchanged.
- Initial independent whole-branch review requested DOM visual proof, completed above. Follow-up review caught HUD wrapping triggering the resize observer and resetting a panned view: observer now only fits tiles, and actual window resize alone recenters. Selection renders retain scroll offsets. No lint command configured; `pnpm build` runs TypeScript checks. No dependencies added.
- Limitations: no dedicated face portraits; existing unit sprites used. No new gameplay systems, projection changes, battle scenes or asset copying. Browser test errors seen were the existing missing favicon and browser extension warnings, not application runtime failures.
- Local workspace was clean on main; work stayed in the existing workspace on the named branch. No unrelated changes or network Git operations.

- Follow-up browser regression proof at 320px: manually set camera to scrollLeft=300, scrollTop=0, then selected the visible enemy. HUD height changed from 168px to 198px while measured camera remained (300, 0). This confirms HUD resizing no longer recenters.
