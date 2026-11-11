# Complete World Map and HQ Mission Briefings

Plan: [complete map fit and added briefing request](../superpowers/plans/2026-11-11-11h29-fix-world_map_fit.md).

## Complete-map presentation

The user superseded the panning request: useful map geography must be entirely visible without dragging or scrolling. The generated 1280 × 800 bitmap remains unchanged at **32,836 bytes**. Only displayed empty-water rows are cropped: 48 source pixels above, 56 below, leaving a 1280 × 696 frame. Decoded-pixel inspection measured land bounds x35–1254 / y60–724, safely within the retained rows 48–744.

The frame fits both available dimensions proportionally using CSS size-container units. Image and capital points retain their common original coordinate layer; continents are not stretched. World-map panning import, state, capture, listeners, minimum width and instructions were removed. Combat panning and tactical projection are unchanged.

`tests/world-map-viewport.html` supersedes the removed panning fixture while retaining screen, capital, click/focus, card and stable-offer coverage. Chrome first failed on the old internally scrolling map, then passed three groups covering:

- 1280 × 720, 1024 × 600, 640 × 360 and 320 × 480: no page/map overflow, visible header/instructions/legend, full land bounds, all capital points and region names within the cropped frame.
- Original image proportions, shared marker coordinates, exact empty-water crop and readable mission cards.
- Click/touch, keyboard and Escape remain available; attempting to drag or scroll no longer moves the map or changes mission offers.

## HQ mission cards

Cards now identify “QG / TRANSMISSION” and the region, with a compact native SVG objective emblem, explicit mission mode, difficulty label, grouped primary/secondary orders and the existing launch control. Defense infrastructure, civilian protection, mini-boss, assault and escort have distinct emblems; timed/unlimited variants remain explicit through their mode.

Difficulty borders reuse the manual picker palette: **green #83cf91**, **orange #eeae51**, **red #eb7e75**. Difficulty text remains readable without relying on color. Decorative signal bars and SVGs are hidden from assistive technology. No new raster assets, external services, dependencies or animation loops.

`tests/world-map-cards.html` first failed on the missing HQ transmission header, then passed **42 cases**: seven objective variants × three difficulty levels at 960 × 720 and 320 × 480. Checks cover exact mission details, the longest secondary label, computed border colors, seven distinct emblem/mode combinations and visible close/launch controls.

One independent read-only review of map fitting, then of the added card scope, found no material issues. The only noted coverage gap (region-name bounds) was added to the viewport fixture and passed.

## Validation commands

- Baseline `pnpm test`: 47 pass, 1 existing optional decoded-audio signal test skipped, 0 fail.
- `pnpm lint`, `pnpm build`, `git diff --check`: pass.
- Google Chrome `/tests/browser-checks.html?world&run=final-hq`: **9/9 scenarios pass with normal motion** (viewport, HQ cards, navigation, world map, menu, objectives, difficulty, tactical flow and missions). Difficulty includes 48 groups; the HQ fixture includes all 42 combinations.
- An earlier combined run timed out waiting for deployment in the existing difficulty scenario. No assertions, timing thresholds or game code were changed: difficulty then passed all 48 groups in isolation and in the complete nine-scenario rerun. The initial timeout's cause was not established.
- Latest production build inspected in Chrome at `http://127.0.0.1:5175/?world=briefings-final`: all islands, capitals, labels and legend visible together; hard-defense briefing has the HQ header, shield/building emblem, red border, exact orders, close and launch controls. The 320 × 480 fixture was also visually inspected.
- Background size unchanged; original generated source and prompt remain under [artwork documentation](../artwork/world-map/README.md).

Physical touchscreen and screen-reader hardware were not available; click/touch activation and keyboard paths are exercised in Chrome. No remote publication or Git network operation is part of this change.
