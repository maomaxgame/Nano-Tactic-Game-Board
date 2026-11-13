# Final BOSS validation

Plan: [final BOSS](../superpowers/plans/2026-11-13-12h02-feature-final_boss.md). Binding request: [snapshot](../superpowers/specs/2026-11-13-final_boss.md).

## Implementation and scope

The campaign offers only BOSS after twenty completed fights. The new final enemy has 50 HP, movement 3, the three existing mini-boss weapons and exactly three distinct mini-boss guards. The existing enemy intent/forecast system selects and announces its weapon. Final victory persists as a terminal campaign state, including when no player survives the event that kills the BOSS.

The arena announces 1–3 fixed cells on rounds 1/3/5 and destroys them on 2/4/6. Selection peels the outermost remaining terrain ring, excluding water, bridges and empty/destroyed cells. These permanent exclusions cannot stop inward progress. Standing units are lost; pushes into existing void are blocked and deal 1 HP. Only the final BOSS survives river pushes.

The original human commander artwork follows the required concept → reference → isometric base → six-pose animation chain. All sources, prompts, pivots and decoded-alpha evidence are retained in [artwork documentation](../artwork/final-boss/README.md). The HUD remains flat and the board remains 2D isometric.

No dependency, unrelated feature, extra enemy wave or new BOSS reward was added. Existing valid save version 3 and its combat counter are retained; previously retired save versions keep their existing handling.

## Automated evidence

Baseline: `pnpm test` reported 50 passing test-file/script groups, one optional audio signal test skipped, zero failures. `pnpm lint` and `pnpm build` passed.

After implementation and the independent review corrections: `pnpm test` reports 51 passing groups, one optional audio signal test skipped, zero failures. `pnpm lint`, `pnpm build` and `git diff --check` pass.

New engine tests contain 17 focused scenarios. They first exposed missing BOSS behavior, then a simultaneous poison-result ordering defect. Existing difficulty and instruction tests remain enforced: the mini-boss assertion still checks all three original identities, and the BOSS description avoids comma-separated numbers resembling grid coordinates.

| Requirement | Evidence |
| --- | --- |
| Count wins/losses once; save/reload; reset | `src/player-progress.test.ts`, existing mission attempt IDs and added BOSS cases |
| 19→20 and sole BOSS offer; never random before threshold | `src/world-map.test.ts`, `src/player-progress.test.ts`, `tests/world-map-progression.html` |
| Twenty circles, connected segments, skull, clamped text | `tests/boss-campaign.html`: counts 0/12/20/99 and four supported viewports |
| All world controls, wallet, services and information retained without vertical page scroll | `tests/world-map-viewport.html`, `tests/boss-campaign.html`, existing world fixtures |
| Exact enemy identities, fixed difficulty, 50 HP | `src/boss.test.ts`, actual Test picker and atlas checks in `tests/boss.html` |
| Existing Cutter/Rifle/Grenade rules and intelligent choice | `src/boss.test.ts`: exact effect comparison and three AI choices; three actual attack playbacks in `tests/boss.html` |
| Warnings and waves on exact rounds 1–6 | `src/boss.test.ts`, including deployment/opening delay; projected markers in `tests/boss.html` |
| Selection quantity/uniqueness/exclusions/barriers/scarce or zero cells | `src/boss.test.ts` |
| Void movement/deployment blocked, 1 HP push collision, river escape | `src/boss.test.ts` and unchanged existing game/deployment regressions |
| All wave losses resolved together; BOSS victory wins regardless of iteration order | `src/boss.test.ts`: reversed collapse coordinates, grenade, poison and fire |
| BOSS danger avoidance and no illegal escape | `src/boss.test.ts`: safe exit, trapped case and inaccessible-player pocket |
| Retry with reserves; terminal loss without reserves | `src/player-progress.test.ts`; existing campaign and clinic regressions |
| Terminal victory survives reload with or without survivors | `src/player-progress.test.ts`; terminal menu/result integration in `src/main.ts` |
| Test combat never writes saved campaign | `src/player-progress.test.ts` and byte-identical storage after actual BOSS Test win/loss in `tests/boss.html` |
| Distinct artwork, stable pivot, <=4 drawn frames/state | Artwork decoded-pixel audit, Chrome artwork preview, `src/unit-animation.test.ts` |
| Real idle/attack/hurt playback, return to idle, cancellation, reduced motion | `src/unit-animation.test.ts`, `src/combat-animation.test.ts`, actual `tests/boss.html` playback checks |

