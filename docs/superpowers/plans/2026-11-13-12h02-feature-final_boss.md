# Final BOSS Implementation Plan

> **For agentic workers:** Use the applicable Superpowers execution workflow, TDD and independent final review. Complete the requested implementation without another approval round: the user explicitly requested both planning and implementation after resolving the gameplay questions.

**Goal:** Implement every requirement in the final BOSS request, including campaign progression, test access, arena collapse, original artwork and final victory.

**Branch:** `maxime_a/2026_11_13/12h02_feature_final_boss`

**Base commit:** `2cc61b68ee2e3046ae725d55362776d7836fd3c5`

**Spec:** `docs/superpowers/specs/2026-11-13-final_boss.md`, exact snapshot of workspace `documents/my_request/request_model.md`.

**Architecture:** Extend the existing game state and objective union with `boss`, unit ID `10`, optional destroyed-cell state and an announced arena wave. Reuse mini-boss attacks through the existing strike/forecast system and retain the engine's telegraphed enemy turn model. Reuse `PlayerProgress.completedCombats`, world mission generation, flat UI and sprite playback.

**Tech stack:** TypeScript, Vite, existing CSS/SVG renderer, pnpm 10.20.0, Google Chrome. No new dependency.

## Constraints and decisions

- Work only inside the nano-tactic-board-game workspace. The frontend checkout is clean; use the dedicated branch in place, as the project workflow requires isolation only when necessary.
- Keep all existing controls, feedback, accessibility, service behavior, mission types and save data. The playable board always remains 2D isometric; HUD remains flat.
- Add one BOSS objective, excluded from normal random selection; expose it in test selection. After 20 resolved campaign fights, offer exactly one BOSS mission.
- One logical tile for the BOSS, 50 HP, movement 3, one selected existing mini-boss attack per activation. Escort comprises exactly the three existing mini-boss identities at their normal base stats (10 HP each); no unrequested reinforcements.
- Warnings on full rounds 1/3/5; destruction on 2/4/6. Draw 1–3 once per wave, cap to eligible cells and retain selected coordinates until destruction.
- Peel the outermost remaining rectangular terrain ring, ignoring rivers, bridges and empty/destroyed cells when selecting the next ring. This preserves inward progression without letting an interior river expose the whole arena center.
- A push into destroyed terrain is blocked and deals the existing 1 HP collision damage. A unit on terrain when it collapses is lost. The BOSS survives river pushes and can leave normally, but receives no immunity to collapse.
- Resolve each collapse wave as one event. BOSS death always wins, even with no player survivors; preserve other objectives' result priority.
- Reuse the existing completed-combat save field. Preserve valid current saves, normal retry behavior and existing migrations; add an explicit won campaign state. New campaigns start at zero. BOSS practice fights never write to campaign storage, including indirect service-progress paths.
- New attempts start with a new arena and full enemy roster, as existing mission generation does. No cross-attempt enemy damage persistence.
- Preserve the original artwork chain: concept → neutral 2D model → isometric base → idle/attack/hurt sheet (2 drawn poses per state) → Chrome playback inspection. Distinct silhouette from all three mini-bosses, matching the game's human characters.
- No unresolved product question blocks execution. Technical rulings and deviations must be recorded below.

## Review focus

- Save/reload and repeated result rendering must never double-count fights or resurrect a won/lost campaign.
- A simultaneous last-player/BOSS death must win regardless of iteration order, including area attacks and collapse.
- Indestructible rivers/bridges and disconnected terrain must not halt inward destruction or expose unrelated inner holes prematurely.
- AI intents, previews, push collision, deployment, undo and movement must agree on destroyed cells and selected BOSS weapons.
- Added progression and single BOSS offer must fit existing small viewports without hiding services, wallet, controls or information.

## Task 1 — BOSS objective, attacks and arena

