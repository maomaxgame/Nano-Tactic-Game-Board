# Readable combat animation implementation plan

> Execute inline with superpowers:executing-plans. Track steps below; obtain one fresh whole-branch review before integration.

**Goal:** Make locked enemy intentions and resolved movement, hits, pushes, collisions and deaths readable for both teams.

**Branch:** `maxime_a/2026_11_04/23h46_feature_readable_combat`

**Base commit:** `06c76e1b1b72f08bbc2b87772ae257434558c6e0`

**Spec / original request:** `../documents/my_request/request_model.md`, “make combat actions and enemy intentions readable through animation”. Read the complete request with this plan. All three behavior sections, visual direction, lifecycle/accessibility constraints and verification requirements apply.

**Architecture:** Keep synchronous combat authoritative. Return resolved strike details and immutable unit snapshots to the view, which presents a short ordered sequence without applying damage again. Reuse atlas sprites, legal movement paths, numbered markers and existing intention previews. Use an SVG overlay for directional warning paths and a small cancellable sequence runner for transient effects.

**Tech stack:** Existing TypeScript, CSS, SVG and Web Animations API; Node assert-style tests. No dependencies.

## Scope and constraints

- Include visible numbered enemy-to-target paths, source/recipient attack reactions, legal movement, push, blocked/collateral impact, water sinking and other deaths, including battle-ending actions.
- Preserve rules, stats, locked targeting, objectives, map layout, previews, controls, keyboard navigation, panning and responsive sizing.
- Prevent concurrent actions from replacing effects or spending actions twice. Restart and mission resize cancel all callbacks and effects. Viewport resizing keeps overlays aligned.
- Reduced motion uses static direction/path and concise impact/death labels; meaning must not depend on color or animation.
- Exclude unrelated redesign, new dependencies, generic animation infrastructure, network operations and branch deletion.
- Work in this clean checkout on the named branch; no additional worktree needed. Implementation and local squash merge are explicitly authorized by the active goal and implementation workflow.

## Implementation choices and review focus

- Dashed amber paths with dark backing, arrowheads, moving dash/pulse and distinct order labels for planning. Offset overlapping paths; keep endpoints exact. Solid light attack feedback for execution.
- Initial choices: movement about 200 ms per step (minimum 360 ms), hit 400 ms, push 360 ms, collision 420 ms, death/sink 650 ms. Smooth restrained easing; tune after visual checks. Reduced motion keeps static feedback for about 250–450 ms per stage.
- Unit snapshots must survive synchronous removal and later mutations. Final result must not cancel its own effects.
- Collision can kill either participant, including a building. Never translate through a blocker or synthesize damage.
- Intent connections must use ordered authoritative previews, including shifted origins/targets, removed attackers, misses and cancelled/waiting intentions.
- Pointer/keyboard selection, deselection and end-turn actions must not rerender an unfinished sequence. Restart remains available.
- Cancellation must settle pending work and prevent stale completion callbacks from advancing an old enemy turn.

## Task 1: Resolved visual event data

Files: `src/game.ts`, `src/interaction.ts`, `src/game.test.ts`, `src/interaction.test.ts`.

- [x] Add failing checks for immutable defeated-unit snapshots, committed player strike outcome, and both teams' actual hit/push/collision/water ordering.
- [x] Extend `StrikeEffect` with a unit snapshot (null for buildings). Preserve the existing boolean `attack` API while exposing committed outcomes to interaction; do not use DOM or resolve damage twice.
- [x] Extend attack `CombatEffect` with source and resolved outcome; use the same payload for enemy and player rendering.
- [x] Run `pnpm test`, confirm all existing rule/preview checks and new event-data checks pass; commit.

## Task 2: Ordered presentation and cancellation

Files: new `src/combat-animation.ts`, `src/combat-animation.test.ts`; `src/main.ts`, `src/style.css`, `package.json`.

Interfaces: `strikeSequence(outcome)` returns ordered hit/push/collision/death stages using resolved effects. A small sequence owner exposes busy state, playback and cancellation. Main renders stages using snapshots and current authoritative map.

- [x] Add failing checks for direct death, successful push, water push then sink, blocked impact then collateral deaths, no-effect misses, and cancellation preventing old callbacks/new input overlap.
- [x] Implement event sequencing and one cancellable timer owner. Render retained victims until death; show each unit's HP at its current visual stage, then restore final state. Reuse movement paths and sprites for both teams.
- [x] Replace independent visual/enemy timers with sequential playback; gate mutating/selection input while busy. Finish last effects even if winner already set. Cancel on restart/mission resize; keep panning and keyboard focus usable.
- [x] Add prominent but restrained impact, source reaction, displacement, collision, death/splash feedback; static reduced-motion alternatives. Keep health, controls and markers readable.
- [x] Run `pnpm test` and `pnpm build`; commit.

