# Compact Hover Preview Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan inline, with TDD and one fresh final review.

**Goal:** Make tactical visuals readable: compact target-named hover badges, building HP, red targeted cells, and aligned units/buildings with transparent backgrounds and black/white outlines.

**Architecture:** Keep the existing combat forecasts and friendly board marks. Give each preview a short visible summary and a screen-reader-only full description, in one fixed-position container clamped beside its source cell. Remove native cell title tooltips that duplicate long descriptions.

**Tech Stack:** Existing TypeScript, Vite, assert-based unit tests and Google Chrome fixture pages. No dependencies or new art.

**Spec:** `../documents/my_request/request_model.md`, with the user's subsequent screenshot correction: “I do not want info on bottom left with many text, info should be icon or small text number easy to read near by the cell hover by mouse.” Reference screenshot: `../documents/my_request/Capture d’écran 2026-11-05 à 19.17.46.png`.

**Branch:** `maxime_a/2026_11_05/20h31_fix_compact_hover_preview`

**Base commit:** `090fdc8cbf6a0d6316756abd2bc02a90fa25ff06`

## Scope, decisions and exclusions

- Apply the correction to both enemy and friendly attack paragraphs. Keep action errors and reinforcement reports in their existing locations.
- Visible summaries use short labels distinguishing `Vous` / the enemy attack’s target name, damage such as `−4 PV`, `↦` for push, `↦×` for blocked push, `KO` for defeat and a compact collateral damage indicator. Waiting, missed and cancelled attacks use short French labels.
- Keep target coordinates, ordered forecasts, full damage/HP/effect descriptions available in screen-reader text. Keep P/Escape reading behavior and existing friendly target/destination marks.
- The badge follows the source cell, rather than the mouse pointer. Place it to the right when possible, otherwise left, then above/below if neither side fits, clamping to the viewport; reposition on zoom, scroll and resize. Hide it when its source is offscreen or previews are suppressed.
- Do not change combat rules, targeting, turn order, health, selection, movement or saved data. No new dependencies, assets, generic tooltip framework or unrelated refactoring.
- Clean local main permits working in place on the dedicated task branch; no additional worktree is needed.
- User steering during implementation: replace yellow square enemy targets with a red cell background behind units/buildings, with no foreground target symbol; show current/max building HP in the same nearby badge, including damaged and destroyed buildings. Bridges have no building HP under existing rules, so do not invent any.
- Further screenshot steering: an enemy's attack badge must show `<target_name> <damage PV>`, never the attacker label “Ennemi”. Reuse existing unit names and distinguish Maison/Forteresse. Capture the target's type in the ordered forecast before resolving the attack, including pure pushes into cells currently empty on the live board. This adds read-only metadata to `EnemyAttackPreview`, not combat behavior; update all literal forecast fixtures and the synthetic animation connection with its new required target field.
- No blocking decisions remain. The existing request's detailed content requirement is preserved for accessibility; the latest user correction controls visible presentation.

- Further unit-art steering: remove rectangular unit background plates for all four types and both teams on the board. Existing transparent sprites support CSS silhouette outlines: black normally, white on hover or keyboard focus. Retain health bars, terrain, building art, stacking sizes and action animations. Update `tests/unit-sizing.html` to validate the new presentation and existing sizes/movement. No bitmap edits are needed.

- Further building-art steering: remove house/fortress background plates and apply the same black/white silhouette outline to houses, fortresses and bridges. Preserve existing building art, health bars, destruction and occupied-cell layouts; share the CSS outline rule with units.

## Global Constraints

- Final position steering: raise houses and fortresses within their cells, including occupied buildings; preserve health bar positions and centered bridge crossings.

- Follow workspace `AGENTS.md`; use Google Chrome for browser checks and local Git only.
- Node.js `^20.19.0` or `>=22.12.0`, pnpm `10.20.0`; no lint script exists.
- Two spaces, single-quoted TypeScript strings, no statement semicolons. Preserve unrelated work and existing branches.

## Review Focus

1. Visible hover rows must be compact and target-named; bottom-left prose/native titles disappear while complete accessible details and building HP remain.
2. Units, houses, fortresses and bridges must have no background plates, black resting outlines and white hover/focus outlines; retain health and ruin states.
3. Cell-edge/zoom/scroll/resize placement must keep badges in bounds without covering their source; piece positions and the atlas gutter must remain correct at full and occupied sizes.
4. Ordered attacks, target identity, pure pushes, collisions, lethal outcomes, misses, waiting and removed attackers must preserve accurate forecasts.
5. Hover/focus changes, friendly marks, P/Escape, panning, playback, restart and match end must preserve the right source and never mutate gameplay.

