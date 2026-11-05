# Enemy Threat Readability Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Track steps with checkboxes.

**Goal:** Keep enemy threats visible without interaction and make adjacent attacks, shared targets, and combat consequences readable.

**Architecture:** Reuse `enemyAttackPreviews`, the SVG intent overlay, numbered cell markers, and staged action playback. Improve presentation only: route arrows outside source/target sprites, preserve pending warnings during playback, and retain the existing movement/push/impact/death sequence.

**Tech Stack:** Existing TypeScript, CSS, SVG, Vite, pnpm, and assert-based Node tests. No new dependencies.

**Spec:** `../../../../documents/my_request/request_model.md`, including the user's explicit choice: enemy threats always visible.

**Branch:** `maxime_a/2026_11_05/00h34_fix_enemy_threat_readability`

**Base commit:** `e4392aabf3533cf1df44d792e14a72f6d107360e`

## Original request and scope

Improve combat visuals in `nano-tactic-game-board-front/`. First fix the unclear preview when an enemy attacks an adjacent unit. Keep all current enemy threats visible without hover or selection; connect attackers to target cells and indicate direction; distinguish sources sharing a target and distinguish threats from selection/movement highlights. Keep indicators accurate after movement, pushes, and deaths. Show movement routes and landing cells, followed by readable attack, impact, and death stages. Verify build, tests, and browser behavior, and capture before/after views when possible.

### Global constraints

- Preserve combat rules, targeting behavior, damage, turn order, and game balance.
- Reuse existing systems and visual style; avoid unrelated refactors, gameplay features, dependencies, and audio changes.
- Keep changes within this workspace and use local Git only. The clean checkout permits work in place on the plan branch.
- Follow existing two-space indentation, TypeScript single quotes/no semicolons, and CSS conventions.
- Preserve keyboard operation, accessible intent descriptions, and reduced-motion behavior.

## Evidence, assumptions, and decisions

- Baseline `pnpm test`: seven test files pass. Repository clean on local `main`.
- `renderConnections` suppresses warnings outside the player planning phase; `renderMap` suppresses cell markers while playback is busy.
- Existing adjacent curves and their central number overlap sprites; player target markers and enemy target badges share the same corner.
- Existing `strikeSequence`, `animateMovement`, and `ActionPlayback` already present and cancel movement, push, collision, and death stages. Verify rather than replace them.
- Current rules intentionally lock target cells and simulate attacks in order. Empty-cell misses still show their target; waits and off-map attacks have no connection.
- During a hit that will push a surviving enemy, keep its warning at its pre-push position until the push stage. Remove threats belonging to dead or resolved attackers immediately.
- Product copy stays in English, matching the app. Use restrained amber dashed threat cues and solid cyan action cues, with matching numbers and distinct shapes.
- User clarification during implementation: enemy attack previews must render in the foreground above units, terrain, and animation sprites; the overlay must still allow board input through it.
- User addition during implementation: increase cell width and height by exactly 50% relative to the existing adaptive size. Apply a 1.5 board zoom so sprites, labels, animations, and pointer targets scale together while existing sizing and panning rules remain intact.
- No unresolved gameplay or scope decisions. Browser available through native Chrome; Brave access refused.

## Review Focus

1. Adjacent attacks in every direction: arrowhead, source, and number remain distinct from sprites and HP.
2. Several attacks sharing a target: each source and numbered connection remains identifiable.
3. Pushed, dead, off-map, waiting, and already-resolved enemies: no stale or invented threat survives.
4. Input during playback and restart mid-action: no duplicate action, stale timer, or stuck input lock.
5. Small viewport, keyboard selection, and reduced motion: threats remain readable and never require hover.

## Task 1: Persistent, readable enemy intent presentation

**Files:** Modify `src/combat-animation.ts`, `src/combat-animation.test.ts`, `src/main.ts`, and `src/style.css`. Callers are `renderConnections`, `renderMap`, `choose`, and `beginEnemyTurn`. No engine, fixture, export barrel, or dependency changes.

**Interfaces:** Keep `intentConnections(plans: EnemyAttackPreview[])` and its logical `from`/`to` cell centers; expose routed `start`/`end` points for source markers and geometry checks. Add `displayedIntents(current: EnemyAttackPreview[], before: EnemyAttackPreview[] | null, stage: StrikeStage | null): EnemyAttackPreview[]` for stage-aligned pending warnings.

- [x] Add failing assertions for adjacent horizontal, vertical, and diagonal routes: finite, visible source/target separation, number outside sprite centers, distinct shared-target paths, and no path for a zero-length/wait/off-map attack.
- [x] Add failing assertions for `displayedIntents`: retain surviving pre-push geometry during hit, switch to current geometry at push, omit dead/resolved orders, and return current plans without playback.
- [x] Run `pnpm test`; confirm failures describe missing presentation behavior.
- [x] Implement cubic perimeter curves with a source ring and arrowhead, matching source/target numbers, a short visible legend, and non-overlapping player target markers. Keep warnings visible on both turns and during playback. Capture pre-action plans at existing action entry points and clear them with playback cancellation/completion.
- [x] Run `pnpm test` and `pnpm build`; expect zero failures. Commit `fix: clarify persistent enemy threats`.