Exact logs are retained in workspace `documents/validation/final-boss-*.log`, outside the frontend Git repository. Focused review corrections: `final-boss-review-red.log` and `final-boss-review-green.log`.

## Independent review

Fresh read-only review of base `2cc61b68ee2e3046ae725d55362776d7836fd3c5` through implementation commit `7ad2037f7b2d5643c9afa8e7d2fde0e5ab620670` found three important gameplay defects. Each was independently reproduced by a new regression before correction:

1. A threatened BOSS with inaccessible players stayed still when every safe exit increased target distance. The final movement fallback now uses a legal safe destination even without an attacking or approaching route. An additional RED→GREEN case ensures a one-HP BOSS avoids lethal fire when another exit is safe.
2. The engine permitted a grenade centered on destroyed terrain, while the UI rejected the click. Attack processing now precedes the movement/inspection restriction; void movement remains blocked.
3. Collapsed mountains retained invisible projectile collision. Collapse now removes the terrain itself, also preventing destroyed forests from reigniting.

All three new regressions failed before the fixes and passed afterward. Other objectives retain their existing result and status-effect ordering. The reviewer left no minor findings deferred; full suite and Chrome inspection are handled by the root implementer.

## Google Chrome observations

The fixture server was started with `pnpm test:browser` at `http://127.0.0.1:5174`. Initial sandbox bind denial was resolved by the authorized execution permission flow. Server startup itself is not counted as a passed scenario.

Observed through native Google Chrome UI:

- Artwork preview: `PASS — BOSS : 6 poses, alpha runtime, marges et pivot vérifiés`.
- `tests/boss-campaign.html`: PASS, 3 groups; 0/12/20/99 combats at 1280×720, 1024×600, 640×360 and 320×480.
- `tests/world-map-viewport.html`: PASS, 3 groups.
- `tests/world-map-progression.html`: PASS, 5 groups, including real 19→20 victory/loss transitions, reload/once-only resolution, region launches, services and reset.
- `tests/boss.html`: `PASS — BOSS : accès, escorte, trois attaques, animation, arène, résultats et isolation`, 5 groups. This includes real hurt→idle playback, cancellation during attack travel, collapse without a fake projectile/drowning effect and unchanged saved campaign bytes after both results.

The new BOSS fixture initially used an unbounded placement loop that could swap an occupied cell repeatedly. It now places into empty cells for a bounded count, asserts progress and yields between placements; failure reaches its storage-restoring `finally` block.

The full browser regression runner includes both new BOSS fixtures. Final native Chrome result on stable sources: **PASS — 38/38 browser scenarios (normal motion)**. This includes the original tactical, enemy-AI, range, fire, deployment, accessibility and mission scenarios. The BOSS standalone scenario also passed all five groups under DevTools `prefers-reduced-motion: reduce`; the rendering setting was restored to `No emulation` afterward.

During regression verification, existing browser fixtures needed three corrections without weakening behavior assertions: economy/card tests retain all original 21 combinations and add the fixed-difficulty BOSS; authored tactical fixtures isolate campaign storage instead of inheriting an existing active mission; and the enemy-hover/support fixtures restore a simulated terminal state or await movement completion before their next action. Only one auto-running test tab remained open for the final pass to prevent shared-storage interference. World-map fixtures also restore their prior campaign in `finally`.

## Final gates

- [x] Full `pnpm test` after review fixes: 51 passed, one optional skip, zero failures.
- [x] `pnpm lint`, `pnpm build` and `git diff --check` after review fixes.
- [x] Full Google Chrome regression runner on stable final sources: 38/38 passed.
- [x] BOSS reduced-motion inspection in Google Chrome: five groups passed with real media emulation.
- [x] Local main integration and post-squash test/lint/build: 51 passed, one existing optional audio skip, zero failures; lint, build and diff checks passed. The resulting main tree matches the plan branch. Only this verification record and the plan status were updated after that run; product sources, assets, tests and configuration are unchanged.

Final native Chrome inspection of the integrated version also showed the ivory-armored BOSS beside all three coral mini-bosses on the actual isometric board, with the flat HUD, 50/50 HP, attack identity and first collapse warning intact. Screenshots were displayed through CUA; no screenshot file was saved.

No physical touch device was used. Existing touch behavior remains covered by project browser fixtures; the optional decoded audio signal test is disabled by its existing environment gate.