**Files:** `src/map.ts`, `src/objectives.ts`, `src/game.ts`, new `src/boss.test.ts`, `src/game.test.ts`, `src/enemy-ai.test.ts`, `src/objectives.test.ts`, `package.json`.

**Interfaces:** objective ID `boss`; unit ID `10`; `GameCell.destroyed?: boolean`; `GameUnit.bossAttack?: 7 | 8 | 9`; `game.mission.arena?: { threatened: Position[], nextDestructionTurn: number }`; `BOSS_UNLOCK_COMBATS = 20` exported from objectives. Keep existing public engine function signatures compatible.

- [x] Write focused tests for BOSS/escort creation, fixed stats/difficulty, each reused weapon, water survival, void collision and existing unit behavior.
- [x] Write arena tests for rounds 1–6, 1–3 selection, uniqueness, terrain exclusions, inward progression across barriers, scarce/zero eligible terrain, blocked movement/deployment/undo and simultaneous victory independent of cell order.
- [x] Run the new tests and record the expected missing-feature failure before implementation.
- [x] Extend existing strike, forecast, planning, movement and round transitions. Give BOSS AI safe destinations precedence when threatened; otherwise choose the best available attack/movement. Existing guard logic protects the final BOSS.
- [x] Run `pnpm test`; run focused browser engine scenarios once the fixture exists. Commit the complete engine change.

## Task 2 — Campaign, save and world progression

**Files:** `src/player-progress.ts`, `src/player-progress.test.ts`, `src/service-test-progress.ts`, `src/world-map.ts`, `src/world-map.test.ts`, `src/economy.ts`, `src/economy.test.ts`, `src/world-map-screen.ts`, `src/world-map.css`, browser world fixtures.

**Interfaces:** consume Task 1's `boss`, `BOSS_UNLOCK_COMBATS`, arena state and unit ID 10. Expose `PlayerProgress.campaignWon` and persist status `won` without changing valid old saves. Existing `completedCombats` remains authoritative.

- [x] Add RED tests for 19→20 transition, exclusive BOSS mission, normal random exclusion, once-only resolution, old-save continuation, new-game reset, retry with reserves, defeat without reserves and final victory with zero survivors.
- [x] Add a storage-isolation test for a BOSS practice win and loss; preserve existing non-BOSS service-test behavior.
- [x] Implement smallest persistence/generation changes and defend mission-start boundaries against stale/invalid selections. A final victory terminates the campaign and survives reload.
- [x] Add 20 connected circles and skull to the world header, white/yellow states, clamped accessible progress text; preserve flat screen alignment and all world controls.
- [x] Extend viewport fixtures for 0/12/20 progress and BOSS-only offers at supported dimensions. Run relevant tests and commit.

## Task 3 — Artwork and game presentation

**Files:** `docs/artwork/final-boss/`, `docs/artwork-prompts.md`, `src/assets/final-boss-animations.webp`, `src/unit-animation.ts`, `src/unit-animation.test.ts`, `src/main.ts`, `src/style.css`, `src/interaction.ts`, related tests.

**Interfaces:** final sheet follows existing mini-boss atlas: 2 columns × 3 rows, idle/attack/hurt, transparent square cells. Record measured per-state pivots and tops for unit ID 10. Keep original generated sources and prompts in artwork docs.

- [x] Inspect existing game assets and supplied graphical references. Generate and inspect each artwork stage in order, deriving each from its actual preceding image.
- [x] Retain concept, model, base and animation sources; inspect contact sheet, alpha geometry and actual-size playback. No more than four drawn frames per state.
- [x] Test geometry, anchoring, unchanged ordinary unit scale and reduced-motion playback. Calibrate final BOSS to remain distinct and larger than mini-bosses without clipping.
- [x] Integrate the sprite into existing preload/rendering. Add projected warning and destroyed-tile states plus accessible descriptions; preserve attack/status feedback and keyboard access.
- [x] Expose BOSS in the test picker with one difficulty. Update all objective/result/intent text, selection previews and the terminal campaign flow; no return to ordinary missions after victory.
- [x] Verify baseline UI scenarios and new BOSS scenarios in Google Chrome; commit.

