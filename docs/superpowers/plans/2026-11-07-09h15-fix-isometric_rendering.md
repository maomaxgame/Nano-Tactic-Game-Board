# Isometric Rendering and Performance Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Implementation is explicitly authorized with this planning request.

**Goal:** Correct bridge layering, give every unit context-sensitive facing, and sustain at least 30 FPS during movement and combat on the local Mac M2.

**Branch:** `maxime_a/2026_11_07/09h15_fix_isometric_rendering`

**Base commit:** `d978ac777018d4297b3e17d5696a846f1413cd81`

**Architecture:** Preserve the projected ground plane and upright content. Fix layering within each tile, derive facing from projected movement/target vectors, and optimize only costs demonstrated by an active-play browser profile. Reuse the existing playback, sprite atlas, native DOM and Web Animations APIs.

**Tech Stack:** TypeScript, Vite, CSS, native Node tests and Chrome HTML fixtures; no new dependencies.

**Spec:** `../../../../documents/my_request/request_model.md` and its linked screenshot. Original request: units must stand above bridge decks; opposing idle orientations and target/movement-facing must work for every unit; movement and combat must run smoothly at 30 FPS minimum on the current Mac M2.

## Global Constraints

- Work only within the nano-tactic-board-game workspace; local Git only.
- Keep the map 2D isometric, with a flat screen-space HUD and menus.
- Preserve every gameplay feature, input, setting, visual feedback and accessibility behavior.
- Use existing artwork. Creating new map artwork would require `readme_flow_artwork.md` and is not planned.
- Keep animations and visual quality; do not remove work from gameplay to manufacture a faster benchmark.
- Do not delete or weaken existing assertions. Use TDD for new nontrivial behavior.
- Preserve unrelated work. Clean starting checkout permits using the existing checkout on a dedicated branch without an extra worktree.
- Idle target means an existing enemy attack plan, not a new targeting system. With no target, use player bottom-right / enemy bottom-left. During movement face each path segment; during attacks face the actual target. Existing sprites support left/right mirroring; do not invent new view-angle artwork.
- Exclude deployment, remote Git, dependency changes, new targeting mechanics and unrelated restructuring.

## Baseline and Scope

- Baseline `pnpm test`: 33 test modules/subtests passed, no failures. `pnpm lint` and `pnpm build` passed.
- Test machine: Apple M2, 24 GiB memory, macOS 15.7.5, Chrome 157.0.8103.38. Record viewport, zoom, scenario and duration alongside runtime results.
- Relevant production paths: `src/main.ts` (`renderCell`, `renderMap`, `animateMovement`, `presentAction`), `src/style.css` (`.tile-content`, bridge and sprite styles), `src/unit-animation.ts`, `src/isometric.ts` (`projectVector`).
- Existing callers and coverage: `src/unit-animation.test.ts`, `src/isometric.test.ts`, `tests/isometric.html`, `tests/unit-sizing.html`, combat/mission/input browser scenarios, `tests/browser-server.mjs`, and `package.json` test compilation list if another test module is needed.
- Remaining performance decision: profile active movement/combat before selecting the smallest measured optimization. Record any resulting plan adjustment and evidence.

## Review Focus

1. Bridge content must paint above its own deck without changing depth relative to nearer tiles, including moving and pushed units.
2. Projected left/right must be correct for both factions and all four unit types, including path turns, targetless spawns and attacks.
3. Forced pushes must not be mistaken for voluntary movement toward an enemy; reduced motion must keep correct final facing.
4. Any DOM reuse must update labels, focus, health, selection, terrain, previews and repeated combat animations correctly.
5. Frame-rate measurement must cover active actions and identical scenarios before/after; an idle-board FPS is insufficient.

### Task 1: Pin and fix bridge layering

**Files:** `src/style.css`, `tests/isometric.html`.

**Interfaces:** Existing bridge is a projected sibling of upright `.tile-content`; keep that geometry and per-tile `--depth`.

- [x] Add a browser regression checking the transformed content stacking context paints above its bridge deck for every existing unit/team variant. Keep the existing bridge projection, painter-order and anchoring assertions.
- [x] Run `pnpm test:browser`, open `http://127.0.0.1:5174/tests/isometric.html` in Chrome, and observe the expected layering failure before the CSS change.
- [x] Set the correct local stacking order, preserving the tile's board depth and flat overlays.
- [x] Rerun the Chrome regression and inspect the bridge visually. Run `pnpm test`.
- [x] Commit `fix: layer units above bridge decks`.

### Task 2: Derive unit facing from actions and existing targets

**Files:** `src/unit-animation.ts`, `src/unit-animation.test.ts`, `src/main.ts`, `tests/isometric.html`; fixture changes only if needed for authored routes.

