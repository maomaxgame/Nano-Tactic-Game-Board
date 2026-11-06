# Enemy unit tactics implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal:** Rename the four unit roles and implement outcome-aware enemy targeting, role-specific positioning, and mutual support.

**Architecture:** Keep planning beside the existing combat engine in `src/game.ts`. Simulate candidate strikes on independent state using `resolveStrike` and `updateResult`; plan consecutive attacks on one projected board in the existing order. Evaluate reachable movement destinations with the same tactical priorities, then use a shortest-turn path through legal stopping cells when no useful attack position is reachable. Movement scoring also projects earlier allies' next attacks for each candidate position. Preserve live unit identity and relative locked intentions.

**Tech stack:** TypeScript, Vite, pnpm 10.20.0, existing assert-based tests, Google Chrome browser fixtures. No new dependencies.

**Spec:** `../documents/my_request/request_model.md` (the full original request and agreed clarifications).

**Branch:** `maxime_a/2026_11_06/00h44_feature_enemy_unit_tactics`

**Base commit:** `6fa23fb6009c53d320c3131fee4217166a72c7bc`

## Original request and intended behavior

Use the names Pusher (ID 3), Cutter (ID 0), Rifle (ID 1), and Grenade (ID 2). Enemy AI should exploit actual weapon outcomes instead of choosing the first nearby building. All units prioritize immediate enemy victory. Otherwise pushers and cutters prefer drowning, then useful collision damage against obstacles, buildings, or units. Pushers never target a building itself, but can damage it indirectly by pushing a player unit. Rifles account for interception. Grenades maximize total actual blast damage to groups of player units and protected buildings, penalizing friendly fire. Grenades and rifles keep their distance while retaining a useful target in range; cutters reach melee promptly. Enemies support one another, accounting for earlier pushes and eliminations without changing attack order.

## Global constraints

- Work only in the nano-tactic-board-game workspace; use local Git only.
- Preserve IDs, map compatibility, unit stats, player controls, combat mechanics, terrain, mission rules, and movement budget (three steps).
- Preserve announced relative targets, attack-before-movement order, and translated/cancelled intentions after player interference. Never retarget during execution.
- Candidate evaluation must not mutate live game state or spend actions. Reuse combat resolution for damage, pushes, interception, splash, and victory.
- Use stable tie-breaking. No new dependencies, multi-turn search, terrain cover mechanic, or unrelated refactoring.
- Run `pnpm test`, `pnpm lint`, and `pnpm build`; inspect affected behavior and previews in Google Chrome.
- Follow `readme_flow_implement.md`: commit work on this branch, integrate latest local main, squash merge into main after checks, reverify main, retain branch.

## Decisions and assumptions

- The current tree is clean on latest local main. A dedicated branch in the existing workspace is sufficient; no separate worktree is needed.
- Implementation is explicitly requested, so continue after committing this plan without another approval round.
- Inline implementation with one fresh whole-branch review keeps this single-engine change coherent.
- Immediate victory is checked with actual mission resolution, ahead of tactical scoring or friendly-fire penalties. Otherwise friendly casualties/damage reduce attack value; beneficial damage is capped to actual remaining health.
- Preserve building preference as a tie-breaker when role-specific gains do not distinguish candidates. Prefer deterministic row/column order for final ties.
- Enemy intent resolution already supports a grenade landing on an empty cell. Consider such legal range cells for enemy grenade candidates; do not change player attack legality.
- Support means melee engagement with ranged support, avoiding interception and blast harm, and choosing follow-up targets against the projected board. No reordering, global combinatorial search, or multi-turn prediction is needed.

## Review focus

1. A winning collision or blast can outweigh a drowning opportunity or friendly loss: test terminal result on the full simulated board.
2. Bridges, blocked pushes, overkill, and mixed unit/building cells: assert actual effects rather than estimated damage.
3. Earlier attacks move or kill a target/attacker: verify projected targeting, stable initiative, preview/execution equality, and live-state immutability.
4. Ranged movement with nearby threats, interception, obstacles, or no currently reachable target: verify retreat, valid range, and continued progress rather than stalling.
5. Large or irregular maps and isolated targets: preserve legal movement, bounded candidate evaluation, and deterministic waits when no useful action exists.

## Task 1: Rename user-facing units

**Files:** `src/game.ts`, `src/map.ts`, `src/map.test.ts`, `src/interaction.test.ts`, `tests/enemy-hover.html`, and any other direct name consumers found by search.

**Interfaces:** Retain `UNIT_STATS` shape and numeric IDs; change display names and `describeCell` output only.

- [x] Update name expectations and accessible-description tests first. Run `pnpm test` and confirm failures name old unit labels.
- [x] Replace labels consistently with Cutter, Rifle, Grenade, Pusher; preserve stats and IDs.
- [x] Run `pnpm test`; commit `feat: rename unit roles`.

## Task 2: Score actual attack outcomes and coordinate intentions

**Files:** `src/game.ts`, `src/game.test.ts`, `package.json` only if a separate adjacent `src/enemy-ai.test.ts` suite makes tests clearer.

**Interfaces:** Keep `Game`, `EnemyIntent`, `EnemyAction`, `enemyAttackPreviews(game)`, and `enemyTurnActions(game)` compatible. Private target-selection helpers may change; `resolveStrike` remains the single combat implementation.

