# Combat Indicators Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Implementation is explicitly requested in this session.

**Goal:** Show exact enemy health and equipped player upgrades directly on the combat map.

**Architecture:** Extend the existing `renderCell` unit-group markup and upright isometric CSS. Reuse `unitMaxHealth` and `upgradeBadges`; movement already carries the unit group. Reuse `previewBadgePositions` for crowded labels with local tethers. If HUD/viewport constraints leave no room above an anchor, reuse the existing SVG badge layer for a visible copy, tracking its unit during animation.

**Tech Stack:** TypeScript, CSS, Vite, pnpm 10.20.0, Google Chrome browser fixtures.

**Spec / original request:** `../../../../documents/my_request/request_model.md` from this plan directory (workspace file `documents/my_request/request_model.md`): visible enemy `12 / 20 PV` bars and compact installed-upgrade badges on player sprites, including duplicate upgrades.

**Branch:** `maxime_a/2026_11_14/18h29_feature_combat_indicators`

**Base commit:** `050369b737936f8242c243fa4aeb1798a639bb0b` (latest local `main`).

## Global Constraints

- Preserve all controls, information, accessibility, targeting, combat rules, health timing, death handling and upgrade persistence.
- Keep the playable map isometric 2D and the HUD screen-aligned.
- Reuse `PV+`, `D+`, `M+` badges and their existing colors; no new artwork, dependencies, settings or gameplay.
- Enemy labels need no selection or hover; only installed upgrades appear on player units.
- Support existing screen layouts and 50–200% zoom. Indicators cannot intercept pointer events.
- Use only this workspace and local Git. Preserve unrelated work and retain the plan branch after the authorized squash merge into `main`.

## Assumptions and exclusions

- The requested mini logos are compact versions of the existing badges, as already specified in the prompt.
- Two equipped copies produce two badges, using the existing helper without aggregation.
- Keep allied and building health bars as they are; add numerical text to enemy unit bars only.
- Position and sizing are presentation choices to settle through rendered Chrome checks. No unresolved behavior decision blocks implementation.

## Review Focus

- Labels must use each enemy's actual maximum, including bosses, and update at impact rather than during aim/travel.
- Numeric text must fit full and almost-empty bars, including enemies sharing a building and three-digit boss health.
- Duplicate upgrades must survive movement/push cloning and remain absent from unupgraded units and enemies.
- Adjacent units, poisoned units and occupied buildings must retain their other indicators and hit targets at minimum zoom.
- Existing roster/details accessibility and keyboard selection must remain available.

## Capability baseline

`tests/map-combat.html` covers health fill, aim/travel/impact timing, zoom, hit testing and destruction. `tests/unit-sizing.html` covers building occupants and movement/push geometry. `tests/isometric.html`, `tests/unit-selection.html`, `tests/combat-preview.html` and `tests/tactical-readability.html` cover projection, selection and previews. `tests/upgrades.html` covers equipped upgrades and detailed panels. Establish these browser results before editing production code, alongside `pnpm test`, `pnpm lint`, `pnpm build`.

### Task 1: Enemy health text

**Files:** Modify `src/main.ts` (`renderCell`), `src/style.css`; create `tests/combat-indicators.html`; extend `tests/map-combat.html` health timing assertions if needed. Use existing fixture game mutations and real UI events; add fixture support in `tests/browser-server.mjs` only if necessary.

**Interfaces:** Consumes `unitMaxHealth(unit)` and existing `.tile-health--1` inside `.unit-group`; produces visible current/max text without changing fill or health state.

1. Add browser assertions for `12 / 20 PV`, damage to `9 / 20 PV`, full/1 PV/healed states, every enemy unit type, occupied buildings, bosses and removal at death. Expected literals must be independent of the rendering helper.
2. Run the new Chrome fixture; confirm failure because health text is absent. Record baseline and red results in workspace `documents/validation/combat-indicators/`.
3. Add enemy-only text inside the existing graphical bar; scope readable dimensions, contrast and fill positioning to enemy bars. Preserve the original head anchor, with a tether when a readable label must move to avoid another indicator. Preserve projection and building geometry; adapt anchor checks to account for the visible offset while retaining geometry assertions.
4. Run the focused fixture and health timing regression; inspect desktop/narrow screenshots at minimum/default/maximum zoom.
5. Commit the task with a descriptive message after its checks pass.

### Task 2: Installed upgrade badges and final validation

**Files:** Modify `src/main.ts` (`renderCell` and indicator positioning), `src/style.css`, and the existing placement algorithm in `src/combat-animation.ts`; extend `tests/combat-indicators.html`; reuse `src/upgrade-badges.ts` unchanged.

**Interfaces:** Consumes `upgradeBadges(unit): string` and the same `.unit-group` as Task 1; produces player-only compact badges inside the group that existing movement/push logic clones.

1. Add assertions for no/one/two upgrades, duplicates, all three badge types, enemy exclusion, movement/push attachment and pointer/keyboard selection. Confirm a red run before adding badges.
2. Append existing badges only for player units; scope compact layout to map groups. Keep badges away from the health/poison indicators, with no pointer interception.
3. Run the new fixture and existing capability checks in muted headless Google Chrome. Inspect adjacent units and occupied buildings at 50/100/200% zoom on desktop and narrow viewports; save screenshots and result records.
4. Run `pnpm test`, `pnpm lint`, `pnpm build`; review the complete diff and fix important findings with focused regression checks.
5. Commit implementation and validation notes. Integrate latest local `main`, rerun required checks if it changed, then squash merge locally into `main` with `feat: show combat health and upgrades`.
6. Verify resulting `main` with `pnpm test`, `pnpm lint`, `pnpm build` and the affected browser fixtures. Report plan path, plan branch, squash SHA, results and remaining limitations.

## Browser commands and evidence

Start `pnpm test:browser`, then run the workspace CDP harness against `/tests/combat-indicators.html`, `/tests/map-combat.html`, `/tests/isometric.html`, `/tests/unit-sizing.html`, `/tests/unit-selection.html`, `/tests/combat-preview.html`, `/tests/tactical-readability.html`, `/tests/upgrades.html` (and relevant medic checks for poison/health overlap). Chrome must report passed results; starting the fixture server alone is insufficient. Use `--headless=new --mute-audio` and a profile under workspace `documents/validation/combat-indicators/`. Record exact harness commands and results in the validation note.

## Evidence-led adjustments

- Add 30×30 edge-pan and moving-boss checks, plus existing `/tests/unit-arrivals.html`: a HUD-obstructed label must remain visible and track its unit, including transitions between local and SVG rendering.
- Compare previous/next authored cell content when patching the map, so transient layout styles cannot restart unaffected idle animation nodes. The existing isometric identity checks remain unchanged.
- Profiling the dense unit-sizing fixture exposed 1.26–2.09 second renders in Cartesian candidate generation/sorting. Deduplicate candidate axes and scan nearest-first with distance pruning; keep the public layout interface, collision rules, nearest-distance selection and fallback behavior. Existing layout unit tests bracket the change; existing five-second zoom checks validate interaction responsiveness.