**Interfaces:** Add `unitFacing(teamID, from, to?) => 1 | -1` based on `projectVector`. Build movement keyframes with facing on the sprite and translation on its group in an independent transient table layer; preserve existing timings and responsive tile-size offsets.

- [x] Write failing assertions for faction defaults, left/right projected targets, zero horizontal displacement, and bent paths. Extend browser checks for all four unit types and both factions, moving/attacking in both projected directions and fallback idle facing.
- [x] Run `pnpm test` and the Chrome fixture; confirm new assertions fail for the missing behavior, not a broken fixture.
- [x] Implement projected facing in the existing animation module. Select actual attack target first, movement direction during movement, otherwise an existing outgoing intent target or the faction default.
- [x] Update facing at each voluntary movement segment without mirroring health bars or other attached UI. Keep push direction from changing the victim's intended facing. Preserve reduced-motion behavior and cleanup on restart.
- [x] Run `pnpm test` and the normal/reduced-motion browser scenario; verify path direction changes, post-action idle, spawned units, impact animations and moving bridge crossings.
- [x] Commit `fix: face units toward movement and targets`.

### Task 3: Profile, optimize and verify active play

**Files:** `tests/performance.html` (reusable deterministic active-play harness), `tests/browser-server.mjs` (test instrumentation only if needed), measured hot path in `src/main.ts` or `src/style.css`, and `docs/validation/isometric-rendering.md` plus screenshots/results.

**Interfaces:** Drive real input and existing fixtures; sample `requestAnimationFrame`, long animation frames/tasks and render timings. Use identical map, units, 1200 × 760 game viewport, zoom and action sequence for both samples.

- [x] Before changing the measured hot path, run the benchmark in Chrome on the base implementation and save frame distribution, active-action counts, render cost and stalls. Capture profiler evidence sufficient to identify the bottleneck.
- [x] Add a focused failing regression for the demonstrated avoidable work. If full-board DOM reconstruction dominates, assert unaffected terrain/cell identity survives a combat stage and selection update; if another cost dominates, document that evidence and substitute its regression here.
- [x] Make the smallest optimization supported by those measurements. Preserve animation restarts, phase continuity, feedback, keyboard focus, previews and accessibility; do not disable effects or reduce artwork quality.
- [x] Rerun the identical active-play benchmark. Report FPS, median/p95 frame duration, frames above 33.3/50 ms, sample duration and any reproducible stalls. Require at least 30 FPS; investigate failures rather than claiming success.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Open all relevant HTML scenarios in Chrome and verify their reported pass/fail states, including normal and reduced motion, zoom/pan, keyboard selection, previews, pushes, damage, death, missions and restart.
- [x] Capture bridge, resting, movement and attack screenshots. Write the measured results, exact scenario and any limitations to `docs/validation/isometric-rendering.md`.
- [x] Commit `perf: reduce isometric playback work` and validation evidence.

## Integration and Completion

- [x] Request one fresh whole-branch review; resolve important findings with regression proof.
- [x] Integrate latest local `main` on the plan branch. Rerun affected gates if integration changes code.
- [x] Once all criteria pass, follow `readme_flow_implement.md`: local squash merge into `main`, commit `fix: correct isometric rendering and playback`, retain the plan branch, and rerun test/lint/build on resulting `main`.
- [x] Report plan/branch/commit, actual behavior, Chrome results, screenshots, measured before/after performance and remaining limits. Do not mark the goal complete until every explicit requirement is verified.

## Evidence-driven adjustment after review

A Chrome paint-order regression reproduced a bridge deck covering an exiting unit when its destination preceded the source in table order. Animating the whole destination tile was insufficient. Keep stationary tiles at fixed even depths and animate only the mobile sprite in a temporary, aria-hidden table group at intermediate odd depths. Remove that group after playback and on reset. `tests/bridge-exits.html` samples the actual paint stack at bridge/sprite overlap points for all four player types and all four cardinal exits (16 cases); the general unit-facing scenario covers both factions. Existing resize, reduced-motion, push and restart assertions remain.

The automatic browser driver runs ten noninteractive scenarios, including bridge exits. `tests/battle-feedback.html` requires a real click to unlock native audio and is run separately in each motion mode; its existing assertions remain unchanged.

## Final verification

Local squash commit `d846a1ab16b163d4d827a30a761756ca22f1b417` contains the complete implementation and evidence. On that `main`, `pnpm test` passed 33/33, `pnpm lint` passed, and `pnpm build` passed. The real game at `http://127.0.0.1:5174/` was also inspected in Chrome after the merge. The plan branch is retained. Final documentation records these observed gates; game code is unchanged.
