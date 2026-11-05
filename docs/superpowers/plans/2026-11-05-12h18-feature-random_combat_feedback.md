# Random combat and audiovisual feedback Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Steps use checkbox syntax for tracking.

**Goal:** Deliver the requested battle-result display, varied playable scenarios, eight action SFX, and distinct projectile/melee impacts.

**Branch:** `maxime_a/2026_11_05/12h18_feature_random_combat_feedback`
**Base commit:** `b8d446d4fec631141c68bc08e79c507eac83f373`
**Spec:** `docs/superpowers/specs/2026-11-05-12h18-feature-random_combat_feedback.md` (verbatim snapshot of `../documents/my_request/request_model.md`).
**Architecture:** Extend existing map creation without changing the fixed test fixture or combat rules. Present feedback through existing ActionPlayback stages; synthesize short sounds with native Web Audio. Keep one persistent result panel outside the re-rendered board so its entrance plays once.
**Tech Stack:** Vite, TypeScript, CSS, browser Web Audio; existing assert-based Node tests.

## Original request and intended behavior

The complete original request is preserved in the linked spec. Its scope includes:
- Centered Victory/Defeat label after final combat playback, subtle one-time entrance, and New battle directly below.
- Existing graphics extended with restrained Into the Breach-inspired panels and impact effects.
- Eight distinct cues: movement, shot, melee blow, drowning, projectile impact, melee impact, confirmation, back/cancel.
- Random terrain/buildings and deployment every initial load, new battle, restart, and applied map-size change.
- Existing friendly composition, starting inside the leftmost quarter of columns (rounded up); 2–5 enemies inclusive, independently selected existing types with replacement, outside that zone.
- Valid distinct placements, connected traversable routes, a legal opening action, and no immediate duplicate scenario.
- Existing default/custom dimension behavior and complete reset cleanup.

## Global Constraints

- Work only in the supplied workspace; use local Git only.
- Preserve combat rules, statistics, victory/defeat conditions, existing fixed map fixtures, and unrelated work.
- No new dependencies, unit/terrain types, editor, seed-selection UI, difficulty settings, music, or ambient loops.
- Respect prefers-reduced-motion, keyboard operation, visible focus, and unavailable browser audio.
- Never use agent-status melodies as game audio.
- Use Google Chrome for browser verification.
- Commit on the recorded branch, integrate latest local main, then squash locally into main only after required checks pass. Keep the plan branch.
- No standalone lint command exists; TypeScript's build checks unused locals/parameters.

## Assumptions and decisions

- Current friendly composition remains one each of unit IDs 0, 1, 2, 3; retain two houses and one fortress as protected objectives.
- Unit IDs 0 and 3 use melee feedback; ranged IDs 1 and 2 use projectile feedback even when adjacent.
- Pusher's zero-damage contact is presentation only: add a contact stage before displacement without a fake damage event.
- Updated user request: replace per-cell noise with a meandering connected river, two full bridge crossings, three forest patches and two mountain ranges grown as connected features. Keep a traversable bridge corridor and select deployments in the connected combat area. Place each protected building within Manhattan distance 3 of a starting ally, with randomized valid positions and accessible approaches.
- Native synthesized SFX need no external asset generation or license workflow. Audio is unlocked by user input; failure remains silent and never blocks combat.
- No blocking unresolved design decision remains. User explicitly requested planning and implementation, so execution follows the plan commit without another approval round.

## Review Focus

- Constant/repeating random input and 100×100 maps must terminate, retain valid deployment, and avoid immediate duplicates.
- Re-rendering during a hit/result must not replay cues or the result entrance.
- Reset/resize during enemy playback must cancel old sounds, effects, callbacks, and selection state.
- A terminal hit must finish hit/displacement/death presentation before exposing the outcome panel.
- Suspended, rejected, or unavailable audio must not break keyboard or pointer actions.

### Task 1: Generate valid varied scenarios

**Files:** Modify `src/map.ts`, `package.json`; create `src/scenario.test.ts`.
**Interfaces:**
- Produce `createScenario(rows = EXAMPLE_MAP_SIZE.rows, columns = EXAMPLE_MAP_SIZE.columns, previous: Cell[][] | null = null, random: () => number = Math.random): Cell[][]`.
- Reuse `Cell`, `isValidDimensions`, fixed `createExampleMap`, and existing game movement validation in tests.
- No runtime caller switches until Task 3.

