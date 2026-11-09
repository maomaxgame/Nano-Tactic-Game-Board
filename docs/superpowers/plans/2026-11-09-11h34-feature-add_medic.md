# Medic Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. Use TDD for combat behavior and preserve existing behavior assertions.

**Goal:** Add the requested human Medic with healing, stacking poison, three darts, free-of-ammunition melee/self-healing, coherent artwork and accessible feedback.

**Branch:** `maxime_a/2026_11_09/11h34_feature_add_medic`

**Base commit:** `4680a618d88603e0386a266630cef606889b1282`

**Spec / original request:** `../../../../documents/my_request/request_model.md`, including the user's subsequent confirmations now recorded in that file.

**Architecture:** Extend the existing numeric unit registry with Medic (`unitID: 4`, identity `medic`). Keep targeting, resolution, forecasts, AI and timed enemy actions in `game.ts`; reuse the current interaction and playback paths. Add a separate two-team Medic sprite atlas without altering existing sprites.

**Tech stack:** TypeScript, Vite, native DOM/CSS/SVG, Node test runner, pnpm 10.20.0. No new runtime dependency.

## Scope and rules

- Medic: 4 maximum HP, movement 3 orthogonal steps, lobbed range 4 using Grenade distance/obstacle rules.
- A valid action affects one unit, including a unit inside a building. Never change the building's health or status.
- Allies and self: immediate +2 HP capped at maximum; full-health units cannot be healed.
- Enemy: add one poison damage per tick, refresh the whole stack to three ticks. No immediate damage. Tick at the beginning of enemy turns n, n+1, n+2, then expire. Additional applications can combine melee and darts.
- Each Medic starts with three darts per combat. Only a valid ranged action consumes one. Adjacent targets use melee automatically; self-healing uses melee and a self-directed animation. Both work at zero darts and still consume the usual action.
- Preserve move-before-action, undo rules, action availability, deployment, both mission types, enemy planning, pushes, fire, secondary objectives, cancellation, keyboard/touch controls, audio settings and reduced-motion behavior.
- Include Medic in scenario deployment and existing random enemy/reinforcement selection, using the existing no-purchase availability model. Existing unit types remain available.
- Poison follows the unit through movement and does not cleanse on healing. The game has no shield/cleanse system to extend. Damage uses existing defeat and objective accounting.
- Keep map 2D isometric and HUD flat. Follow `../readme_flow_artwork.md`: artwork → reference model → isometric base → coherent idle, attack and hurt frames, at most four drawn frames per animation. Retain all sources and prompts.
- No new economy, equipment, game mode, save system, bespoke sound library, refactor of unrelated systems or network operation.
- Work only in this workspace; local Git only. Clean starting checkout permits an in-place feature branch. Do not modify or discard unrelated work.

## Review focus

- Full-health self/allied targets and invalid cells must not spend an action or dart.
- Enemy-turn poison must precede locked attacks, eliminate dead attackers, update objectives and render its own feedback without duplicate ticks when playback resumes.
- Forecasts and enemy AI must not mutate live HP, ammunition or poison stacks, including distant source cells and self-targeting.
- Units inside buildings receive only unit effects; preview, actual attack and animation must agree.
- Self-heal remains reachable through keyboard, mouse and touch after movement confirmation; adjacent allies must not lose ordinary unit selection before the action phase.

## Expected files and integration points

- `src/map.ts`, `src/map.test.ts`, `src/scenario.test.ts`, deployment/mission tests: type/name, example map, five-unit scenario roster, enemy generation.
- `src/game.ts`, new `src/medic.test.ts`, `package.json`: health/ammunition/status, targets, forecasts, resolution, enemy-turn poison, AI and test inclusion.
- `src/interaction.ts`, `src/interaction.test.ts`, `src/tactical-flow.test.ts`: ally/self actions, messages, previews and labels.
- `src/combat-animation.ts`, its tests, `src/unit-animation.ts`, its tests: Medic modes, heal/status/poison ticks, cancellation and frame/anchor metadata.
- `src/main.ts`, `src/style.css`, new `tests/medic.html`: roster/selection status, tile descriptions, accessible self-heal, single-target curved dart, distinct support feedback and Chrome verification.
- `src/assets/medic-animations.png`, `docs/artwork/medic/*`, `docs/artwork-prompts.md`: retained art pipeline and sprite geometry audit.
- `docs/game-rules.md`, `docs/validation/medic.md`: rules and observed verification evidence.

