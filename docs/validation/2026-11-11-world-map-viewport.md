# World-map fixed viewport and panning

Plan: [viewport and mouse panning](../superpowers/plans/2026-11-11-11h02-fix-world_map_viewport.md).

## Change

The screen occupies exactly the browser viewport. Header, instructions and legend remain outside the map's internal scroll area. Left-button dragging moves the existing image and its capital overlay together, using the combat board's `startPan` helper and 5px threshold. Small screens retain a useful map scale and can pan horizontally and vertically.

Normal capital clicks, hover cards, keyboard selection and native touch scrolling remain available. Focus scrolls capitals into view. Dragging hides the hover card and suppresses its trailing mouse click. Pointer release, cancel, capture loss, window blur and closing the screen clean up the drag.

No game logic, tactical projection, image, dependencies or zoom behavior changed. Background remains 32,836 bytes.

## Evidence

- Baseline: `pnpm test` 47 pass, 1 existing optional audio test skipped; lint and build pass.
- RED: Chrome reported document height **967px at 1280 × 720** before the fix.
- GREEN: `/tests/world-map-panning.html` reports **3 passing groups**, covering 1280 × 720, 1024 × 600, 640 × 360 and 320 × 480; visible controls/legend, no vertical document overflow, both pan axes, 5px threshold, ordinary clicks, marker/image alignment, trailing-click suppression, right-button exclusion, cancel/lost capture/blur/hiding cleanup, keyboard visibility and unchanged random offers.
- Focused fresh review identified a capture-target issue before shipping. Capture now stays on the original pointer target, matching combat, to preserve subsequent capital clicks. A capture-target assertion was observed failing before correction and passing afterward. No other material findings.
- After implementation: `pnpm test` **47 pass, 1 optional audio skip, 0 fail**; `pnpm lint`, `pnpm build` and `git diff --check` pass.
- Real mouse dragging in Google Chrome production preview was visually inspected: map and capitals moved; header, legend and page remained fixed.
- Native coordinate clicks in Chrome verified Escape followed by a stationary re-click on the same focused capital. The card reopened correctly. A real drag beginning on that capital moved the map without opening a card or choosing a mission.
- Google Chrome `/tests/browser-checks.html?world&run=viewport-pan`: **8/8 scenarios pass** — panning, delayed-load navigation, world-map selection, main-menu flow, objectives (20 checks), difficulty (48 checks), tactical flow (7 checks), missions (10 checks).

Synthetic pointer tests replace the browser capture boundary because untrusted PointerEvents cannot create real capture. Native mouse interaction is verified separately in Chrome. Physical touch hardware is not available; touch relies on the existing native scroll behavior without blocking touch pointer events.