- [x] Write focused tests using controlled random streams: exact dimensions, one allied ID 0–3 in the left quarter, 2–5 enemies outside it, supported duplicate types, legal non-overlapping placement, three protected objectives, connected routes, and an available opening move. Assert limits 2 and 5 and all four enemy types.
- [x] Run `pnpm test`; expect a focused assertion that createScenario is missing before implementation.
- [x] Implement bounded generation in map.ts, validating dimensions at entry and using distinct randomly selected cells. Preserve passable routes around objectives and terrain hazards. If an exact repeated layout occurs, move an enemy to another valid free cell outside the player zone; never mutate previous.
- [x] Test repeated RNG input, multiple deterministic seeds, default/custom/100×100 sizes, changed positions/terrain/objectives across seeds, invalid dimensions, and unchanged fixed fixtures.
- [x] Run `pnpm test`; expect all test files passing.
- [x] Commit `feat: generate random combat scenarios`.

### Task 2: Add short SFX and classified combat feedback

**Files:** Create `src/sfx.ts`, `src/sfx.test.ts`; modify `src/main.ts` (contact-stage duration/status consumers), `src/combat-animation.ts`, `src/combat-animation.test.ts`, `package.json`.
**Interfaces:**
- Produce `SoundCue = 'move' | 'shot' | 'strike' | 'drown' | 'shot-impact' | 'strike-impact' | 'confirm' | 'back'`.
- Produce `SoundEffects` with `unlock(): void`, `play(cue: SoundCue): void`, `clear(): void`; optional AudioContext factory for focused platform tests.
- Extend `StrikeStage.kind` with `contact` for zero-damage contact before push/collision. `strikeSequence(outcome, targetPresent = false)` uses the pre-attack target to distinguish a live building contact from an empty locked target.
- Produce `strikeFeedback(unitID: UnitID, stage: StrikeStage): { cue: SoundCue | null, impact: 'projectile' | 'melee' | null }`.

- [x] Write tests for ranged/melee launch and hit classification, Pusher contact without damage, water-only drowning, no hit on empty targets, and unchanged causal order for both teams. Expect missing classification/contact behavior on `pnpm test`.
- [x] Implement classification and contact stage without changing combat resolution. Travel emits launch, actual hit/contact emits matching impact, water death emits drown once.
- [x] Write platform-boundary tests for all eight distinct short synthesis cues, silent pre-unlock behavior, audio failure handling, overlap control, and clear stopping active voices. Use a minimal AudioContext fake because Node has no audio device; create only an empty module before the missing-feature assertion.
- [x] Implement quiet native Web Audio cues with no delayed JS sound queue; guard absent/rejected audio and clean up voices on completion or reset.
- [x] Run `pnpm test` and `pnpm build`; expect all tests passing and production output generated.
- [x] Commit `feat: add combat sound and impact feedback`.

### Task 3: Integrate battle UI, scenario starts, and impacts

**Files:** Modify `src/main.ts`, `src/style.css`, `src/interaction.ts`, `src/interaction.test.ts`.
**Interfaces:**
- Consume Task 1 generator and Task 2 feedback/audio APIs.
- Produce `battleResult(game: Game, busy: boolean): { label: 'Victory' | 'Defeat', detail: string } | null` in interaction.ts; reuse existing result messages.

- [x] Write tests that no result appears in active play or any busy playback, and victory/building defeat/elimination yield correct labels/details after playback. Run `pnpm test`; expect missing battleResult assertion.
- [x] Implement battleResult and persistent centered result panel, including visible focus, suitable status announcement, single entrance on hidden→shown, and focus on New battle. Match existing palette and disable entrance motion under reduced-motion.
- [x] Switch all runtime starts to createScenario: initial load, New battle, Restart match, and applied dimensions. Pass previous scenario for deduplication; preserve default dimensions on New battle/Restart and custom sizes on Apply. Update help/error copy.
- [x] Trigger SFX in committed action/playback callbacks, never render functions. Capture attacker type before resolution. Hook confirm/back to existing accepted actions and dialog close/cancel, including keyboard activation. Unlock audio on trusted pointer/keyboard gestures.
- [x] Render distinct local projectile sparks and directional melee marks on actual contact, before push/removal; respect reduced-motion and keep health/target indicators legible.
- [x] Reset playback, voices, preview/hover, effects, panning, result UI, and focus without stale callbacks. Exercise existing cancellation tests and new result tests with `pnpm test`.
- [x] Run `pnpm build`; expect production build success.
- [x] Commit `feat: integrate battle results and audiovisual actions`.

### Task 4: Verify, review, and integrate locally

