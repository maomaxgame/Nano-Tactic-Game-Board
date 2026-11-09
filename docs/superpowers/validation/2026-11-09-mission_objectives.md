# Mission objectives verification

Branch: `maxime_a/2026_11_09/19h46_feature_mission_objectives`.
Base: `634457e68fd5291ae47f3af889f4598baa1836c3`.
Gameplay and review corrections: through `a223f4b`.

## Requirement coverage

| Requirement | Evidence |
| --- | --- |
| Seven carousel choices, five objective categories, both defense modes | `src/objectives.test.ts`; Google Chrome `tests/objectives.html`: all seven choices initialize their actual mission, HUD, deployment and sprites |
| Designated buildings: 10 PV, one logical tile, larger artwork | Engine target/result tests; actual Chrome hover confirms 10/10; map markers and enlarged existing sprite inspected |
| Timed defense: 15 completed rounds or current-enemy elimination; 1–3 ordinary random reinforcements every 5 rounds | Engine tests cover deadline, announcement on 4/arrival on 5/next wave on 10, cancellation on victory and terminal immutability; existing mission browser checks cover occupied arrivals and round completion |
| Unlimited defense: elimination without reinforcements or deadline | Both variants tested past the former deadline; original unlimited-mission browser scenario passes |
| Civilians: random 1–3, 5 PV, movement 1, phase-two Pusher attack, partial losses allowed | Setup, direct movement/push, partial/all-loss and HUD tests; native civilian sprite inspected in desktop/mobile flows |
| Three mini-boss variants: 10 PV, movement 3, only their own attack | Stats/weapon tests; real melee 5, blocked cardinal rifle 4, grenade range 5 and Manhattan radius 2 (center 3/others 2); forecast matches execution and cannot mutate collateral victims |
| Boss with 4–7 ordinary guards, proximity/following, fragile targets and water safety | Generation/formation/priority/path tests, including equal-health distance tie and safe-frontier approach when a river blocks attack access |
| Building destruction succeeds independently of surviving enemies | Real attack and result tests; target excluded from friendly building-loss bonus and deliberate enemy targeting |
| Escort: adjacent soldier dialogue costs an action, automatic one-cell move before enemies, visible intent | Engine dialogue/action/undo/manual-control/order/forecast tests; actual Chrome deployment, opening, dialogue and projected intent |
| Escort waits/replans if blocked; fails on escort death or all soldiers dead, before and after dialogue; live extraction wins | Engine tests cover each result, blocked extraction, cancellation and terminal freeze; no generic enemy-elimination shortcut |
| Coherent artwork and animation, maximum four drawn frames per animation | Four complete retained source chains in `docs/artwork/objectives/`; two drawn frames each for idle/attack/hurt; Chrome pixel QA passes four identities/24 poses, transparency, margins and feet; state-specific anchors tested |
| Isometric map, flat HUD, all existing controls and accessibility | Full Chrome regression; objective keyboard/focus and 360px mobile checks; actual board silhouettes inspected for Cutter, Rifle, Grenade and civilian/escort |

Generation smoke tests exercise 84 actual seeded missions, preserve the input map and all five deployment soldiers. A separate smoke check covers all three boss variants on the supported 100×100 maximum map.

## Branch checks

- Baseline: `pnpm test` passed 42 Node entries, one optional audio signal check skipped; lint/build passed.
- After implementation and review fixes: `pnpm test` passed 43 Node entries, one optional audio signal check skipped, zero failures. `pnpm lint` and `pnpm build` exited 0.
- Two review regressions failed before their fixes and passed afterward. Seven affected compiled engine test modules passed; the full suite was rerun after the fixes.
- `git diff --check` passed. Latest local main remained at the recorded base; `git merge main` reported already up to date.

## Google Chrome evidence

Run `pnpm test:browser`, then open the reports in Google Chrome:

- `/tests/browser-checks.html`: **PASS — 23/23 browser scenarios (normal motion)** before the review corrections.
- After those corrections, `/tests/browser-checks.html?hud` with actual DevTools CSS reduced-motion emulation: **PASS — 8/8 browser scenarios (reduced motion)**. This includes objectives, HUD, tactical flow/readability, fire, missions, deployment and selection.
- Post-fix `/tests/enemy-ai.html`: **PASS — 4 enemy tactics browser checks**, including the imported real-engine tactics regressions.
- Final `/tests/objectives.html` after closing DevTools: **PASS — 12 contrôles des objectifs (mouvement normal)**. The objective fixture uses the native motion preference; it does not replace `matchMedia` with a forced value.
- `/docs/artwork/objectives/preview.html`: **PASS — 4 personnages, 24 poses, alpha, marges et pieds vérifiés**.

Desktop carousel, generated Grenade mission, Rifle boss with six guards, art contact sheets and mobile escort/carousel captures were emitted and inspected through native Chrome computer use. Captures remain in the conversation; the reproducible pages and artwork sources remain in this repository. Browser extension control was unavailable; native Google Chrome control was used.

## Rules retained

- Guard proximity: Manhattan distance 3, following the boss; fragile priority: lowest current HP, then closest distance.
- Boss movement never uses a tile bordering unbridged water. If that prevents a complete attack route, the boss approaches the closest reachable safe frontier and waits there for the player to approach. A one-tile bridge bordered by water remains unsafe.
- Reinforcement placement, one-turn announcements, cancellation on occupancy and allied blocking damage reuse existing rules; ordinary pools remain IDs 0–4.
- Failures take priority over victory in the same resolution; completed-round victory occurs before preparation of the next reinforcement wave.
- Extraction uses an existing-style projected tactical overlay; buildings reuse existing artwork with a larger visual footprint. Neither changes logical tile occupation.

## Integration receipt

Local squash integration and the required checks on resulting `main` are the final delivery gate. The final response records that commit and the observed results. Keep the plan branch; perform no remote push or deployment.

The optional decoded audio-signal check was not enabled. Asset/engine audio checks passed. No gameplay or review item is deferred.
