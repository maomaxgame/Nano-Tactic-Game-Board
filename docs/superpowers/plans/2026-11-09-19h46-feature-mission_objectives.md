# Mission objectives implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Keep work in this workspace and on the recorded branch. The user explicitly requested both planning and implementation.

**Goal:** Deliver all five requested mission objectives, the objective-card carousel, civilian and mini-boss gameplay/artwork, automatic escort intentions, and verified integration into local main.

**Architecture:** Extend the existing game state, mission resolution and combat generator. Keep legacy createGame/createScenario calls compatible for existing scenarios; add an explicit mission choice for the actual game UI. Reuse enemy AI, reinforcement announcements, collision handling, Manhattan blast geometry and action playback.

**Tech Stack:** TypeScript, Vite, existing DOM/CSS renderer, pnpm 10.20.0, Node ^20.19.0 or >=22.12.0; no new runtime dependency.

**Spec:** `../documents/my_request/request_model.md`, with the user's clarifications in the conversation; workflow: `../readme_flow_plan.md`, `../readme_flow_implement.md`, `../readme_flow_artwork.md`.

**Branch:** `maxime_a/2026_11_09/19h46_feature_mission_objectives`

**Base commit:** `634457e68fd5291ae47f3af889f4598baa1836c3`

## Global constraints

- Use local Git only; preserve unrelated work. The checkout was clean on local main; this branch stays in the requested workspace, without an additional worktree.
- Implement five objective categories, including both defense modes, without removing existing controls, settings, feedback or accessibility.
- Keep the map 2D isometric and the HUD screen-aligned. Buildings remain on one logical tile even when visually larger.
- Artwork chain: 2D artwork → 2D reference model → isometric base → coherent animation. Maximum 4 drawn frames per animation; retain sources and prompts.
- Use Google Chrome for browser verification. Starting the fixture server alone is not a passing test.
- No remote push or deployment. After acceptance, integrate latest local main, squash locally, retain the plan branch and verify main.

## Request and acceptance

- Objective carousel at the beginning of a match, with seven selectable mission choices: timed/unlimited building defense, timed/unlimited civilian defense, mini-boss, building destruction and escort.
- Building defense: one designated building, 10 PV, enlarged visual; destruction loses. Timed: survive 15 completed rounds or eliminate current enemies; waves of 1–3 random ordinary enemies every 5 turns. Unlimited: eliminate enemies, no reinforcements.
- Civilian defense: random 1–3 civilians, 5 PV each, controlled like allies; phase 1 move one tile, phase 2 push like Pusher. Partial losses allowed; all dead loses. Same defense modes as above.
- Mini-boss: random Cutter/Rifle/Grenade variant, 10 PV and movement 3. Only associated attack: melee 5 damage; rifle 4 damage following the current blocking line; grenade range 5, Manhattan radius 2, center 3 damage and all other affected tiles 2. Distinct artwork/animations; 4–7 random ordinary guards stay close and follow the boss. Boss pursues player units, prioritizes fragile units and never moves through or onto tiles adjacent to unbridged water.
- Building destruction: one designated target, 10 PV, enlarged visual; destroying it wins regardless of surviving enemies. Do not count its loss as loss of a friendly protected building or secondary objective.
- Escort: allied civil-escorte, 5 PV, movement 1, activated by adjacent dialogue costing the speaking unit one action. Show next move, execute before enemy actions, lose on target death and win on live extraction. Do not grant premature generic enemy-elimination victory.
- Terminal results are immutable, announced waves cancel on termination, objective progress and unit/target health remain accessible.

## Existing rules and open decisions

- Existing reinforcement placement/announcement/block behavior in game.ts: random free walkable tile, no live building; announce one turn early; allied occupation cancels that spawn with 2 damage, other occupation cancels without damage. Reuse it and restrict random types to the original five combat units.
- Existing ordering: check failure before victory, resolve attacks/movement then completed-round victory before preparing next-turn reinforcements. Reuse it; no wave after terminal victory at round 15.
- Existing rifle blocking: first unit, live building, mountain or map edge. Existing grenade geometry is Manhattan; radius 2 gives at most 13 tiles.
- Escort route: breadth-first search over legal free walkable cells toward extraction, one step per turn. If blocked, wait and recalculate next turn; no teleport or forced displacement.
- User confirmed: 4–7 random ordinary guards remain close to protect the boss, who advances toward fragile player units and avoids water edges. Integration choice: guard proximity is Manhattan radius 3, matching the boss's movement; outlying guards return toward that perimeter, and movement is resolved boss-first so guards follow its actual destination. Fragile priority uses lowest remaining health, then distance; no new difficulty controls.
- User confirmed: losing all player soldiers OR losing the escort is defeat before or after dialogue. A surviving escort cannot continue alone.