**Files:** Update this plan, package.json, existing tests/*.html; add tests/browser-server.mjs, tests/fixture.html and tests/battle-feedback.html. Browser fixtures remain outside the production entry point and bundle. Visual evidence is recorded in Chrome screenshots.

- [x] Run `pnpm test` and `pnpm build` and inspect output.
- [x] Start Vite on localhost and verify in Google Chrome: random starts and valid deployments, 2–5 enemies with repeated types, default/custom sizes, desktop/narrow layouts, and keyboard controls.
- [x] Use isolated QA fixtures if necessary to exercise all three terminal outcomes, real projectile/melee/Pusher contacts, drowning, both teams, rapid input, and restart during playback. Fixtures must use existing combat rules, must stay out of the production bundle, and must not add product test hooks. Retain the dedicated test server so existing authored-map browser checks stay reproducible.
- [x] Check one-time result entrance, final-animation gating, synchronized impacts/SFX, no preview sounds, all eight cue paths, reduced-motion, and absent/blocked audio. Save visual evidence and record any limits honestly.
- [x] Dispatch one fresh whole-branch reviewer using requesting-code-review; fix material findings with focused RED→GREEN tests and a green full suite.
- [x] Merge latest local `main` into the plan branch, repeat `pnpm test` and `pnpm build` as required, commit final evidence.
- [ ] Switch to main, `git merge --squash <recorded branch>`, commit `feat: add random battles and combat feedback`, then rerun `pnpm test` and `pnpm build`.
- [ ] Verify clean main, retained plan branch, all spec requirements, and report squash SHA, checks, and limitations. No remote operations.

### Task 5: Coherent terrain and nearby defense objectives (user amendment)

Execute before Task 4 local integration. User explicitly requested both changes while validation was ongoing.

**Files:** src/map.ts, src/scenario.test.ts, tests/battle-feedback.html, original request/spec snapshot, this plan.
**Interface:** createScenario signature remains unchanged.

- [x] Add failing assertions for protected-building distance <= 3, a single connected edge-to-edge river, two complete crossings, connected forest patches and mountain ranges without isolated tiles. Run pnpm test and inspect the expected failure.
- [x] Replace independent tile noise with a bounded feature generator: choose river width/path and crossing rows, grow connected mountain/forest regions, reserve routes, then deploy allies in the left zone. Choose nearby objectives without disconnecting the playable component and deploy enemies only in that component outside the player zone.
- [x] Keep all prior count/type/dimension/deployment/reset invariants; verify controlled extreme random inputs, 200 seeded scenarios, custom/max dimensions and no immediate duplicate. Run pnpm test and pnpm build.
- [x] Extend browser checks to assert nearby objectives and inspect a new map visually in Chrome. Run the relevant browser suite and obtain a focused review of this amendment before merging.
- [x] Commit feat: generate coherent terrain near defense objectives.

## Validation evidence

- Automated: `pnpm test` passes all 9 test files, including 200 deterministic coherent scenarios, extreme RNG inputs, custom/100×100 sizes, nearby objectives, full bridge crossings, terrain components and connected combat routes. The authored fixture and combat rule suites pass.
- Build: `pnpm build` passes TypeScript checks and Vite production generation. `git diff --check` passes. No standalone lint command is configured; no dependencies were added.
- Chrome normal motion: map-combat 13 groups, combat-preview 8 groups, battle-feedback 10 groups pass. The final feedback rerun includes nearby protected objectives on real random starts and custom/default-size resets.
- Chrome reduced motion: map-combat 14 groups, combat-preview 8 groups, battle-feedback 10 groups pass. Impact and result animation styles remain unchanged by the later terrain-only amendment. Emulation restored to No emulation and DevTools closed afterward.
- Native keyboard: map-size settings opened with Enter, cancelled with Tab/Enter; focused New battle activated with Enter and started a fresh 4-allied/2–5-enemy scenario.
- Visual inspection: Chrome screenshots recorded the coherent river/bridges/forest/mountain layout with nearby objectives and the centered defeat panel with restart directly underneath. The browser suite also verifies the victory layout at 360px width and both defeat explanations.
- Audio: all eight cues played in a real running Chrome AudioContext; preview silence, sound/impact timing, both teams, Pusher contact, drowning, rapid input, reset cleanup and blocked audio pass.
- Independent whole-branch review identified one important issue: harmless Pusher contact with a live building appeared as MISS. An actual enemy-action regression failed first, then passed after pre-attack occupancy was supplied to strikeSequence. HP and game rules stay unchanged. No deferred findings or declined-to-judge cases remain.
- Focused review of the user terrain/proximity amendment: ready to merge; no material findings. A separate 10,000-seed default-size generation investigation completed without errors.
- Latest local main was integrated into the plan branch (already up to date); `pnpm test` and `pnpm build` passed again afterward.
- Local squash integration and post-commit main validation follow this branch snapshot; final commit/result are reported in the completion response.

## Implementation decisions retained

- Browser fixtures/server are retained in `tests/` instead of disposable-only fixtures because two existing browser suites require the authored layout after runtime randomization. Cost: a development-only test command and fixture files to maintain; nothing added to the production bundle.
- Protected objectives use the stated default Manhattan distance of 3; geography grows as connected features. Existing counts, types, combat rules and outcomes remain intact.
