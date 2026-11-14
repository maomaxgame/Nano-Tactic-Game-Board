# Combat health and upgrade indicators

Plan: `docs/superpowers/plans/2026-11-14-18h29-feature-combat_indicators.md`.

Branch: `maxime_a/2026_11_14/18h29_feature_combat_indicators`.

Base: `050369b737936f8242c243fa4aeb1798a639bb0b` (local main).

## Behavior

- Enemy bars show exact current/maximum HP (`12 / 20 PV`), retaining graphical fill and existing damage timing/death handling. Ordinary enemies, Medic, mini-bosses and the final boss use their actual maximum.
- Player sprites show the existing compact `PV+`, `D+`, `M+` badges for installed upgrades, including duplicates. Inventory, statistics and detailed panels are unchanged.
- Indicators stay with moving/pushed units. Crowded labels use tethers; a constrained viewport edge uses the existing SVG layer to avoid foreground occlusion. Layout continues through animations and restores local indicators when space permits.
- Flat HUD, isometric board, pointer/keyboard controls, poison indicators, accessible descriptions and idle animation identity are preserved.

## Verification

Baseline: `pnpm test` 53 passed, zero failed, one pre-existing optional decoded-audio signal check skipped; `pnpm lint` and `pnpm build` passed. Seven existing Chrome fixtures were checked before production edits; focus emulation was needed for the headless keyboard-focus checks.

Feature and regression checks passed on the plan branch:

| Scenario | Checks |
| --- | ---: |
| combat-indicators | 12 |
| map-combat | 13 |
| isometric | 11 |
| unit-sizing | 8 |
| unit-selection | 9 |
| combat-preview | 8 |
| tactical-readability | 5 |
| upgrades | 6 groups |
| medic | 12 |
| tactical-flow | 7 |
| unit-arrivals | 8 |

Reduced motion: combat indicators 12, map/combat 14, unit arrivals 7. The focused transition case was repeated after the complete batch. Final lint/build and the full unit suite also passed. An independent review found no remaining important blockers after its edge-pan, movement and arrival findings were reproduced and fixed.

Visual checks used Google Chrome with `--headless=new --mute-audio`, at 1280×800 and 390×844, with 50%, 100% and 200% zoom. All six layouts had no indicator overlap; seven screenshots including the narrow edge-pan case were inspected. Existing browser fixtures also exercise 360 px layouts, input, targeting, occupied buildings, poison and actual impact/movement timing.

The dense unit-sizing fixture initially rendered in 1260–2086 ms due to Cartesian candidate generation/sorting. Deduplicated candidate axes and a distance-pruned scan reduced the same three render samples to 41.6–42.2 ms. Existing layout unit tests bracketed the refactor; the unchanged five-second smooth-zoom assertions passed afterward. Equal-distance layout choices can differ.

## Reproduction

From the front-end repository:

```sh
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

From the workspace root, with the dedicated muted headless Chrome debugging port 9233:

```sh
node documents/validation/combat-indicators/browser-checks.mjs branch-verified combat-indicators map-combat isometric unit-sizing unit-selection combat-preview tactical-readability upgrades medic tactical-flow unit-arrivals
node documents/validation/combat-indicators/browser-checks.mjs branch-transition combat-indicators
REDUCED_MOTION=1 node documents/validation/combat-indicators/browser-checks.mjs branch-reduced combat-indicators map-combat unit-arrivals
node documents/validation/combat-indicators/visual-checks.mjs final
node documents/validation/combat-indicators/performance.mjs
```

Raw baseline, red/green, browser, performance and image evidence is under workspace `documents/validation/combat-indicators/`. Final local-main verification repeats the full unit/lint/build gate and affected browser scenarios with the `main` evidence prefix after the squash merge. No listening check is required for this visual change; game audio stayed muted.

## Screenshots

- [Desktop, 100%](../screenshots/combat-indicators-2026-11-14-desktop.png)
- [Narrow viewport, 100%](../screenshots/combat-indicators-2026-11-14-narrow.png)
- [Narrow edge-pan fallback](../screenshots/combat-indicators-2026-11-14-edge.png)
