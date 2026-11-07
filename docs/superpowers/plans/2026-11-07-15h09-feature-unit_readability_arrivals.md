# Unit readability and match arrivals implementation plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan task by task. The user explicitly requested planning and implementation together.

**Goal:** Show player units clearly in front of buildings, retain a permanent silhouette outline with an additional hover highlight, and introduce player units before enemies at every match start.

**Architecture:** Reuse the existing isometric DOM, sprite atlas, silhouette filters, and `ActionPlayback` cancellation/input lock. Restrict occupied-building styling to player units and their movement previews. Introduce two presentation-only arrival stages through the existing match initialization paths.

**Tech stack:** TypeScript, CSS, Vite, pnpm 10.20.0; installed Node v26.0.0 satisfies the repository's `>=22.12.0` requirement. No new dependencies or artwork.

**Spec:** `../documents/my_request/request_model.md`, relative to this front-end repository. The two referenced screenshots were inspected during prompt preparation.

**Branch:** `maxime_a/2026_11_07/15h09_feature_unit_readability_arrivals`

**Base commit:** `08d321a2b47752567264785129ce30517573ce5e`

## Request and scope

The original request rejects the miniature side-by-side player unit/building composition: the building must remain behind a readable unit with its own border. At match start, player units descend from above, followed by enemy units. The subsequent clarification requires a visible hover highlight in addition to the permanent outline.

The refined prompt also requires preserving all current interactions, health/damage/building information, selection, accessibility, reduced motion, isometric projection, and flat HUD. Restarted matches must repeat the introduction, while normal turns and later reinforcements must not.

Exclusions: new artwork, changes to combat/AI/grid coordinates, enemy occupied-building redesign, extra animation settings, reinforcement entrance effects, and unrelated UI changes.

Assumptions: “above” means screen-vertical translation; units within each team arrive together. Use a 450ms downward animation and an 80ms settling pause per team. Wait for sprite decoding and actual animation completion before progressing. Reduced motion shows the ready board immediately. Existing restart, new-battle, and resize paths count as match starts. No unresolved blocking decisions.

## Global constraints

- Work only inside the `nano-tactic-board-game` workspace, using local Git only.
- Preserve unrelated work; the checkout was clean on local `main`, so a task branch in place needs no extra worktree.
- Keep the playable map 2D isometric and the HUD flat and screen-aligned, including responsive layouts and zoom.
- Follow existing two-space indentation, single-quoted TypeScript strings, and no TypeScript statement semicolons.
- Preserve functionality and test assertions; adapt presentation expectations only where the request changes them.
- Use Google Chrome for browser checks. Starting the fixture server does not prove those checks passed.
- No merge until automated checks, relevant browser checks, and final review pass. Then integrate latest local `main`, squash merge locally, verify `main`, and keep the plan branch.

## Baseline and affected capabilities

- `pnpm test`: PASS, 33 Node test entries, 0 failures. This includes game/interaction/mission behavior, animation playback cancellation/input locking, sprite state/facing, and deployment tests.
- `pnpm lint`: PASS, 0 warnings/errors. `pnpm build`: PASS.
- Google Chrome `/tests/unit-sizing.html`: PASS, 7 checks before changes, including health-bar association, silhouette filters, both factions/all unit types, ruins, bridges, and actual movement.
- Full existing Chrome regression baseline reported 10 passing scenarios; its final mission scenario was interrupted by Vite reloading after a test-file edit. The affected sizing and movement baselines were independently established before production changes. Run the complete suite with files stable for final validation.
- Occupancy and movement previews: `tests/unit-sizing.html`, `tests/movement-planning.html`.
- Projection, facing, zoom, responsive layout, and bridges: `tests/isometric.html`, `tests/unit-facing.html`, `tests/bridge-exits.html`.
- Selection, hover, combat information, controls, missions, and cancellation: existing combat, hover, AI, mission, and battle-feedback fixtures; Node tests.

## Review focus

- Player units of all four types on houses/fortresses: both health bars must remain separate and associated with their sprites.
- Movement previews and movement to/from occupied buildings or ruins: full-size player sprites, stable anchors, and persistent outlines must follow actual occupancy.
- Restart or resize during either arrival stage: stale callbacks must not unlock or overwrite a newer match.
- Initial load, missing-team fixtures, and reduced motion: the board must become usable without waiting for nonexistent units or hidden animation state.
- Post-intro combat, normal turns, and reinforcement waves: no reintroduced arrivals, changed logical positions, lost controls, or altered mission state.

## Task 1: Player units in front of buildings

**Files:** `src/style.css`, `tests/unit-sizing.html`, `tests/movement-planning.html` if coverage needs it.

**Interfaces:** Consume the existing `.tile--stacked`, `.tile--preview-stacked`, `.piece-team-0`, `.unit-group`, `.tile-building`, `.tile-health`, and `--piece-outline` rendering contract. Keep enemy occupied-building sizing and bare/ruined/bridge unit geometry unchanged. Store player occupancy on the tile independently of its temporarily detached movement sprite, and carry that presentation state onto the mover.

