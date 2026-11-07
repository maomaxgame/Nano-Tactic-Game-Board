# Forest readability and fire verification

Scope: [approved request](../superpowers/specs/2026-11-07-forest-fire.md) and [implementation plan](../superpowers/plans/2026-11-07-18h59-feature-forest_fire.md). All work uses the existing front-end repository and local Git. No deployment or remote changes.

## Baseline

Before implementation, `pnpm test` passed 35 Node test entries, `pnpm lint` passed and `pnpm build` passed. Native Google Chrome `/tests/ranged-combat.html` reported **7 ranged combat checks passed**. The authored board was visually inspected: forest artwork covered the whole tile footprint.

## Requirement evidence

| Requirement | Implementation and proof |
| --- | --- |
| Clearly traversable forests, preserved movement rules | Existing forest art is smaller, with visible ground and reduced opacity around occupants. Engine traversal is unchanged; movement, selection and isometric browser scenarios cover existing controls. |
| Exact grenade cross, no spread | Shared `resolveStrike` ignites only forest blast cells after normal damage. `src/fire.test.ts` covers empty/occupied forests, clipped corners, unchanged neighbors and forecast equality/immutability. |
| Fire in N/N+1, grass at N+2 | `fireUntilRound` uses the existing `playerTurn` increment after a complete player/enemy round. Tests inspect real terrain conversion, deadline cleanup and repeated explosions. |
| Immediate 1 HP and one next-round HP | Shared `damageAt` handles both ticks, death, objectives and results. Tests cover both teams, path contact, pushes, reinforcement arrival, lethal interruption and no active-burn stacking/refresh. |
| Burn persists away from fire and after grass conversion | Per-unit deadline is independent of the cell deadline. Engine and Chrome checks cover movement, undo without healing, late contact and the actual N+2 conversion. |
| Foreground fire and subtle attached unit animation | Four drawn SVG poses, stable ground anchors and clear central area. Cell flames occupy the front edge; smaller attached flames follow the moving unit group. Health, selection and identity remain readable. |
| Damage feedback at actual contact and final tick | Playback splits movement at contact, presents the burn stage, then continues if alive. Chrome observes both HP-tick badges and temporary attached fire on the final tick. |
| Preserved accessibility and reduced motion | Cell descriptions separately announce burning forest and unit burn. Decorative flames are hidden from accessibility and do not intercept pointers. Native Chrome reduced-motion emulation verifies static effects and preserved feedback. |
| Reset and cancellation | A new game has clean terrain/unit state. Chrome restarts during the burn stage and checks no later callback, sprite or damage reaches the replacement game. |
| Artwork production chain and frame limit | Retained [concept, reference model, isometric base and four poses](../artwork/forest-fire/README.md), contact sheet, isolated preview and geometry audit. [Artwork brief](../artwork-prompts.md) records references and result paths. |

## Independent review and regression fixes

One independent read-only whole-branch review found two important presentation issues and no critical/minor issues; it declined no behavior for review.

- A mutable movement display shared its pre-action map. Regression tests reproduced a duplicate mover on an intermediate fire cell. The renderer now captures the original contact-cell occupant before playback mutates that map. Chrome checks both an empty cell and a crossed ally during the continuing movement segment, plus no premature unit burn while approaching fire.
- Fatal pushes into burning land were labelled `SINK`. A failing test for both factions reproduced the wrong preview. The preview now uses `KO` for fire and retains `SINK` for water; the regression passes.

No extra review round or unrelated refactoring was added. Test logs are retained under `../../documents/validation/forest-fire/` in the workspace, outside the front-end repository.

## Validation record

- Engine suite after implementation: `pnpm test` passed **36/36 Node test entries**, including the focused fire and combat-sequence assertions.
- `pnpm lint` and `pnpm build` passed after presentation integration.
- Final native Chrome fire checks: **12 passed normally**, **12 passed with native reduced motion**, including both movement-snapshot regressions and no premature burn while approaching fire.
- Foreground flames, units and a house were visually inspected on the actual burning board in native Chrome. The fire stays at the front ground edge; unit bodies, building roof and health bars remain distinguishable.
- Complete `/tests/browser-checks.html` runs: **14/14 scenarios passed normally**, **14/14 passed with native reduced motion**. The scenarios are unit-selection, unit-arrivals, movement-planning, isometric, unit-facing, bridge-exits, unit-sizing, map-combat, combat-preview, enemy-hover, ranged-combat, forest-fire, enemy-ai and missions.
- `/tests/battle-feedback.html`: **10 checks passed normally**, **10 passed with native reduced motion**, including native media decoding/playback, synchronization, cancellation and unavailable-audio handling.
- Native reduction used Chrome DevTools Rendering → `prefers-reduced-motion: reduce`; effects were checked through both `matchMedia` and actual CSS animation state.
- The nested regression launcher now explicitly focuses each scenario frame before its checks run. This preserves keyboard previews and `:focus-visible` checks without changing their assertions. A targeted four-scenario run reproduced the launcher issue and then passed; both complete final runs also pass.
- Commands repeated for the final local integration: `pnpm test`, `pnpm lint`, `pnpm build`. Authoritative merged-main outputs are retained as `main-tests.log`, `main-lint.log`, and `main-build.log` under `../../documents/validation/forest-fire/`. Runtime: Node v26.0.0, pnpm 10.20.0.

## Preserved defaults and limits

The existing clean checkout was used on the dedicated plan branch; no additional worktree was needed and no unrelated work was present. A dirty or concurrently edited checkout would require isolation before further changes.

Active unit burns do not stack or restart from further contact. Active terrain fires do not restart from repeated grenade hits. These bounded defaults preserve two HP ticks and the requested N+2 conversion; changing them later requires updating re-contact expectations.

Movement presentation stops at the first fire contact for damage feedback before continuing the remaining route. Lethal contact ends that movement there. This changes presentation timing only; gameplay damage is resolved once by the engine.

The regression launcher explicitly focuses nested scenarios before their keyboard checks. This affects test context only and preserves all behavior assertions.

Browser validation is Google Chrome on this macOS computer. Other browsers and physical mobile devices are outside this verification scope.