## Baseline and affected surfaces

- Baseline `pnpm test`: exit 0, 42 passed / 1 optional signal-audio test skipped among 43 Node test entries; TypeScript scenario modules also passed (full log `.baseline-test.log`).
- Baseline `pnpm lint` and `pnpm build`: exit 0.
- Engine/types/generation: `src/map.ts`, `src/game.ts`; callers in `src/interaction.ts`, `src/main.ts`, `src/combat-animation.ts`, `src/unit-animation.ts`.
- New mission choice metadata: `src/objectives.ts`; focused behavior tests: `src/objectives.test.ts` added to `package.json` test compilation.
- Rendering: `src/main.ts`, `src/style.css`, new assets in `src/assets/`; source stages in `docs/artwork/objectives/`, index in `docs/artwork-prompts.md`.
- Fixtures and browser evidence: `tests/browser-server.mjs`, `tests/fixture.html`, new `tests/objectives.html`, existing missions/deployment/tactical-flow/ranged-combat/combat-preview/isometric/unit-arrivals/audio/HUD scenarios.

## Review focus

- New unit IDs must never enter ordinary reinforcement pools or break atlas indexing, attack classification or medic healing maxima.
- A destroyed/poisoned/pushed objective must retain correct identity and trigger terminal evaluation once, including simultaneous effects.
- Boss grenade previews and AI simulations must clone every affected tile and never mutate real units, buildings, fire or mission target references.
- Deployment and manual actions must leave the automatic escort fixed and uncontrollable while allowing direct civilian control after deployment.
- Escort intent and executed movement must agree; blocked/occupied extraction, restart, opening phase and reduced-motion playback must not desynchronize the board or enemy forecast.

### Task 1: Mission state, targets and defense modes

**Files:** `src/objectives.ts`, `src/map.ts`, `src/game.ts`, `src/objectives.test.ts`, `package.json`.

**Interfaces:** Export static mission-choice metadata and `ObjectiveID`; add optional fourth `objective` argument to `createGame(map, random, deployment, objective)` while preserving three-argument behavior. Extend mission with objective identity, designated targets, extraction and escort activation. Keep existing map generator terrain connectivity and squad composition.

- [x] Write focused failing tests using existing createGame runtime call for timed 15-round defense, designated 10-PV building, unlimited/no waves, random 1–3 protected civilians, partial versus total loss, fixed 5-turn reinforcement schedule and terminal immutability.
- [x] Run focused compiled test; confirm failures are missing behavior.
- [x] Add mission metadata/setup and result rules, deployment exceptions for objective civilians/escort, and fixed wave schedule for chosen timed defense. Keep ordinary type pool 0–4.
- [x] Verify targeted module plus existing mission, scenario and deployment tests; commit.

### Task 2: Special unit attacks and boss missions

**Files:** `src/game.ts`, `src/map.ts`, `src/combat-animation.ts`, `src/interaction.ts`, `src/objectives.test.ts`.

**Interfaces:** Append civilian, escort and three boss IDs without renumbering existing units. Export a shared attack-kind lookup for combat/AI/playback. Boss mission tracks the actual unit identity through movement/pushes. Target building is excluded from friendly loss accounting.

- [x] Write failing tests for civilian two phases/Pusher behavior, one attack per boss variant, rifle obstacles, radius-2 grenade central/outer damage and forecast purity, boss/target victory with living guards, no early enemy-elimination victory for target missions.
- [x] Run tests and observe expected failures.
- [x] Implement exact stats and attack classifications at every caller; extend AI blast clones to the full radius and preserve ordinary fire/collision/status effects.
- [x] Test and implement 4–7 guards following/protecting the boss, fragile-target priority, boss-first movement and complete avoidance of water-adjacent movement paths.
- [x] Verify focused tests plus existing game/enemy-ai/tactical-flow/fire/secondary/combat-animation tests; commit.

