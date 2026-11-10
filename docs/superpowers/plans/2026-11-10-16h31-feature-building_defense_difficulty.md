# Building defense difficulty implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task, with TDD and one final independent review.

**Goal:** Add three playable difficulty levels to timed building defense, selected by repeated clicks in the test carousel.

**Architecture:** Keep configuration beside the existing objective definitions. Extend `createGame` with an optional fifth difficulty argument, defaulting to Easy, and store selected difficulty and target maximum health in the mission. Special-case only `defend-building-timed` in existing objective setup and wave scheduling; reuse combat, deployment, random injection, placement, and result resolution.

**Tech Stack:** TypeScript, Vite, existing assertion-based unit tests and HTML browser fixtures; Google Chrome.

**Spec:** `../documents/my_request/request_model.md` (relative to repository root). This plan also records its numerical requirements below so it remains reviewable with the implementation.

**Branch:** `maxime_a/2026_11_10/16h31_feature_building_defense_difficulty`

**Base commit:** `a327e55569be2a7d1043a7130721a8b8e91ed358`

## Original request and scope

Only `defend-building-timed` receives difficulty rules. Other objectives, including unlimited building defense, keep existing behavior. No new artwork, dependency, top-down mode, or framework for future objectives.

| Difficulty | Maximum and initial target HP | Complete rounds | Initial enemies | Wave size | Wave arrival turns |
| --- | --- | --- | --- | --- | --- |
| 1 — Facile | 10–15 | 10–15 | 2–4 | 1–3 | 4, 8, 12 |
| 2 — Moyen | 10 | 15–20 | 3–5 | 2–4 | 4, 8, 12, 16 |
| 3 — Difficile | 5–10 | 20–25 | 4–6 | 3–5 | 4, 8, 12, 16, 20, 24 |

All bounds are inclusive integers. Roll mission parameters once per new game; each wave rolls separately. Target starts at 100%; its maximum never decreases with damage. No medium wave at turn 20. Announce waves one player turn before arrival; preserve existing phase ordering when arrivals meet the deadline.

The first card is already selected on Easy with a green border. As clarified by the user during implementation, clicking this selected card advances immediately to Medium/orange, then Hard/red, Easy/green, repeating. Selecting the timed card from another objective starts on Easy; later activations cycle it. Navigation alone does not cycle difficulty. Keep readable difficulty labels, native keyboard activation, carousel navigation, and four-class team selection. Launch/restart/resize use the chosen mission difficulty; restarting creates a new game and rolls new parameters as existing restart behavior does.

Victory remains survival through the required complete rounds or elimination of all present enemies with the target alive. Defeat remains target destruction or loss of all allies, with existing deployment exceptions and defeat priority. Terminal results cancel pending and future waves.

## Global constraints

- Work only in this nano-tactic-board-game workspace, with local Git only.
- Follow `AGENTS.md`, `readme_flow_plan.md`, and `readme_flow_implement.md`.
- Keep existing two-space indentation, TypeScript single quotes and no semicolons.
- Preserve 2D isometric map, flat HUD, accessibility, settings, and unrelated functionality.
- No weakening behavior assertions; update expectations only for explicitly changed timed-defense behavior.
- Commit plan first, then implement; explicit user request authorizes implementation and final local squash merge into `main`.

## Review focus

- Preselected first card must advance to Medium on its first click; selecting it from another objective starts on Easy; arrow navigation must not increment difficulty.
- Editing a future selection must not alter difficulty of an already running match; restart and resize retain the match choice.
- Seeded or authored fixtures must not silently discard the fifth `createGame` argument or rely on the old fixed 15-round schedule.
- A wave due on the deadline follows existing phase ordering, and an earlier victory clears announced markers.
- Shared wave sizes, timers, target gauges, secondary objectives, and other mission types retain their previous semantics.

## Baseline and affected files

Clean checkout at Base commit; work directly on the dedicated branch, no extra worktree required. `pnpm lint` and `pnpm build` passed before changes. Capture full `pnpm test` result and Chrome fixture outcomes before implementation.