## Task 4 — Acceptance, review and local integration

**Files:** `tests/boss.html`, browser runner registration, `docs/validation/2026-11-13-final_boss.md`, plan progress below.

- [x] Add a browser scenario covering direct test selection, actual sprite load/playback, warning/void overlays, all attack identities, both results, saved-campaign isolation and world progression at supported sizes.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, `git diff --check`. Capture exact commands, totals and screenshots.
- [x] Start `pnpm test:browser`; open affected fixtures and the existing regression runner in Google Chrome. Read reported results and inspect visual behavior; server startup is not proof.
- [x] Obtain a fresh independent whole-branch review against this plan and complete spec. Fix material findings with focused regression proof, then rerun affected checks.
- [x] Merge latest local `main` into the plan branch; rerun required checks if integration changes code. Squash merge locally into `main` as authorized by `readme_flow_implement.md`, preserving the feature branch.
- [x] Verify resulting `main` with test/lint/build, record squash SHA and remaining real limitations. Mark the goal complete only after requirement-by-requirement audit. The final response reports the squash SHA; the verification table and final gates are retained in `docs/validation/2026-11-13-final_boss.md`.

## Evidence and progress

- Initial state: clean frontend checkout on local `main` at the recorded base; Node v26.0.0, pnpm 10.20.0.
- Baseline logs: workspace `documents/validation/final-boss-baseline-{test,lint,build}.log`.
- Baseline: `pnpm test` 50 passed, 1 optional audio signal test skipped, 0 failed; lint and production build passed.
- Task 1 engine: 10 missing-feature failures observed before implementation; a further simultaneous-poison failure observed before batching BOSS status ticks. All 13 BOSS cases now pass. Existing game, enemy AI, fire and deployment regressions also passed (5 modules including BOSS, 0 failures).
- Ruling: use outer terrain rings instead of flood-filling excluded river cells. Flood-filling a river connected to the outside could expose the center on turn 1; ring peeling keeps the requested inward shrink and cannot be stopped by indestructible barriers.
- Artwork: retained generation chain and six-pose atlas complete; Google Chrome artwork preview reports `PASS — BOSS : 6 poses, alpha runtime, marges et pivot vérifiés`.
- Tasks 1–3 implemented in `c3efb27` and `7ad2037`. New BOSS engine coverage now has 17 scenarios, including a full deployment/opening round and player-only collapse defeat.
- Independent final review found three material issues: safe retreat when players are inaccessible, UI grenade targeting of void, and invisible mountains after collapse. All three were reproduced RED and fixed GREEN. An additional one-HP/fire escape variant also reproduced RED and now passes.
- Post-review full suite: 51 passed, one existing optional audio skip, zero failures; lint, build and diff checks passed. Chrome final BOSS scenario passed five groups. Full browser regression and reduced-motion inspection remain before final integration.
- Existing economy/card/difficulty browser fixtures now retain all original 21 objective/difficulty combinations and add the single fixed-difficulty BOSS case. The runner retains its original focus behavior. World-map tests isolate and restore existing saved campaigns, as the existing navigation fixture already does; the BOSS isolation fixture explicitly validates its saved campaign before testing it.
- Final Google Chrome regression: `PASS — 38/38 browser scenarios (normal motion)`, including BOSS, campaign, all existing tactical/AI/mission scenarios. The BOSS standalone also passed five groups with actual `prefers-reduced-motion: reduce` emulation, subsequently restored.
- Request snapshot checked byte-for-byte against the current workspace request before integration; unchanged.
- Final local integration: `main` contains the squash merge; the plan branch is retained. Post-squash `pnpm test` passed 51 groups with one existing optional audio skip and zero failures; `pnpm lint`, `pnpm build` and `git diff --check` passed. Verification documentation was the only subsequent update.