### Task 3: Dialogue, escort intent and ordered movement

**Files:** `src/game.ts`, `src/interaction.ts`, `src/objectives.test.ts`.

**Interfaces:** Export dialogue availability/action and an escort next-movement preview. Reuse normal action consumption and return existing movement actions from enemyTurnActions before enemy attacks.

- [x] Write failing tests for adjacency/action use, no direct escort control, one-cell automatic movement, announced destination versus execution, movement before enemies, blocking/replanning, death/extraction and last-soldier loss before/after activation.
- [x] Observe failures, then implement pathfinding and generator integration, preserving opening and poison/fire ordering.
- [x] Verify focused tests plus deployment, interaction and tactical-flow modules; commit.

### Task 4: Coherent civilian and boss artwork

**Files:** `docs/artwork/objectives/`, `docs/artwork-prompts.md`, `src/assets/`, `src/unit-animation.ts`.

**Interfaces:** New atlas rows or separate sheets provide six square cells per identity: idle A/B, attack A/B, hurt A/B. Civilian art is shared by the escort with contextual objective marking. Bosses render larger but stay on one tile. Existing building sprites are enlarged rather than replaced.

- [x] Create and inspect original concept, reference model, then isometric base for civilian and each boss using actual prior image references.
- [x] Derive two real drawn poses per idle/attack/hurt animation; retain prompts/sources; normalize crops and fixed pivots without redesigning the artwork.
- [x] Inspect contact sheets and playback at board scale; record alpha bounds and baseline geometry, update sprite metadata and preloading.
- [x] Reuse existing projected tactical-overlay conventions for the extraction zone; it is a tile-bound mission marker, without a new physical map-object sprite.
- [x] Verify animation tests and frame/alpha geometry; commit assets and documentation.

### Task 5: Carousel, HUD and map interaction

**Files:** `src/main.ts`, `src/style.css`, `src/interaction.ts`, `tests/browser-server.mjs`, `tests/fixture.html`, `tests/objectives.html`.

**Interfaces:** All start/restart/new-match/map-size paths pass the selected objective into actual createGame. Fixture forwarding retains compatibility and exposes objective choice deterministically. Mission text/progress describes targets, civils, escort and wave modes.

- [x] Add browser assertions for the real objective carousel, keyboard selection/focus, all mission choices and restart/settings preservation; observe failures.
- [x] Implement accessible flat carousel cards and required objective/mode selection, objective health and progress, map target/extraction markers, visible escort next-step intent and dialogue feedback.
- [x] Extend roster/sprite/attack UI for special units; label escort movement as allied and keep it out of direct-control and automatic-end-turn action checks. Preserve all previous settings and input paths.
- [x] Validate actual Chrome fixture reports and desktop/mobile visuals, including reduced motion, cancellation/restart and new sprite anchors. Commit.

### Task 6: Complete verification, review and local integration

**Files:** tests, validation notes and this plan's execution ledger; corrective code only for observed failures.

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; all required tests pass, optional audio signal skip disclosed.
- [x] Run `pnpm test:browser` and read the actual Google Chrome reports: full normal suite 23/23, reduced-motion subset 8/8, post-fix enemy AI 4 checks and objective scenario 12 checks. Inspect desktop/mobile captures retained in the conversation.
- [x] Request one fresh whole-branch review against spec/plan/review focus. Both Important boss-AI findings fixed with RED→GREEN tests; focused regressions and full suite pass. No deferred findings.

**Integration follow-through:** latest local main is unchanged at the recorded base; `git merge main` reports already up to date. Squash locally per implementation workflow, retain this branch, then rerun all required checks on resulting main. The final delivery records the squash SHA and main verification receipt. Goal completion remains gated on that final audit.

Branch evidence and requirement mapping: `docs/superpowers/validation/2026-11-09-mission_objectives.md`.

## Validation commands

- Focused TypeScript compile: `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/objectives.test.ts`; run `node .test-dist/objectives.test.js`.
- Regression suite: `pnpm test`.
- Static checks: `pnpm lint` and `pnpm build`.
- Browser fixture server: `pnpm test:browser`; Google Chrome at `http://127.0.0.1:5174/tests/objectives.html` and affected existing fixture pages.
- No deployment or remote operations.