## Task 3: Locked intention connections and visual proof

Files: `src/main.ts`, `src/style.css`, `src/combat-animation.ts`, `src/combat-animation.test.ts`, `docs/screenshots/` and this plan.

- [x] Add focused failing checks for warning path geometry/order, exact endpoints, overlapping targets, shifted targets and omission of waits/cancelled/dead attackers.
- [x] Render SVG warning paths from `enemyAttackPreviews` during player planning only. Use map-relative sizing so zoom, panning and viewport changes remain aligned; offset overlaps without moving endpoints. Preserve intent text and numbered origin/target markers.
- [x] Verify browser flows with mouse and keyboard: move, both teams' attacks/pushes/collisions/deaths/water, battle-ending hit, rapid input, overlapping threats, restart during playback and mission resizing.
- [x] Inspect desktop and narrow viewport, light/dark terrain and reduced motion; capture visual evidence. Record exact checks and any limits here.
- [x] Run `pnpm test`, `pnpm build`, `git diff --check`; fresh whole-branch review and fix material findings.
- Final local integration, after committing this completed plan: merge latest local `main` into plan branch; squash merge to `main`, rerun required checks, retain plan branch and report both SHAs.

## Validation commands

Run from `nano-tactic-game-board-front/`:

```sh
pnpm test
pnpm build
git diff --check
pnpm dev --host 127.0.0.1
```

No lint command configured. Browser checks provide evidence for contrast, timing, alignment, focus, input coordination and responsive/reduced-motion behavior; tests prove authoritative events, stage ordering and cancellation. Baseline on starting main: all six test modules and production build pass (Node v26.0.0, pnpm 10.20.0).

## Execution record

Plan self-review: every request section maps to the tasks above. No unresolved product decision blocks implementation. Durations/easing and path treatment are implementation choices, not gameplay requirements.


### Verified implementation

- Task 1: `240edc4`; new snapshot and committed-outcome checks failed before implementation, then passed. Existing boolean `attack` callers remain compatible.
- Tasks 2–3: new causal-sequence, cancellation and connection checks failed before implementation, then passed. `pnpm test`: seven modules, 60 named check groups, including table-driven checks for both teams. `pnpm build` and `git diff --check` pass.
- Initial timing choices retained: hit 400 ms, push 360 ms, collision 420 ms, death/sink 650 ms; ordinary movement 200 ms per legal path step, minimum 360 ms. Movement uses cubic-bezier(.25, .1, .25, 1). Persistent warning dashes travel gently over 2400 ms. Reduced motion uses static paths with 250 ms impact/push/collision and 450 ms death feedback; ordinary move feedback remains 350 ms.
- Real Chrome browser integration, desktop 1280×740 and narrow 390×700: observed stage timestamps and retained sprites for both teams' normal pushes, water deaths, blocked pushes, lethal hits, collateral unit/building deaths and terminal attacks. No transient badges/classes remained afterward. Normal-motion checks also inspected the rendered displacement transform to prove the victim starts at the hit cell.
- Chrome DevTools emulated `prefers-reduced-motion: reduce`; all scenarios passed with zero active table animations and understandable static feedback. The emulation was restored to No emulation afterward.
- Restart during push and mission resize during hit settled playback and prevented stale callbacks from touching the new game. Overlapping threats retained two separately numbered SVG paths. Tests cover shifted intentions, removed attackers, waits and cancelled off-map attacks.
- Native mouse selection/movement, arrow navigation and Enter attack were exercised. A native enemy turn reached round 3 with the melee enemy repositioned from row 4/column 4 to row 5/column 5. Horizontal map scrolling kept warning paths on their cells. Desktop and narrow screenshots checked health/markers against land, forest and water.
- Fresh independent whole-change review found no Critical or Important issues; reviewer also ran tests/build/diff checks. Arrowheads were subsequently filled explicitly and stopped nearer the target cell edge to clear sprites.
- Browser evidence: `docs/screenshots/combat-intentions-desktop.png`, `combat-intentions-narrow.png`, `combat-reduced-narrow.png`; stage reports in `combat-browser-desktop.txt`, `combat-browser-narrow.txt`, `combat-browser-reduced.txt` in the same directory.
- Validation used a disposable local fixture page that loaded the actual Vite-transformed app and observed its DOM; it was removed afterward. No test hook or fixture changes ship in the game. The native map-size form was opened, but its final keyboard-entry check was interrupted when Chrome exited; the same submit path's resize/restart operation was verified by the browser integration fixture. Safari/Firefox and physical touch hardware were not checked. No standalone lint command exists.