- [x] Add focused failing real-engine tests: immediate building win over drowning; Pusher victory through collision; drowning for both melee types; bridge/blocked destinations; useful obstacle/building/unit collisions; no building-only Pusher target; rifle interception; grenade mixed clusters, actual damage rather than victim count, empty center, and friendly-fire penalty.
- [x] Confirm the new cases fail because first-goal targeting ignores these outcomes, using `pnpm test` (or compiled targeted suite while iterating).
- [x] Enumerate legal candidates by role and simulate each on independent state. Select immediate enemy wins first; then drowning for melee, useful actual damage with friendly-fire penalties, eliminations, building preference, and stable final ties. Include a useful pure push when no damaging choice exists, but do not choose useless building attacks or harmful shots over waiting.
- [x] Build announced intentions in the original living-unit order against a projected board, applying each chosen strike before evaluating the next attacker. Map each projected attacker back to its live identity; never mutate live health, positions, flags, or objectives during planning.
- [x] Add coordination cases for a pushed target, an earlier elimination, rifle interception by allies, and avoiding excessive grenade friendly fire. Preserve locked-intent tests; update only assertions that depended on deliberately obsolete planning priorities.
- [x] Run `pnpm test`, `pnpm lint`; commit `feat: plan enemy attacks by combat outcome`.

## Task 3: Position units by role and mutual support

**Files:** `src/game.ts`, adjacent AI tests, affected mission/game fixtures.

**Interfaces:** Retain three-step `movementOptions`, `moveUnit`, yielded movement paths, and attack-before-movement phase. Replace `pathToGoal` and the old in-range movement skip with private role-aware destination selection.

- [x] Add failing tests: Pusher pursues a player despite remaining buildings; melee movement creates a water or collision attack; Rifle/Grenade retreat while retaining a useful shot; blocked paths remain legal; out-of-range ranged units advance; Cutter reaches contact through a shortest legal route; allied support is preferred on otherwise equivalent positions; isolated enemies wait deterministically.
- [x] Run targeted tests and confirm failures against the old building-first path and in-range movement skip.
- [x] Score staying and all reachable destinations using the attack selector on projected next-planning state. Clear only projected action flags where necessary. Prefer immediate victory and weapon-specific benefit, then safe ranged distance / shortest melee approach / support without sacrificing useful attacks.
- [x] If no reachable position offers a useful attack, use a terrain-aware shortest-turn path toward a legal useful attack position, with free stopping cells after each three-step movement budget. Ensure occupied allied cells can be traversed but never used as final destinations; exclude building-only Pusher goals.
- [x] Use actual already-moved allies for support and interference checks, maintaining original movement order. Keep position preferences secondary to useful role-specific attacks; never camp indefinitely outside range waiting for support.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; commit `feat: position enemies for ranged and melee support`.

## Task 4: Browser proof, final review, and integration

**Files:** Existing browser fixtures under `tests/`, a focused AI fixture/check page if useful, this plan's completion record.

- [x] Update old browser assertions/fixtures that encoded obsolete targets or deliberate Pusher building attacks, preserving rendering and animation coverage through explicit locked-intent fixtures where necessary.
- [x] Exercise actual gameplay and announced previews in Google Chrome: renamed accessible labels, useful Pusher contact/collision, ranged spacing, coordinated previews, and execution after player interference. Inspect browser errors and attach a screenshot for the visible rename change.
- [x] Run full `pnpm test`, `pnpm lint`, `pnpm build`; record results and remaining limitations here.
- [x] Request a fresh whole-branch review against the spec and review focus. Resolve material findings with focused failing tests before fixes, then rerun required checks.
- [x] Commit final validation/fixture changes. Merge latest local main into the plan branch and rerun required checks.
- **Final integration gate (performed after committing this validation record):** Squash merge into local main with `feat: improve enemy unit tactics`, retain the plan branch, and rerun `pnpm test`, `pnpm lint`, `pnpm build` on resulting main.
- **Final reporting gate:** Report behavior, proof, limitations, branch/plan, and squash SHA. Mark the active goal complete only after the resulting main passes all checks.

## Validation record

- Baseline: `pnpm test` passed on base commit (11 test modules, no failures).
- Implementation: complete; 25 dedicated AI regression scenarios plus the existing suite (12 test modules). All pass with `pnpm test`.
- Static and production checks: `pnpm lint`, `pnpm build`, and `git diff --check` pass.
- Google Chrome, standard motion: `enemy-ai.html` 4 checks, `missions.html` 10, `enemy-hover.html` 8, `map-combat.html` 13, `combat-preview.html` 8, `battle-feedback.html` 10, `unit-sizing.html` 7. Total: 60 checks. Runtime-error checks pass. Screenshot of the tactical fixture inspected during QA.
- Stress verification: 100 generated maps preserve immutable previews, exact ordered strike outcomes, and legal three-step movement paths. A seeded 100x100 scenario took 18 ms to initialize and 73 ms for its enemy turn on this machine (3 actions); these timings are observations, not thresholds.
- Fresh independent review found two Important movement defects. Both were reproduced as failing tests and fixed: destinations now account for earlier allies eliminating a target; fallback routes use free turn-ending cells instead of stopping inside an allied line. Full test/lint/build gates pass after fixes. No outstanding review findings or deferred minors.
- Ruling: historical authored opening tests now verify successful first-round intervention rather than a fixed second-round enemy coordinate/five-round script. Idle play must still lose before survival, through either buildings or squad elimination. Old demonstration sequences may need new player choices because enemies now reposition.
- Browser mission fixtures deliberately hold enemy movement stationary to isolate objective and reinforcement checks. The tactical fixture exercises real movement, attacks, labels, forecasts, and playback; audiovisual Pusher building contact uses an explicit locked intent, which remains a valid case after player interference.
- Limitations: local deterministic coordination within the existing order; no multi-turn tactical search or enemy reordering. Reduced-motion emulation was not rerun; standard playback and narrow-viewport checks pass.
- Final integration evidence: resulting local main commit and its fresh test/lint/build output are reported on completion; no remote operations are required.
