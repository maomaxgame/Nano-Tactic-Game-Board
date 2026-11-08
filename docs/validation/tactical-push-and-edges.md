# Tactical allied pushes and terrain edges — validation

Date: 2026-11-08. Node v26.0.0, pnpm 10.20.0. Google Chrome on macOS.

Plan: `../superpowers/plans/2026-11-08-10h58-feature-tactical_push_and_edges.md`.
Specification: `../superpowers/specs/2026-11-08-tactical-push-and-edges.md`.
Branch: `maxime_a/2026_11_08/10h58_feature_tactical_push_and_edges`.
Base: `9aa59063f573f18a2e8c3a42e7addeba89e15939`.

## Confirmed causes and changes

- Enemy planning propagated a simulated terminal result into later target and movement decisions. Planning now retains an ongoing board after a conditional winning strike, while keeping ordinary nonterminal coordination. Every living enemy can publish a useful alternative and evaluate movement. Announced attacks remain locked; actual match results still stop the action generator immediately.
- Upright forest/mountain atlas frames include baked soil skirts. Their bases were unconstrained at the board boundary. Masks apply only to terrain sprites on the last row/column and their shared corner, following the projected ground edges. Interior artwork and the upper relief remain unchanged; shared containers, units, buildings, health bars and HUD are not clipped.
- Shared target validation now allows Pusher ID 3 to target any allied role on either team. Combat resolution, collisions, water/bridge/fire behavior and action costs are reused. A normal allied click pushes while the Pusher is selected; deselecting first allows selecting that ally. Recipient movement/attack flags remain unchanged.
- Enemy Pushers score real reductions in foreseeable harm to an ally, reject blocked or lethal protection, account for water, bridge, fire, interception and splash, and subtract any lost useful allied shot. Offensive victory/drowning priorities and stable ties remain intact.
- Fresh review found that a second zero-damage push had no damage effect from which to derive victim identity. A separate primary target position now anchors its badge to the currently visible unit, preserving the future landing coordinate.

## Acceptance evidence

| Requirement | Evidence |
| --- | --- |
| Three enemies stay active despite predicted victory | `enemy-ai.test.ts`: three-Cutter regression; Chrome tactical-support scenario checks all three moves, non-null plans and visible readiness markers |
| Planned winner removed or its strike does not win | Legal player drowning of winning actor; legal player shielding of last building; remaining announced strikes execute |
| Legitimate waiting and tactical repositioning | Isolated-enemy regression, no-benefit support regression, existing Rifle/Grenade retreat tests and Chrome enemy-ai playback |
| Stop only after actual match end | Generator regression: actual first strike wins, every subsequent `next()` is inert and terminal state is unchanged |
| Forest/mountain bases at four edges/corners | Mixed and swapped perimeter fixtures, opaque atlas pixel hit tests against board hull, 1200/360px at 50/100/200% map zoom |
| Preserve relief, interior coverage, occupants and flat HUD | Terrain fixture tests retained opaque upper artwork, full-cell interior width, unclipped shared contents, separate health bars, isometric map and flat HUD; existing forest/isometric checks pass |
| Allied pushes for both teams and all roles | Engine table tests, actor costs, recipient flag combinations, forecast purity, no direct damage and rejection by other roles |
| Protective enemy push and updated follow-up | Deterministic water-threat rescue; announced push matches execution and rescued Rifle fires from its displaced position; Chrome playback confirms |
| Water, bridge, collision and fire safety | Both-team engine landing tests; AI rejects unbridged water, 1-HP lethal blocked collisions (unit/building/mountain/edge), and lethal pending burn; recognizes safe bridge |
| Normal click, deselect/select and keyboard | Interaction regressions and Chrome land/water/bridge/collision scenarios; native Chrome clicks independently confirmed a normal allied push, Pusher Used/selected and Rifle 10/10 Ready at destination |
| Sequential forecast target identity | Both-faction zero-damage chain regression, existing damage-origin regression, and rendered allied-chain badge scenario |

## RED/GREEN proof