- `src/objectives.ts`: difficulty configuration and updated timed-defense copy.
- `src/game.ts`: optional difficulty argument, mission state, target HP, initial enemy placement, explicit wave schedule and size.
- `src/interaction.ts`: dynamic objective duration/HP and visible difficulty.
- `src/main.ts`, `src/style.css`: carousel cycle, selected vs running difficulty, target gauges and hover text, explanatory copy.
- `src/difficulty.test.ts`, `package.json`: focused deterministic engine coverage, included in test command.
- `src/objectives.test.ts`: migrate affected fixed-timing assertions while preserving mission and terminal behavior coverage.
- `tests/browser-server.mjs`: forward difficulty through fixture wrapper.
- `tests/difficulty.html`: real UI cycle, selection transmission, HUD, damage/max gauges, restart, resize and keyboard checks.
- `tests/objectives.html`, `tests/objective-visibility.html` as needed: adapt changed mission parameters without weakening preserved assertions.
- `docs/superpowers/validation/2026-11-10-building_defense_difficulty.md`: results and screenshot evidence.

## Task 1: Difficulty rules and mission behavior

**Interfaces:** `Difficulty` is `1 | 2 | 3`, exported from `src/objectives.ts`; `BUILDING_DEFENSE_DIFFICULTIES` contains each level's label and literal ranges/calendar. `createGame(map, random?, deployment?, objective?, difficulty?: Difficulty)` preserves existing callers. `mission.difficulty?: Difficulty` and `mission.targetBuildingMaxHealth?: number` are only needed for the new timed rules.

- [x] Add deterministic tests in `src/difficulty.test.ts` and include them in `pnpm test`. Cover low/high rolls for all levels, default Easy, ordinary enemy types/counts, stable maximum/start HP and input map preservation. Use real setup and injected RNG; do not derive expected values from configuration under test.
- [x] Run `pnpm test` with output captured; expected new assertions fail because difficulty rules do not exist.
- [x] Implement configuration, mission initialization and explicit wave dates/sizes in existing functions. Reuse connected free terrain outside the deployment quarter for initial enemies; retain existing capacity/block handling for waves. Other objectives ignore difficulty.
- [x] Add/adjust tests for exact announcements and arrivals, independent wave draws, complete-round victory, early elimination, both loss conditions and simultaneous priority, blocked/reduced waves, and no medium turn-20 wave. Keep isolated sentinel fixtures for focused timing tests so new starting enemies do not invalidate unrelated combat setup.
- [x] Run `pnpm test`; expected all tests pass. Run `pnpm lint` and `pnpm build`; expected exit 0.
- [x] Commit `feat: add timed defense difficulty rules`.

## Task 2: Carousel selection, dynamic HUD and Chrome validation

**Interfaces:** Consume Task 1's difficulty configuration, fifth game argument, mission difficulty and target maximum. Maintain separate picker state and running-match state in `src/main.ts`; only a new launch copies picker state into the running choice.

- [x] Add `tests/difficulty.html` with default Easy selection and subsequent Medium/Hard/Easy/Medium click labels/borders, keyboard activation, default launch, Medium/Hard engine transmission, restart/resize retention, dynamic HUD/hover/gauge assertions after damage, and narrow-screen legibility. Run in Chrome before UI changes; expected failure on missing difficulty UI.
- [x] Implement the card cycle and readable labels with existing native buttons; preserve arrow/Home/End navigation and focus. Add only green/orange/red border styles for the applicable card. Keep inactive cards' selection state and all other objectives unchanged.
- [x] Pass running difficulty to `createGame`; use stored target maximum in tile health, accessible descriptions and hover preview. Use actual turn limit in objective instructions; show selected difficulty in HUD.
- [x] Update test fixture wrapper to forward difficulty; adapt existing browser timing/HP expectations only for timed building defense. Preserve unaffected scenario assertions and visual geometry.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; expected exit 0. Run `pnpm test:browser`, open `/tests/difficulty.html`, `/tests/objectives.html`, `/tests/menu-flow.html`, `/tests/objective-visibility.html`, `/tests/missions.html` in Google Chrome and read final PASS results. Inspect actual carousel and board at desktop and narrow widths; save screenshots and result record.
- [x] Commit `feat: select defense difficulty in test carousel`.

## Integration and completion

- [x] Fresh independent whole-branch review against request, plan and review focus; resolve material findings with focused RED→GREEN checks.
- [ ] Merge latest local `main` into this branch, resolve any conflicts preserving both intents, rerun required checks when integration changes code.
- [ ] Squash merge plan and implementation into local `main`, commit `feat: add building defense difficulties`, keep feature branch.
- [ ] Verify `main` with `pnpm test`, `pnpm lint`, `pnpm build` and confirm Chrome evidence corresponds to the final code.
- [ ] Report in French: behavior, validation, plan path, branch and commit SHA, plus remaining limitations.