## Task 1 — Baseline and combat model

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` before implementation and record results.
- [x] Add Medic tests covering stats, maximum Manhattan range, self and ally healing, capped HP/full-health rejection, mixed ammunition use, zero-ammo adjacency/self, buildings, invalid targets and pure forecasts. Run them and confirm failure because Medic is missing.
- [x] Extend the existing unit state and common targeting/resolution once. Include Medic in creation, deployment, scenarios and reinforcements; update affected roster-count fixtures while keeping every original capability assertion.
- [x] Add tests for cumulative poison, refresh after elapsed ticks, n/n+1/n+2/n+3 timing, movement, healing retention, defeated attackers, building safety and secondary objectives. Confirm red, then implement beginning-of-enemy-turn status actions with the existing generator/playback contract.
- [x] Test enemy Medic healing/poison decisions and forecast purity; extend AI scoring and locked-target validation minimally. Run `pnpm test` and resolve regressions.

## Task 2 — Artwork

- [x] Inspect existing atlas, neutral model/base and supplied graphical references.
- [x] Create and visually inspect original Medic concept, then derive/inspect its neutral reference, then isometric base, then animations using actual preceding images as references.
- [x] Retain both team variants, visible helmet red cross, stable feet/scale, transparent surroundings, two drawn poses each for idle/attack/hurt (maximum four). Preserve source images and exact prompts.
- [x] Pack a separate runtime atlas matching the existing six-frame animation layout. Record image dimensions, alpha bounds, baselines and tops; inspect contact sheet and animation at board scale.

## Task 3 — Controls, feedback and rendering

- [x] Write failing interaction/playback tests for immediate healing text, cumulative poison descriptions, self/ally actions, poison tick stages and melee versus dart sound/impact behavior.
- [x] Preserve ordinary selection and move confirmation; enable ally/self support actions during the action phase and through explicit aim. Keep all existing failure/undo behavior.
- [x] Display remaining darts and poison damage/duration in roster, selected details, tiles and accessible descriptions; show correct healing/poison forecasts rather than misleading zero-damage labels.
- [x] Integrate Medic sprite geometry without changing existing rows. Animate a curved dart only for ranged Medic actions, melee/self poses at contact and support effects without grenade blast/fire.
- [x] Add `tests/medic.html` using existing browser-fixture patterns, covering gameplay, previews, building occupancy, self-heal, exhausted darts, animation and reduced motion.

## Task 4 — Verification and local integration

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; inspect every failure and retain full-behavior assertions.
- [x] Start `pnpm test:browser`, open `tests/medic.html` and affected existing scenarios in **Google Chrome**, inspect reported results and actual map/HUD behavior at desktop and narrow widths, normal and reduced motion. Save evidence and screenshots in `docs/validation/`.
- [x] Review diff against every acceptance criterion, including art sources, UI/accessibility, AI and poisoned-unit defeat. Fix findings and rerun affected checks.
- [x] Record validation in `docs/validation/medic.md` and update this checklist.
- [x] Commit implementation on the plan branch, merge latest local `main` into it, rerun required checks when integration changes code.
- [x] Switch to local `main`, squash merge plan branch, commit `feat: add medic unit`, then run required checks on resulting main. Keep feature branch. Report squash SHA and any actual remaining limits.

## Acceptance evidence

Combat and interaction tests must prove all stat/target/ammunition/heal/poison/building rules above; tests must include mixed dart/melee stack refresh and all three ticks followed by absence of a fourth. Chrome must prove usable self/ally actions, displayed counters/status, coherent isometric art and real playback with reduced motion. Art records must link all four production stages and alpha/anchor audit. Test/lint/build results and final local Git state must be observed, not inferred.