- AI: three new regressions failed for suppressed movement/plans and missing follow-up damage, then passed after the planning-only correction. Actual-result stop and existing waiting/repositioning tests also pass.
- Allied targets: engine and normal-click interaction tests failed before eligibility changes, then passed using the existing strike engine.
- Enemy protection: rescue and safe-bridge selection failed before defensive scoring, then passed. An existing Rifle regression exposed a marginal rescue that discarded a better allied shot; its lost attack value is now counted without weakening the assertion.
- Terrain: Chrome failed with `opaque 0,11 terrain base spills below board surface at 236,196`; all 12 configurations pass after terrain-only masks. Opaque original overflow samples are exercised, and the allowed geometric tolerance is 0.5 CSS pixel.
- Review correction: `sequential zero-damage pushes keep badges on the current recipient for both factions` failed with `second PUSH badge must identify the recipient still visible at its current origin`, then passed. The rendered browser scenario also passes.

## Commands and browser results

`pnpm test`, `pnpm lint`, and `pnpm build` passed on the implementation branch. The full test command reports 39 TAP entries: 38 passed, 0 failed, 1 existing opt-in audio signal check skipped. Each TypeScript test module also runs its own real-engine assertions.

Focused commands used the existing TypeScript compiler:

```sh
pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/enemy-ai.test.ts src/interaction.test.ts
node --test .test-dist/enemy-ai.test.js .test-dist/interaction.test.js
```

`src/game.test.ts` was also compiled and run for the allied targeting/collision matrix. Full `pnpm test` passed after each product task and again after the review correction.

Started `pnpm test:browser` and opened the actual pages in Google Chrome; inspected their reported results and affected visuals. Starting the server was not treated as a pass.

| Chrome page | Result | Saved output |
| --- | --- | --- |
| `tests/tactical-support.html` | 8 passed, including rendered review regression | [output](tactical-support-browser-checks.txt) |
| `tests/terrain-edges.html` | 12 layout/zoom configurations passed | [output](terrain-edge-browser-checks.txt) |
| `tests/enemy-ai.html` | 4 passed, plus real-engine suite in Chrome | [output](tactical-enemy-ai-browser-checks.txt) |
| `tests/enemy-hover.html` | 8 passed; repeated after review fix | [output](tactical-enemy-hover-browser-checks.txt) |
| `tests/combat-preview.html` | 8 passed; repeated after review fix | [output](tactical-combat-preview-browser-checks.txt) |
| `tests/isometric.html` | 11 passed | [output](tactical-isometric-browser-checks.txt) |
| `tests/forest-fire.html` | 13 passed | [output](tactical-forest-browser-checks.txt) |
| `tests/unit-selection.html` | 9 passed | [output](tactical-selection-browser-checks.txt) |

## Visual evidence

- [Reference board before](../screenshots/tactical-push-and-edges/terrain-before.png)
- [Reference board after](../screenshots/tactical-push-and-edges/terrain-after.png)
- [Failing perimeter fixture before](../screenshots/tactical-push-and-edges/terrain-edge-regression-before.png)
- [Mixed forest/mountain perimeter after](../screenshots/tactical-push-and-edges/terrain-perimeter-after.png)
- [Narrow viewport after, 360px at 200% zoom](../screenshots/tactical-push-and-edges/terrain-narrow-after.png)

## Review decisions and limits

One fresh independent whole-branch reviewer reported no Critical or Minor findings and one Important marker issue, fixed with RED/GREEN proof and full-suite verification. No minor findings were deferred.

- Defensive value subtracts an ally's lost immediate offensive damage. This avoids saving 1 HP while discarding a useful 3-HP shot; it may prefer offense over marginal mitigation.
- Threat evaluation intentionally uses current player firing positions and actual one-strike forecasts. It does not search reachable player positions or complete future turns, so it can miss protection against a player who first moves into range. The plan explicitly bounds this heuristic; no broader AI rewrite was added.
- The opt-in decoded audio signal test was not enabled; audio was outside this task.
- An unrelated untracked `src/assets/music/battle-bgm copy.mp3` appeared during execution and is preserved outside all commits.

## Local integration

The implementation workflow requires integrating latest local main, a local squash into main, and fresh `pnpm test`, `pnpm lint`, and `pnpm build` on the resulting main. The plan branch is retained. Final squash SHA and final gate results are reported in the completion response; no remote Git operation or deployment is part of this task.
