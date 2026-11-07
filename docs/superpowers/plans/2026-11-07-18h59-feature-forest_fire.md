# Forest readability and burning implementation plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement these tasks inline, with TDD and a final independent review.

**Goal:** Make forests visibly traversable and implement grenade-ignited terrain, persistent unit burns, and readable fire animations.

**Branch:** `maxime_a/2026_11_07/18h59_feature_forest_fire`

**Base commit:** `2027f184ad73d83bf1d26d0c7e46281602a0e755`

**Spec:** `docs/superpowers/specs/2026-11-07-forest-fire.md`, copied from `../documents/my_request/request_model.md` before implementation.

**Architecture:** Extend existing game cells and units with optional round deadlines. Resolve ignition and damage through the shared strike resolver, movement path, and round progression; preserve cloned previews. Feed fire effects through existing staged combat playback and draw restrained foreground fire plus a separate unit effect.

**Tech stack:** Existing TypeScript, Vite, CSS, SVG artwork, and native Google Chrome. No dependencies.

## Global constraints

- Work only inside this workspace; use local Git only. The starting checkout is clean, so work in place on the plan branch.
- Preserve movement costs, passability, attacks, buildings, missions, objectives, undo, settings, keyboard/touch controls, health information, audio, and accessibility.
- Keep the playable map 2D isometric; screen-space HUD remains flat.
- Follow `../readme_flow_artwork.md`: original 2D artwork, reference model, isometric base sprite, coherent animation with at most four drawn frames, retained sources and documentation.
- One round is one full player/enemy cycle. Ignite in N, keep burning through N+1, convert to existing grass at the start of N+2. No spread or new building damage.
- Contact causes 1 HP immediately and 1 HP in the next round. Burn persists after leaving the cell and after grass conversion; the unit and terrain clocks are independent.
- Foreground flames must leave unit/building identities, health bars, selections and tactical overlays readable. Unit burn animation follows the unit; each real HP tick has subtle feedback. Honor reduced motion and cancellation/reset.

## Review focus and implementation decisions

- Contact on a traversed intermediate cell, a push, reinforcement arrival, or ignition under a unit must use the same damage rules. Test these in Task 1.
- Never mutate live terrain, unit burn timers or objectives while forecasting or scoring AI attacks. Test forecasts and ordered enemy previews in Task 1.
- Repeated contact while already burning does not stack or refresh the active two-tick burn; repeated grenade hits do not restart an active terrain fire. This is the smallest bounded interpretation; test it in Task 1.
- Fire must use existing lethal damage/result and secondary-objective handling, and movement undo must not heal or erase an incurred burn. Test in Task 1.
- A second tick that ends the burn must still animate; reset during playback must leave no stale art, callbacks or damage. Test in Task 2/3.

## Acceptance and baseline

Baseline: `pnpm test` passed (35 Node test entries; module assertions also pass), `pnpm lint` passed, `pnpm build` passed. Logs: `../documents/validation/forest-fire/baseline-*.log`. Native Chrome `/tests/ranged-combat.html` reported `7 ranged combat checks passed`; current dense forests fill the entire ground footprint.

### Task 1: Terrain lifecycle and unit burn rules

**Files:** `src/game.ts`, new `src/fire.test.ts`, `src/interaction.ts`, `package.json`.

**Interfaces:** Add optional `fireUntilRound` to `GameCell`, optional `burnUntilRound` and `lastBurnRound` to `GameUnit`, and `fire` to `StrikeEffect.cause`. Add `moveOutcome(game: Game, from: Position, to: Position)` returning the existing movement action with optional fire effects and the actual path/endpoint; retain `moveUnit(...): boolean` for callers. Extend environmental enemy actions to include `burn` with an `AttackForecast` for existing presentation.

- [x] Write focused `src/fire.test.ts` assertions using real `createGame`, `attackOutcome`, forecasts, movement and round generators. Include cross-blast/edge clipping, empty forests, non-forest immunity, N/N+1/N+2, both teams, immediate and deferred damage, persistence, path contact and lethal interruption, push/spawn contact, repeated hits, undo, reset, objectives and preview immutability.
- [x] Register the module in `pnpm test`. Run the focused compile/Node command and observe failures caused by missing ignition/damage.
- [x] Implement the optional round state and shared contact/damage helpers inside `game.ts`; reuse `damageAt` and result processing. Advance fire deadlines once when the player round increments. Reuse forecasts' shared resolver, keeping state copies safe.
- [x] Return movement damage with actual path/endpoint and immutable victim snapshots; propagate through `chooseCell` and enemy movement without changing normal movement output.
- [x] Run focused tests and `pnpm test`; commit `feat: add forest ignition and unit burns`.

