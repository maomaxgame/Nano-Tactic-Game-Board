# Tactical turn flow verification

Request: `documents/my_request/request_model.md`, snapshotted in [the spec](../superpowers/specs/2026-11-08-20h48-feature-tactical_turn_flow.md).

Plan branch: `maxime_a/2026_11_08/20h48_feature_tactical_turn_flow`.

Base: `944cccab5d4ee57b7e48583126a6c8f22de475c6`.

## Scope and evidence

| Requirement | Implementation | Verification |
| --- | --- | --- |
| Grenadier can aim at empty ground and terrain in range | Shared target legality and blast/fire resolution; Viser, Shift-click and A support explicit aim while ordinary clicks still move | `src/tactical-flow.test.ts`, `tests/tactical-flow.html`, ranged-combat and forest-fire browser scenarios |
| Friendly roster and selected card with separate movement/action status | Flat left roster and lower-left card, existing sprites, HP, text plus icons; render from actual displayed units | Tactical-flow covers selection/deselection, adjacent allied selection without a push, move, undo, attack, keyboard/touch-compatible aim, turn and restart; existing movement/selection checks retained |
| Protected collision blocker relative to pushing camp; same-team victims both lose 1 HP | Shared strike resolution used by real combat, forecasts and AI | Mirrored engine collision tests, combat-preview and tactical-support browser checks; secondary-objective tests retain actual-damage behavior |
| Shared new HP and movement for both camps and reinforcements | Shared `UNIT_STATS`, role movement budgets, existing reinforcement constructor uses the same HP definitions | Engine constructs both camps at 5/7/6/10 HP and checks exact 5/3/2/4-cell budgets; mission scenarios exercise actual reinforcement arrival and blocking |
| Cardinal Rifle ray to first unit/building/mountain or board edge | One impact resolver for player attacks, AI and previews; first hit stops even when lethal; forests transparent | Engine tests diagonal rejection, all blocker classes, empty direction, lethal no-penetration, allied/building aim and immutable forecasts; ranged-combat and combat-preview browser checks |
| Enemy arrival, free left-zone placement, Commencer, enemy opening, player turn 1 | Explicit deployment/opening/battle phase; valid repositioning spends no combat action; full opening does not advance round/wave/fire clocks | Engine tests legal/invalid placement, combat/undo locks, replanning after every placement, opening attack/movement/terminal state and clocks; tactical-flow and unit-arrivals browser checks |
| Preserve isometric map, flat HUD, settings, feedback, keyboard and responsive layouts | Projection and existing artwork unchanged; existing playback/cancellation and controls reused | Projection, movement, terrain, selection, sizing, combat and mission browser scenarios; actual app startup inspected in Google Chrome; selected/deployment panels inspected at 900×800 and 360×568 |

## Baseline and automated checks

- Before implementation: `pnpm test` passed 38 of 39 reported tests, with one existing optional decoded-audio signal test skipped; lint and build passed.
- New engine tests were observed failing before implementation: seven behavior groups failed on the old rules; eight groups pass after implementation and added edge coverage.
- Deployment forecast regression was observed failing, then passed after replanning on reposition.
- Chrome regressions were observed failing before correction: missing roster, invalid-placement feedback, short-mobile panel overlap, roster-triggered allied push, Escape on the aim control and stale placement marker.
- Pre-merge `pnpm test`: 40 reported tests, 39 passed, 0 failed, 1 existing optional skip. `pnpm lint`, `pnpm build` and `git diff --check` pass.
- Commands run from `nano-tactic-game-board-front/`. Full test command includes deployment-script integration tests and takes approximately 80–90 seconds.

## Google Chrome checks

The fixture server was started with `pnpm test:browser` on `127.0.0.1:5174`. This was followed by actual scenario execution and reading final results in Google Chrome.

Normal-motion batch: **PASS — 17/17 browser scenarios**. Individual results: tactical-flow 7, unit-selection 9, unit-arrivals 8, movement-planning 10, isometric 11, unit-facing 3, bridge-exits 16, unit-sizing 8, map-combat 13, combat-preview 8, enemy-hover 8, ranged-combat 7, forest-fire 13, enemy-ai 4, tactical-support 8, terrain-edges 12 and missions 10 checks.

Real-audio `/tests/battle-feedback.html`: **PASS — 10 battle feedback checks**, including native MP3 decoding/playback and unavailable-audio fallback. With Chrome Rendering set to `prefers-reduced-motion: reduce` and the preference settled before reloading, `/tests/unit-arrivals.html?reduced` passed **7 checks (reduced motion)** and `/tests/tactical-flow.html?reduced` passed **7 groups**. An initial run during the preference transition was discarded because it started with normal-motion expectations; the settled reduced-motion runs passed.

The shared runner `/tests/browser-checks.html` covers 17 scenarios: tactical-flow, unit-selection, unit-arrivals, movement-planning, isometric, unit-facing, bridge-exits, unit-sizing, map-combat, combat-preview, enemy-hover, ranged-combat, forest-fire, enemy-ai, tactical-support, terrain-edges and missions.

The tactical-flow scenario includes seven behavior groups, with 360px bounds and 360×568 panel non-overlap checks. The desktop/short-mobile preview was also inspected visually; captures are shown in the working session. The roster remains scrollable when a short viewport cannot display every entry simultaneously.

## Review and fixture decisions

- A fresh whole-branch review found two actionable UI issues: roster activation could push an adjacent ally, and Escape could not cancel aim while focus stayed on Viser. Both were reproduced by browser tests and corrected; the short-height layout concern was also confirmed and corrected.
- Combat fixture battles start directly in battle to isolate their original behaviors. The dedicated tactical-flow fixture and production entry point explicitly use real deployment.
- Historical engine fixtures author their own HP to keep unrelated damage assertions; new balance tests construct actual shared HP and movement values. Browser fixtures use valid HP/type combinations and cardinal shot positions. No behavior assertions were removed or disabled.
- The initial enemy phase is additional to the playable survival rounds; it does not spend player turn 1 or advance reinforcement/fire clocks.
- No dependencies, new map artwork, top-down mode, network publication or remote Git operation were added.

## Limits

Touch input is exercised through browser PointerEvents; no physical touchscreen or external screen reader was used. The pre-existing optional decoded-audio signal analysis is outside the default suite.

Local integration follows the implementation workflow: merge the latest local main into the feature branch, squash merge locally into main, then rerun `pnpm test`, `pnpm lint` and `pnpm build` on the resulting main. The resulting commit SHA and main verification are reported in the final task response; no remote publication is part of this task.