## Task 2: Verify rendered threats and combat lifecycle

**Files:** Create `tests/combat-preview.html` as a dependency-free browser check against the real app in a same-origin iframe. Reuse authored gameplay and existing unit-test fixtures; do not add test hooks to production.

**Interfaces:** Consume the app's existing `.tile-button` coordinates, `data-stage`, `aria-busy`, warning/action SVG groups, intent markers, and restart/end-turn controls.

- [x] Add browser assertions for initial threats with no hover/selection, selection/deselection, foreground stacking above active sprites, warning persistence during movement/hit/push, shifted targets, water death/removal, pending enemy attacks during enemy turn, and restart during playback without stale callbacks.
- [x] Run `pnpm dev --host 127.0.0.1` and open `/tests/combat-preview.html` in Chrome. Expect all assertions to pass. Check browser console if a failure occurs.
- [x] Manually inspect initial adjacent arrows, overlapping threats during subsequent turns, movement, pushes, deaths, keyboard selection, and a smaller viewport. Capture before/after views. Verify reduced-motion styling and playback without changing system preferences.
- [x] Run `pnpm test`, `pnpm build`, and `git diff --check`. No lint script exists; TypeScript build and browser checks are the available alternatives. Commit browser checks and record actual validation evidence below.

## Task 3: Enlarge board cells by 50% on both axes

**Files:** Modify `src/style.css` and `tests/combat-preview.html`. Also adjust `src/combat-animation.ts` and its tests where enlarged inspection revealed source rings overlapping HP; keep anchors outside endpoint cells. Keep `fitTileSize`, `fitMap`, movement coordinates, and panning unchanged; board-local CSS zoom scales their final rendered dimensions and contents together.

**Interfaces:** `.board` remains the common coordinate and stacking container for cells and the SVG overlay.

- [x] Add a browser assertion that rendered cell width and height are each 1.5 times the original adaptive size on desktop and a 360 px viewport. Observe it fail before editing production CSS.
- [x] Apply `zoom: 1.5` to `.board`; preserve scrolling, input, foreground threats, and relative sprite/label dimensions.
- [x] Run all browser scenarios, inspect the enlarged board, and run `pnpm test`, `pnpm build`, and `git diff --check`. Commit `feat: enlarge tactical cells by fifty percent`.

## Integration and completion

- [x] Review the complete branch with a fresh reviewer; resolve material findings with regression checks.
- [x] Integrate latest local `main` into this exact branch and rerun required checks.
- [x] Squash merge locally into `main` using `fix: clarify enemy threat previews`; keep the plan branch.
- [x] Verify resulting `main` with `pnpm test`, `pnpm build`, browser checks, and clean Git status. Report behavior, evidence, limitations, plan/branch, and squash SHA. Do not merge if a required check fails or cannot run.

## Validation record

- `pnpm test`: all seven test files pass, including added eight-direction geometry and stage-alignment cases. New assertions were observed failing before implementation.
- `pnpm build`: passed; `git diff --check`: passed. No lint script exists.
- Chrome `/tests/combat-preview.html`: all nine scenarios passed with normal motion and again with real DevTools `prefers-reduced-motion: reduce` emulation. Foreground regression observed failing before raising the overlay above active sprites.
- Real app inspected manually: adjacent attacks, numbered shared targets on round two, keyboard selection/navigation/Enter attack, and visible shifted locked target after push. Browser harness also checks movement, water death, rapid input, restart cancellation, and a 360 px viewport.
- Before/after and shared-target screenshots captured in the conversation. No external service, dependency, or game rule changed.
- Fresh review found endpoint HP overlap and perpendicular shared-target label overlap. Both reproduced by failing geometry assertions and fixed by larger endpoint clearance and collision-aware curve spacing; all seven Node test files pass again.
- User addition verified: rendered cells are 1.5 times the previous adaptive width and height on desktop and at 360 px; sprites, badges and animation coordinates scale together. The last cell remains reachable by scrolling. Opening screenshot confirms HP is clear after moving source rings/arrow tips outside endpoint cells; the added anchor regression was observed RED then GREEN.
- Independent review completed: both layout findings fixed with regression tests; the subsequent user-requested 50% zoom addition has no material findings. Latest local `main` integrated (already up to date); required tests/build/diff checks passed again. Local squash completed; resulting `main` passed `pnpm test` (seven files), `pnpm build`, `git diff --check`, and all nine normal-motion Chrome scenarios. Production and test trees match the retained plan branch.
- Browser coverage is Chrome desktop with a 360 px iframe and real reduced-motion emulation. Firefox, Safari, physical touch, and the maximum 100 × 100 map were not exercised. Perpendicular threat arrangements are covered geometrically rather than by a manual mission sequence.