### Task 2: Readable forest and fire presentation

**Files:** `src/main.ts`, `src/style.css`, `src/combat-animation.ts`, `src/combat-animation.test.ts`, `docs/artwork/forest-fire/`, `src/assets/fire-frames.svg`, `docs/artwork-prompts.md`, `docs/game-rules.md`.

**Interfaces:** Combat playback gains a `burn` stage containing fire effects. Movement fire effects reuse the same stages after movement. Cell renderer reads `fireUntilRound`; unit renderer reads `burnUntilRound`, with a transient damage accent for the final tick.

- [x] Add and run failing sequence tests for hit/fire/death ordering, fire-only damage, and death snapshots.
- [x] Complete and inspect the artwork chain in order; retain compact transparent SVG source artwork, reference, isometric base, and at most four coherent drawn flame poses, with a stable pivot and clear central occupant area. Document sources and rendering choices.
- [x] Preserve full-cell forest coverage using existing terrain art, keeping tile boundaries readable without changing its rules. Keep occupied forests and movement/selection overlays readable.
- [x] Integrate foreground cell fire and attached unit embers into the existing renderer and movement group. Synchronize actual HP feedback with staged playback, including lethal damage and final-tick cleanup. Add explicit accessible fire/burn descriptions; reduced motion shows static effects.
- [x] Run sequence tests, `pnpm test`, `pnpm lint`, `pnpm build`; commit `feat: show readable forest fire and unit burns`.

### Task 3: Chrome proof, review and integration

**Files:** `tests/browser-server.mjs`, new `tests/forest-fire.html`, `docs/validation/forest-fire.md`, plan checkbox updates.

- [x] Add a deterministic authored forest/fire fixture and self-reporting Chrome checks covering ignition, both HP ticks, unit movement/persistence, grass replacement, readable unit/building overlays, animation counts, reduced motion, keyboard/undo and restart cancellation. Keep assertions on behavior.
- [x] Run `pnpm test:browser`; open the new checks and affected existing scenarios in native Google Chrome and inspect their final reported results. Inspect actual sprites at supported zoom levels and narrow layout, normal and reduced motion. Record concrete outcomes in validation documentation.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` and inspect results; obtain one independent whole-branch review and fix important findings with regression proof.
- [x] Commit implementation, merge latest local `main` into the plan branch, rerun required checks if integration changes code. Locally squash merge into `main` as `feat: add readable forest fires`; keep plan branch and perform final `pnpm test`, `pnpm lint`, `pnpm build` on main.

## Validation commands

From `nano-tactic-game-board-front/`:

```sh
pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/fire.test.ts
node --test .test-dist/fire.test.js
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

Chrome fixture URLs: `/tests/forest-fire.html`, `/tests/ranged-combat.html`, `/tests/map-combat.html`, `/tests/movement-planning.html`, `/tests/unit-selection.html`, `/tests/isometric.html`, `/tests/missions.html`, `/tests/battle-feedback.html`.

## Follow-up correction: full-cell forest artwork

User clarification (screenshot `../documents/my_request/Capture d’écran 2026-11-07 à 19.52.15.png`): each existing forest cell must show forest across its full footprint. The reduced corner cluster is incorrect. Continue on this plan branch, integrating local `main` commit `bb5ff211d9f12939209151a4aaa7294ee79c96b6`.

Scope: remove the forest-only shrink/offset override in `src/style.css`, reusing the original terrain sprite alignment. Keep opacity-based occupant readability and all terrain/fire rules. Update the saved request, current rules and validation notes; no new artwork, dependencies or gameplay.

- [x] Add a focused coverage check to `tests/forest-fire.html`; observe it fail on empty/occupied forest. Repeat coverage checks for burning cells, responsive layouts and zoom extremes.
- [x] Remove the scale/offset override, inspect actual forest coverage in Google Chrome, and verify the complete fire scenario plus nearest isometric/movement checks.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; integrate latest local main, squash the correction locally and verify resulting main.
