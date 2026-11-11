# World Map Viewport and Mouse Panning Plan

**Branch:** `maxime_a/2026_11_11/11h02_fix_world_map_viewport`

**Base commit:** `5e485f7e7efc4ef4f23fdb3365278083ea5f354b`

**Request:** Keep the world-map screen inside the browser viewport without scrolling the page downward. Allow moving the world map by holding the left mouse button and dragging, like the combat board.

**Approach:** Keep header, instructions and legend in a fixed-height screen layout. Place the existing image and capital overlay together inside a bounded local scroll viewport. Reuse `startPan` from `src/panning.ts` with the existing five-pixel drag threshold. Preserve native touch scrolling, keyboard access, mission offers, hover cards, team selection and gameplay.

**Scope:** `src/world-map-screen.ts`, `src/world-map.css`, new `tests/world-map-panning.html`, the scenario lists in `tests/browser-checks.html`, and focused validation notes. Read-only reuse of `src/panning.ts` and the combat pointer lifecycle in `src/main.ts`. No changes to tactical projection, game logic, image, dependencies or zoom behavior.

## Steps

1. Establish baseline with `pnpm test`, `pnpm lint`, `pnpm build`; retain existing world-map and menu browser checks.
2. Add browser regression checks and observe existing page-height failure before implementation.
3. Change only the world-screen layout and add an internal viewport. Keep image/markers at shared coordinates; preserve useful map scale on small screens so the map itself can be panned.
4. Add left-mouse panning using `startPan`, pointer capture and pointer-up/cancel/lost-capture/blur cleanup. Prevent native image dragging and the click following a drag; retain ordinary point clicks. Close hover cards while dragging and keep card positioning responsive to local scroll. Focused capitals must scroll into view.
5. Verify page bounds at 1280 × 720, 1024 × 600, 640 × 360 and 320 × 480; verify map/marker alignment, threshold, click suppression, cleanup, stable offers and keyboard access.
6. Run `pnpm test`, `pnpm lint`, `pnpm build`. Start `pnpm test:browser` and verify `/tests/browser-checks.html?world` results in Google Chrome; inspect real mouse dragging and mobile layout. Commit implementation and validation on this branch.
7. Merge latest local `main`, then squash merge into `main` under `readme_flow_implement.md`, keep branch, and verify resulting code.

## Acceptance

- Document and screen never exceed viewport height at the tested dimensions; menu/back, instructions and legend remain visible.
- Image and every capital move together inside the viewport, without changing offers or scrolling the page.
- Left drag uses the existing 5px threshold; ordinary click still opens the correct card and a drag cannot accidentally activate it.
- Pointer release, cancellation, capture loss, hiding the screen and window blur leave no stuck dragging state.
- Cards stay readable, keyboard focus brings capitals into view, touch can scroll natively, and existing world-map/manual mission tests remain green.
- No new assets or dependencies; existing 32,836-byte background remains unchanged.