## Task 1: Replace verbose forecasts with adjacent compact badges

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `src/main.ts`, `src/style.css`, `src/game.ts` (read-only forecast target metadata), `src/combat-animation.test.ts` (literal forecast fixture), `tests/enemy-hover.html`, `tests/unit-sizing.html` (piece art, outlines and alignment), and `tests/combat-preview.html` (existing combat regression diagnostics). Existing browser fixtures and package scripts can be reused unchanged.

**Interfaces:**
- Add `compactAttackText(outcome: AttackForecast): string`, a presentation formatter of existing forecast values.
- Change `enemyHoverPreview(game: Game, position: Position | null)` to return `{ text: string, summary: string } | null`; update its main caller and test wrapper together, preserving existing detailed assertions.
- Keep `attackPreviewTarget`, `attackPreview` and combat behavior unchanged. Add required `EnemyAttackPreview.target: { unitID: UnitID | null, buildingID: Cell['buildingID'] } | null`, captured before each simulated strike.

- [x] **Step 1: Write RED tests.** Add literal summary assertions for damage/push, zero-damage push, blocked collision/collateral/KO, and short waiting/miss/cancellation summaries. Extend the real Chrome enemy-hover page to check compact rendered text versus accessible descriptions, absence of bottom-left previews/native cell titles, red targeted-cell backgrounds without foreground symbols, intact/damaged/destroyed building HP, target names including pure pushes, simultaneous friendly information, cell adjacency, viewport edges, zoom/scroll/resize, offscreen hiding and existing lifecycle checks.
- [x] **Step 2: Verify RED.** Run `pnpm test > /tmp/nano-compact-red.log 2>&1` and inspect its failure for missing `compactAttackText`. Start `pnpm test:browser`, open `/tests/enemy-hover.html` in Google Chrome and confirm the compact-badge assertions fail against the old presentation.
- [x] **Step 3: Implement.** Reuse forecast data to produce short summaries. Move the existing focusable paragraphs into a near-cell container with short visual spans and screen-reader-only descriptions. Clamp/reposition the container, remove cell `title` attributes, and retain all existing forecast gating, marks and keyboard reading behavior.
- [x] **Step 4: Verify GREEN.** Run `pnpm test`, `pnpm build`, `git diff --check`; expect all tests/build to pass and no diff errors. Run `/tests/enemy-hover.html`, `/tests/enemy-hover.html?narrow`, `/tests/combat-preview.html` and `/tests/unit-sizing.html` in Google Chrome; expect PASS with no fixture errors. Visually inspect normal and 360 × 500 layouts, including actual keyboard reading and source-cell placement.
- [x] **Step 5: Commit.** Commit the changed files and validation record as `fix: simplify tactical previews and piece visuals`.

## Review and integration

- Obtain one fresh code review, fixing important findings with regression tests before integration.
- Merge latest local main into this branch, rerun tests/build/diff checks, then locally squash merge into main with `fix: simplify tactical previews and piece visuals`.
- Verify resulting main with unit tests, build, diff check and all three Chrome suites. Retain the task branch; no remote operations.
- Report behavior, changed files, test evidence, plan/branch/squash commit and limitations.

## Additional visual alignment acceptance

The user requested a complete visual position check. Verify both teams and all unit types, houses, fortresses, bridges, ruins, occupied buildings and health bars. Correct occupied pieces floating above their health bars, and apply sprite-specific atlas gutter crops before outlining; preserve full red helmets and align the red atlas row by its measured 18% offset. Use the actual PNG alpha bounds in the Chrome fixture to verify painted artwork baselines, retaining existing sprite sizes and Pusher calibration. Include zoom/narrow-layout visual inspection.

Sprite diagnosis: the blue atlas row contains disconnected preceding-building fragments in its first 13%; red sprites start at 4–13% and would be cut by that crop. Clip blue/building gutters at 14%, use no crop for red/Pusher art, and shift the red atlas row down 18% to match blue artwork baselines. Apply the crop on the artwork pseudo-element before the parent silhouette filter. Occupied pieces retain half size and move from 25% to 28% top offset; the Pusher’s existing 8% calibration remains.

## Validation evidence

- RED observed for missing compact formatter/UI, target-name badges, building HP, piece background plates, atlas crop and occupied-piece alignment.
- GREEN: `pnpm test` passed all 11 files; `pnpm build` and `git diff --check` passed.
- Google Chrome: enemy-hover 7 groups (normal/narrow geometry including zoom and scrolling), combat-preview 8 groups, unit-sizing 7 groups including actual sprite alpha baselines, both teams, all unit types, buildings, bridges, ruins and real movement. No fixture errors.
- Visually inspected the real piece fixture: full red helmets, no previous-row fragments, black/white silhouette contours, no background plates, preserved HP bars and occupied-cell layout.

Final review: one important short-viewport placement finding, no minors or declined items. Added a 320 × 200 three-row regression, observed RED, then reflowed the badge into available side space; Chrome GREEN. Houses/fortresses raised 8% per final user steering, with occupied and standalone position regressions RED→GREEN. Full unit suite and build passed again.
