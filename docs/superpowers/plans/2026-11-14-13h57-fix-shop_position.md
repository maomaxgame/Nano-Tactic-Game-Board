# Shop position implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this single task. The user explicitly requested planning and implementation in this session.

**Goal:** Keep the shop icon and caption entirely on Hélion's yellow land across supported map sizes, with existing interactions intact.

**Architecture:** Keep the existing native shop button and percentage map coordinates. Move its icon inland; position its caption just above and to the right using the existing marker layout pass. Compact caption padding on small maps, retaining the existing mobile font size, so it clears the coastline and Hélion's mission ring. No new component or dependency.

**Tech Stack:** TypeScript, CSS, Vite, pnpm 10.20.0, muted headless Google Chrome.

**Spec:** `../documents/my_request/request_model.md`; screenshots referenced there; repository `AGENTS.md`.

**Branch:** `maxime_a/2026_11_14/13h57_fix_shop_position`

**Base commit:** `b63fc87af30afad85fb4b070f18d7d1f392714df`

## Original request and scope

The shop currently straddles the northwest coastline of Hélion. Move its icon and “Boutique” caption entirely onto yellow land, with visible water clearance, without masking capitals, missions, or services. Keep the interactive area aligned, preserve hover/click/keyboard/opening/purchases, and retain placement on resize. Verify in muted Google Chrome and provide an after screenshot.

Only shop marker positioning and compact caption layout change. Exclude artwork, map geography, other marker positions, dialogs, purchases, progression, audio settings, and tactical map projection.

## Global constraints

- Work only inside the existing nano-tactic-board-game workspace; preserve unrelated work.
- Follow `readme_flow_plan.md`, then `readme_flow_implement.md`: commit plan, implement on this branch, integrate local main, squash locally, verify main, retain branch.
- Reuse existing controls and styles; preserve accessibility and every existing behavior assertion.
- Browser tests use Google Chrome with audio muted. No desktop mouse control.
- No new artwork or dependencies. Preserve the game's 2D isometric playable map and flat HUD.

## Evidence and assumptions

- Clean local main at the recorded base; an in-place branch is sufficient. No additional worktree is necessary.
- Current inline shop coordinates are `66% / 18%`. Icon, caption and click behavior already belong to the same button.
- Services use `positionMarkers()` on image load, resize and ResizeObserver updates. Its generic caption gap can put the caption over water on small maps even after moving the icon.
- Pixel/layout probes found an inland icon anchor at `69% / 25.5%`, with its caption toward `79% / 23.5%` on compact maps. On larger maps, cap horizontal spacing at the existing service gap to keep icon and caption grouped.
- At compact sizes, use the existing 9px mobile font and `0 1px` caption padding. No information is hidden or truncated. This is necessary to keep the caption above the mission ring inside the narrow island.
- No unresolved product decision; Hélion is explicitly identified in the request.
- Baseline: `pnpm test`, `pnpm lint`, `pnpm build` pass. Existing Chrome scenarios services, upgrades, world-map-viewport, world-map, services-integration and world-map-cards pass.

## Files and affected paths

- Modify `src/world-map-screen.ts`: shop anchor and caption coordinates inside `positionMarkers()`.
- Modify `src/world-map.css`: compact shop caption spacing and existing mobile font size only.
- Extend `tests/services.html`: real image-pixel land coverage, marker/caption separation and mission-ring clearance at 1280×720, 1024×600, 601×451, 640×360 and 320×480, including six missions.
- Reuse `tests/services-fixture.html` and its real PlayerProgress instance; no fixture changes expected.
- Preserve callers of `createWorldMapScreen()` and `createShopPanel()`, service reveal, native button events and existing shop/dialog/purchase checks in `tests/upgrades.html`.
- Validation artifacts and runner: `../documents/validation/shop-position/` (outside the frontend Git repository, inside the requested workspace).
- No package script, export, configuration or save-data changes.

## Review focus

1. Compact maps: caption must clear both irregular coastline and full Hélion mission ring, without reducing text below the existing 9px mobile size.
2. Dense mission offers: keep all six capitals and other service labels visible and reachable.
3. Actual inputs: hover highlight, Tab focus, Enter activation, Escape closure and pointer hits must reach the moved button or its caption.
4. Resize: normalized icon/caption placement must track the map image rather than the viewport letterbox.
5. Existing progression and transactions: locked/unlocked state, reveal interruption, purchase costs, inventory and focus restoration must stay unchanged.

