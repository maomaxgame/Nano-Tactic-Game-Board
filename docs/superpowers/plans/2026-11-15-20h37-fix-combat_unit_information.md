# Combat information and forest attack visibility implementation plan

> **For agentic workers:** Use superpowers:executing-plans with focused RED → GREEN browser checks, then one independent whole-branch review.

**Goal:** Keep enemy health visible, show allied/enemy selection details, and make attacks on forests readable.

**Branch:** `maxime_a/2026_11_15/20h37_fix_combat_unit_information`

**Base commit:** `5eaeaa3b835e53548654a742f822ef862bd4d416`

**Architecture:** Reuse the existing foreground DOM indicator layer, local collision placement and selected-unit panel in `src/main.ts`. Keep enemy health directly above its unit; neighboring sprites are not obstacles. Use existing tile state classes to emphasize threatened forests without changing combat rules.

**Tech Stack:** TypeScript, CSS, Vite, pnpm 10.20.0, headless Google Chrome with muted audio.

**Spec:** `../documents/my_request/request_model.md`, including the additional forest request and its fourth screenshot.

## Original request and scope

- Display every visible enemy's current/maximum health without hover or selection, with correct attachment through rotation, zoom, movement, damage and defeat.
- User clarification during implementation: enemy health is foreground information and may cover another unit; do not move bars far from their units to avoid sprites. Small nudges for other health labels remain appropriate.
- Show selected enemies in the bottom-left selection panel using existing information. Use blue/red borders and explicit Allié/Ennemi labels. Preserve allied commands, enemy inspection, accessibility and deployment.
- Improve attack previews on forest tiles shown in `Capture d’écran 2026-11-15 à 20.36.42.png`, covering announced enemy attacks and allied previews.
- Preserve all controls, information, map projection, fire behavior and audio settings. No new artwork, dependencies, combat rules, save changes or general UI redesign.

## Evidence and assumptions

- Clean local `main` is the starting point; work can proceed in place on a dedicated branch without a second checkout.
- `positionUnitIndicators()` treats neighboring sprites as obstacles in its small placement neighborhood and moves overflow to a closed details list. Ignoring sprites for enemy foreground information addresses the missing health without distant placement.
- `renderFriendlyUnits()` deliberately hides the selection panel for enemy units. Its allied-only action hint must remain allied-only after expanding panel content.
- Forest sprites obscure the ground tint used by `.tile--intent` and blast/preview markings. The fourth screenshot shows announced enemy attacks as well as a selected ally.
- Existing HUD test forbids repeated allied health in the cartouche; new request requires health in enemy details, while allied health remains available in roster. Keep this behavior assertion and add enemy health coverage.
- Existing `hud-clarity.html` fails before implementation on roster/cartouche overlap. Fix the relevant layout while preserving its assertions.
- Initial `pnpm test`: 53 passed, 1 optional signal test skipped, 0 failures. Initial lint and build passed. Browser baseline: combat-indicators 12, unit-selection 9 and combat-clarity 5 checks passed; HUD overlap failed.
- No unresolved product decision blocks implementation. The existing overflow list remains available for allied status only; enemy health must remain on the foreground board layer even when local placement is saturated.

## Global constraints

- Work only in this nano-tactic-board-game workspace; local Git only.
- Keep the playable map 2D isometric; keep HUD flat and screen-aligned.
- Preserve existing behavior assertions; add focused browser coverage for missing cases.
- Run Google Chrome headless with `--mute-audio`; status sounds remain separate.
- Reuse existing fields, components, stats, status text, upgrade badges and responsive layout.
- Commit the plan before implementation; complete the authorized implementation and local squash merge into latest local `main` after validation.

## Review focus

- Crowded labels must remain visible rather than disappearing into a collapsed list; forced saturation must retain keyboard-accessible fallback.
- Enemy inspection must never arm allied commands, and changing selection must clear stale panel content.
- Arrival, movement, poison, death and rotation must keep status ownership and cleanup correct.
- Selected panels must remain reachable and avoid roster/controls on desktop, narrow and short screens.
- Forest markings must distinguish enemy threats from allied previews while preserving terrain identity, fire and input hit targets.

## Task 1: Visible health in crowded combat

**Files:** `src/main.ts`, `tests/combat-clarity.html`, existing `tests/combat-indicators.html`.

**Interfaces:** Keep `positionUnitIndicators(): void`, `previewBadgePositions(boxes, viewport, obstacles)` and existing DOM selectors. No new exported API.

- [x] Add a dense scene with adjacent enemies, terrain and occupied buildings to `tests/combat-clarity.html`. Assert every on-screen enemy health label is visible outside closed details, corresponds to its unit, stays close to its natural anchor and avoids other health labels. Check four orientations; existing combat-indicators coverage checks zoom/pan.
- [x] Run the browser test and confirm it fails because a health label enters the closed overflow list. Additional anchored-health check fails on the initial broad-placement approach.
- [x] Keep local placement and ignore neighboring sprites for enemy health only, preserving HUD/health collision checks and non-intercepting labels. Preserve allied overflow selection; enemy labels must never enter a scrollable list.
- [x] Run `/tests/combat-clarity.html` and `/tests/combat-indicators.html` in muted Chrome. Expected: all checks pass, including damage, death, movement, boss health and forced overflow.
- [x] Commit task changes; final anchoring adjustment follows the user's clarification.