- [x] Adapt `tests/unit-sizing.html` first: player units on both intact building types must have bare-cell sprite size/anchor, a building behind them, a permanent non-black silhouette border, and additional focus/hover-equivalent highlighting. Retain enemy compact-layout assertions and all existing ruin/bridge/movement assertions. Check two separate, aligned health bars and selection/deselection states.
- [x] Run `/tests/unit-sizing.html` in Google Chrome; expect a failed assertion for the missing full-size player composition, not a fixture error.
- [x] Restrict existing half-size layout to enemy occupants. Keep player units at their normal anchor, move occupied building artwork slightly up/back, and place its health bar separately. Keep a pale cyan base outline and add brightness/glow on hover/focus without replacing that outline. Apply the same layout to player movement previews.
- [x] Run the sizing and movement-planning scenarios in Chrome; expect PASS. Inspect the normal, selected, and hovered building composition visually.
- [x] Run `pnpm lint` and `pnpm build`; expect exit 0. Commit `fix: show player units in front of buildings`.

## Task 2: Player-first match arrivals

**Files:** `src/main.ts`, `src/style.css`, `tests/fixture.html`, new `tests/unit-arrivals.html`, `tests/browser-checks.html`, and existing browser scenarios' initial-ready waits where required. Existing Node playback tests remain the cancellation baseline.

**Interfaces:** Keep logical `game.map` and combat snapshots unchanged. Reuse `playback.play(steps)` and `playback.cancel()`; arrival state is presentation-only. Both initial module startup and `startMatch(map, message)` must invoke the same `presentArrivals(): Promise<void>` function.

- [x] Add `tests/unit-arrivals.html` before implementation. Assert initial player-first staging; enemies hidden during player arrival; screen-vertical motion ending at the existing anchor; no unit/turn mutations from rapid click/keyboard/end-turn input; full readiness afterward; restart cancellation during both stages; new-battle and resized-match intro; no repeat on normal turns or reinforcements; no animation/wait under reduced motion. Use real DOM/game behavior and existing fixture patterns.
- [x] Run the new scenario in Chrome; expect failure because no arrival stages exist.
- [x] Extend `ActionPlayback.play` step callbacks to `() => void | Promise<void>` with focused RED→GREEN tests for actual completion, stale rejection after cancellation, and async errors. Implement two short arrival stages using this playback and Web Animations on `.unit-group`, waiting for sprite decoding and every animation's `finished` promise. Mark the map busy and retain the existing tactical-action lock throughout both stages. Hide waiting enemies and temporary intent/readiness decorations during the intro. Restore planning and ordinary feedback afterward. Ensure reset cancels old animations and callbacks. Skip arrivals under reduced motion, including a preference change during introduction.
- [x] Use the shared function for initial load, restart/new battle, and map-size application. Existing startup centering/focus/settings controls must remain usable.
- [x] Make shared fixture readiness explicit after initial arrival and asset readiness. Update initial fixture waits and capture setup accordingly; do not bypass the new intro or remove any gameplay assertions. Register the new scenario in the browser suite.
- [x] Run the new scenario and relevant existing browser scenarios in normal and reduced motion. Confirm start/restart timing visually in Chrome.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; expect exit 0 and no failing tests. Commit `feat: animate player and enemy match arrivals`.

## Task 3: Review, integration, and acceptance evidence

**Files:** this plan; `docs/validation/unit-readability-arrivals.md` for lasting results and coverage.

- [x] Run all registered Chrome regression scenarios, plus `tests/battle-feedback.html`, in normal and reduced motion. Read reported results and inspect desktop/mobile occupied-building layout and arrival behavior; do not count server startup as success.
- [x] Record final checks, visual observations, changed files, and limitations in the validation document. Update this plan's checkboxes and baseline browser result.
- [x] Obtain one independent whole-branch review as required by `executing-plans`; address important findings with focused RED→GREEN coverage and a green suite.
- [ ] Merge the latest local `main` into the exact plan branch. Rerun required checks after integration if the base advanced.
- [ ] Squash merge into local `main` and commit `feat: improve unit readability and match arrivals`. Keep the plan branch; do not push or deploy.
- [ ] Verify resulting `main` with `pnpm test`, `pnpm lint`, `pnpm build`, the registered Chrome suite, and battle-feedback checks. Report resulting squash SHA and any unverified limitation.

## Exact validation commands

Run from `nano-tactic-game-board-front/`:

```sh
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

In Google Chrome, run `http://127.0.0.1:5174/tests/browser-checks.html` and inspect every result, plus `http://127.0.0.1:5174/tests/battle-feedback.html`. Repeat with reduced motion, using the existing fixture/test mechanism or Chrome media emulation. Inspect `/tests/unit-arrivals.html` and `/tests/unit-sizing.html` specifically when diagnosing failures. All scenario statuses must report PASS; console/runtime errors captured by fixtures must remain empty.