### Task 1: Move the shop inland and prove preserved behavior

**Interfaces:** No public API changes. Consume the existing shop button, image bounds, label bounds and marker radius from `positionMarkers()`; keep its existing event handlers and panel wiring.

- [x] Add `shopOnLand(width, height)` to `tests/services.html`. Draw the actual world-map image to a canvas, map the shop icon/caption rectangles plus 1 CSS px margin back to image pixels, and assert yellow Hélion land. Assert they do not overlap each other, other visible marker symbols/labels, or mission rings. Keep existing checks intact; call at each existing viewport, with ordinary and six-mission offers.
- [x] Run `node ../documents/validation/shop-position/browser-checks.mjs red` from the frontend. Expected: FAIL on shop land coverage at current `66% / 18%`, before editing production code. Chrome and `pnpm test:browser` must be running.
- [x] Move only the shop button to `left:69%;top:25.5%`. In `positionMarkers()`, place its caption horizontally by `min(mapWidth * .1, radius + 6 + labelWidth / 2)` and center it vertically at `center.y - mapHeight * .02`, retaining the existing obstacle check. Other markers keep their existing placement.
- [x] Add the shop-only compact caption rule using the existing world-viewport size container: `@container (max-width: 600px) or (max-height: 327px)` with `font-size: 9px; padding: 0 1px`. This corresponds to a fitted map about 600px wide, including height-constrained desktop windows. Preserve text, contrast, hover/focus effects and all button/dialog handlers.
- [x] Run the red browser command again. Expected: PASS, all services checks including the new regression.
- [x] Run the six browser scenarios with `node ../documents/validation/shop-position/browser-checks.mjs branch`. Expected: all report `data-state="passed"`; upgrades retains transaction and focus assertions, services retains reveal/accessibility assertions, and viewport retains whole-map checks.
- [x] Inspect actual rest/hover/focus and real pointer/keyboard activation in muted Chrome at 1280×720, 1024×600, 640×360 and 320×480. Verify click targeting for icon, caption and nearby capital, Escape/focus restoration and a real purchase. Save screenshots and results under `../documents/validation/shop-position/`.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, and `git diff --check`. Expected: all exit 0.
- [x] Review the complete diff against the request and review focus; commit only the plan and relevant source/test changes on the recorded branch.

## Local integration gates

Execution results and final commit are recorded in `../documents/validation/shop-position/verification.json`.

1. Integrate latest local main; rerun required checks if it advanced. Squash into main using `fix: move world shop inland`; retain the plan branch.
2. On resulting main, rerun `pnpm test`, `pnpm lint`, `pnpm build`, `git diff --check`, and `node ../documents/validation/shop-position/browser-checks.mjs main`. Expected: all exit 0, six browser scenarios pass, working tree clean. Report commit, screenshot, results and limits.

## Exact browser setup

From the frontend: `pnpm test:browser` (fixture server at `http://127.0.0.1:5174`).

Launch dedicated Google Chrome with `--headless=new --mute-audio --disable-gpu --remote-debugging-port=9226` and a task-owned profile under `../documents/validation/shop-position/chrome-profile`. The artifact runner uses Chrome DevTools Protocol and Node's built-in fetch/WebSocket; no package installation.

The sandbox initially denied local listening/Chrome launch. Retrying with execution permission succeeded. Vite's initial dependency scan warns about virtual fixture imports; actual fixture loading and all six baseline scenarios succeed. Record this existing warning, do not change unrelated configuration.

## Completion record

- Original regression failed on the old shop icon at 1280×720, pixel 825,126; the initial fix passed all four planned sizes.
- Added the adjacent breakpoint case 601×451. It failed with the caption on water (pixel 902,397): viewport media queries missed a small fitted map just above both thresholds. Reuse the existing map container instead; no public API or artwork changes.
- Close any existing mission card before testing map-at-rest hit targets; an intentionally open mission overlay can otherwise cover a distant capital independently of the shop.
- Full execution evidence, screenshots, final integration and main verification are recorded in `../documents/validation/shop-position/verification.json`.

Independent whole-branch review of `b63fc87..d0c0012`: ready to merge; no Critical, Important, Minor or declined findings.