## Task 2: Allied and enemy selection details

**Files:** `src/main.ts`, `src/style.css`, `src/interaction.ts`, `src/interaction.test.ts`, `tests/hud-clarity.html`, `tests/selection-details.html` (new focused browser scenario).

**Interfaces:** Reuse `selected`, `selectedPanel`, `#selected-unit-detail`, `#aim-hint`, `unitMaxHealth`, `unitMovement`, `unitEffectsText` and `upgradeBadges`. Leave `chooseCell()` combat control rules unchanged.

- [x] Add browser checks for an enemy panel with exact current/maximum PV, type, movement, effects, red border and Ennemi label. Test enemy-to-enemy-to-ally transitions, blue allied label, deselection, unit removal and read-only enemy inspection. Assert no allied action instruction on enemy panels.
- [x] Confirm new test fails on the hidden enemy panel.
- [x] Render the current unit into the shared panel; keep roster selection and aiming logic allied-only. Reuse existing descriptions and dynamically describe the final boss's current attack mode. Show enemy health without duplicating allied roster health.
- [x] Add compact team identification and distinct blue/red panel styling. Keep bottom-left placement where space allows; preserve responsive placement and correct roster/cartouche separation, including short screens.
- [x] Run `/tests/selection-details.html`, `/tests/hud-clarity.html`, `/tests/unit-selection.html`, `/tests/enemy-hover.html`, `/tests/combat-preview.html`, `/tests/deployment.html` and `/tests/combat-clarity.html`. Expected: all checks pass with original behavior assertions retained.
- [x] Commit only the task's changes.

## Task 3: Forest attack visibility

**Files:** `src/style.css`, `tests/forest-attack-visibility.html` (new focused browser scenario).

**Interfaces:** Reuse `.tile--intent`, `.tile--enemy-blast`, `[data-preview]`, `[data-blast]` and `.piece-ground-3`; no new map object or combat data.

- [x] Add an actual enemy grenade intention with forest targets and blast neighbors, including a burning tile and occupied tile. Assert threatened forest is attenuated versus ordinary forest and gets a high-contrast ground outline/pattern. Check allied hover/focus previews separately, without mutating game state.
- [x] Confirm test fails on unchanged forest rendering.
- [x] Apply restrained tree attenuation only to attack-marked forest and strengthen enemy target/blast borders. Preserve cyan allied preview identity, flames, arrows, health, unit sprites, isometric projection and pointer pass-through.
- [x] Verify all four orientations and supported zoom levels, and run `/tests/forest-fire.html` plus `/tests/combat-preview.html`. Expected: markings stay legible and combat/fire behavior remains unchanged.
- [x] Commit only the task's changes.

## Final validation and integration

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` from `nano-tactic-game-board-front/`; capture outputs and exit codes. The optional SFX signal check may remain skipped as in baseline.
- [x] Start fixtures with `pnpm test:browser`. Open all affected scenarios in muted Chrome; server startup alone is not success. Save before/after and narrow/short-screen screenshots under `../documents/validation/combat-inspection-2026-11-15/` and inspect them.
- [x] Request an independent whole-branch review using an allowed model, resolve material findings, and record evidence here.
- [ ] Merge latest local `main` into the plan branch; if changed, repeat affected checks. Squash merge plan and implementation into local `main` with a short `fix:` subject. Keep the plan branch.
- [ ] Verify resulting `main`; report behavior, tests, screenshot paths, plan branch and squash commit. No deployment or push.

## Implementation record

- Plan committed as `eccbd90`; initial health fix committed as `9428d42`.
- Health placement was revised after the user's foreground clarification: keep original local bounds and remove sprite obstacles for enemies. Dense test now also limits displacement to roughly one label height at its reference zoom.
- Selection regression was observed failing on hidden enemy details before implementation. Shared panel now has explicit team text and color, enemy PV and effects, and existing allied command hints remain allied-only.
- Forest regression was observed failing because threatened trees retained their normal opacity. Affected trees now use 0.2 opacity and enemy threat tiles get a contrasting ground outline; unmarked forests remain unchanged.
- Reference screenshots supplied by the user are the original before views; an additional forest-before capture and after views are saved in the validation folder.
- Independent review completed; both findings were reproduced with failing checks and fixed in `23d6250`. Enemy health never enters overflow, and shared effect text includes burning. Synchronous HUD geometry updates fix the reproduced transient overlap without weakening existing assertions.
- Post-review `pnpm test`: 53 passed, 1 optional signal check skipped, 0 failed; lint and build passed. The HUD scenario passed five consecutive runs; all affected browser scenarios passed (final main verification is recorded in the validation folder).
- An additional unrelated `panel-clarity.html` check expects the old word `Déplacement` even though the starting main already renders `MOV`. It was left unchanged; it is outside the affected combat scenarios. See validation report for exact lines and baseline evidence.
