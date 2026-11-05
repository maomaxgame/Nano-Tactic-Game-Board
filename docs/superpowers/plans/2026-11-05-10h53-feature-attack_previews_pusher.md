# Attack previews and Pusher implementation plan

> **For agentic workers:** Use superpowers:executing-plans and test-driven-development to implement this plan task by task.

**Goal:** Show accurate board previews for damage, damage-and-push and push-only actions, add a playable Pusher, and remove displacement from ranged attacks.

**Branch:** `maxime_a/2026_11_05/10h53_feature_attack_previews_pusher`

**Base commit:** `0259b6f75bba19d3d8b9b0c495e75c7684263555`

**Architecture:** Keep unit capabilities in `UNIT_STATS` and resolve live and forecast actions through `resolveStrike`. Extend the existing interaction preview and SVG board overlay; do not build a separate prediction engine. Keep current movement, action controls and enemy intent presentation.

**Tech stack:** TypeScript, Vite, CSS, existing assertion-based tests, Google Chrome.

**Spec / original request:** `../documents/my_request/request_model.md` from repository root (the workspace's `documents/my_request/request_model.md`). The complete request is to preview all three outcomes before confirmation, introduce a friendly push-only unit, stop medium/long-range units pushing on either team, preserve melee pushes, and verify tests, build, Chrome behavior and a screenshot.

## Global constraints

- Work only inside the existing workspace; clean checkout permits an in-place feature branch without another worktree.
- Use local Git only, commit the plan first, then implementation; squash into local `main` after successful verification. Keep the branch.
- Pusher: unit ID 3, 12 HP, range 1, zero direct damage, normal three-step movement and one attack action per turn.
- Medium/long-range units retain their stats but never push, including adjacent shots. Melee retains damage plus a one-cell push for surviving targets.
- Preserve collision blockers, indirect collision damage, water destruction, safe bridges, locked enemy intents, and no chain pushes.
- No new dependencies, separate buttons/action budgets, unrelated refactors, or new game audio.
- Preview must not mutate health, position, actions, selection or intents. Preserve keyboard preview reading and panning/zoom.
- Name and starting cell are implementation defaults: `Pusher`, at zero-based row 6, column 4 (free land adjacent to the opening ranged enemy). All existing units/buildings remain.

## Review focus

- Ranged attacks at distance 1 must not accidentally use melee push rules; test both teams and both ranged types.
- Zero damage must not create a fake hit, miss or HP-loss animation; test Pusher feedback and presentation stages.
- Blocked or lethal displacement must not promise a surviving unit on an inaccessible destination; test forecast markers and inspect Chrome.
- Keyboard focus, preview reading, deselection, playback and restart must not leave stale preview marks; exercise these in Chrome.
- Enemy forecasts and real attacks must share capabilities and preserve causal collateral effects; test forecast/live equality and existing intent coverage.

## Task 1: Unit capabilities and shared combat

**Files:** `src/map.ts`, `src/game.ts`, `src/map.test.ts`, `src/game.test.ts`.

**Interfaces:** Extend `UnitID` with `3`; add `pushes: boolean` to each `UNIT_STATS` entry. Preserve `attackForecast`, `attackOutcome`, `attack`, `AttackForecast` and enemy action signatures.

- [x] Write tests for ranged no-push attacks on both teams at adjacent and distant positions, including blockers/water behind targets. Replace old ranged-push expectations.
- [x] Add tests using ID 3 (initially cast only in failing tests) for 12-HP creation, range, movement, zero-hit push, immutable forecast, action consumption, blockers, indirect deaths and bridges. Update map coverage to expect four friendly units and the original three enemies.
- [x] Run `pnpm test`; confirm new behavior fails before changing production code.
- [x] Add ID/name/stats and friendly Pusher at `(6,4)`. Skip zero-value direct damage events. Gate push resolution by the attacker's capability, keeping existing push resolution intact.
- [x] Run `pnpm test`; update only fixtures/expectations contradicted by the requested ranged rule. Preserve all other assertions.
- [x] Commit `feat: add pusher and unit-specific push rules`.

## Task 2: Forecast presentation and board preview

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `src/combat-animation.ts`, `src/combat-animation.test.ts`, `src/main.ts`, `src/style.css`, `src/selection.test.ts`, `tests/combat-preview.html`, `tests/map-combat.html`, and `docs/game-rules.md`.

**Interfaces:** Add `attackPreview(game, selected, target)` returning a forecast-derived view model or null; keep `attackPreviewText` available to existing callers. Its model includes concise outcome labels, text and exact board markers. `renderAttackPreview` consumes this model and updates only preview marks/paths, preserving focused buttons. `strikeSequence` omits damaging-hit stages for push-only actions.

- [x] Write tests for all three labels and zero direct damage, blocked destination versus final position, lethal hits, water deaths, collateral effects and nonmutation. Test invalid/used/terminal targets clear the preview.
- [x] Add Pusher animation assertions: aim/travel then push or collision, no damaging-hit stage, followed by death if applicable. Confirm failures with `pnpm test`.
- [x] Implement forecast-derived preview model and accurate push-only text/stages. Keep the existing text function as a small compatibility wrapper.
- [x] Extend existing board SVG and add transient tile labels for hit damage, push destination, block and death. Use shapes/text as well as color. Hide all marks during playback, dragging and invalid game states; retain P/Escape preview reading.
- [x] Give Pusher a recognizable variation of existing unit art with a push emblem; support both teams and selection portrait. Update displayed rules and help text to describe unit-specific pushes.
- [x] Run `pnpm test` and `pnpm build`; commit `feat: preview attack outcomes on the board`.

## Task 3: Browser verification, review and integration

**Files:** This plan, a screenshot in `docs/screenshots/`, and only corrections proven necessary by verification.

- [x] Start Vite on localhost and use Google Chrome. In the normal match, verify ranged damage-only, melee damage-and-push, and the new Pusher's push-only preview and actual action.
- [x] Exercise blocked pushes, lethal hits/water, target and selection changes, keyboard preview reading, action playback, panning, zooming and restart. Use existing controls and fixtures without adding production testing hooks.
- [x] Capture a screenshot showing the new preview in the playable match. Record browser evidence and any limitations here.
- [x] Run `pnpm test`, `pnpm build`, and `git diff --check`. No standalone lint command exists; TypeScript/build provides configured static checks.
- [x] Obtain one independent whole-branch review; resolve material findings with focused regression tests and a green suite.
- [x] Update this plan with completed steps and evidence; commit verification artifacts. Merge latest local `main` into the plan branch, rerun checks if its source changes, then squash into `main` with `feat: add attack previews and pusher`.
- [x] Verify resulting `main` with `pnpm test`, `pnpm build`, `git diff --check`, and clean status. Report plan/branch/squash SHA, screenshot, checks and limitations.

## Acceptance criteria

- A new normal match includes all original pieces plus a distinct friendly Pusher with the specified stats and normal action limits.
- Ranged attacks never push or trigger push-induced damage on either team; close combat and Pusher use the existing push/collision/terrain rules.
- Forecast and confirmed action agree, with no preview mutation and no fake direct hit for the Pusher.
- Board previews distinguish damage-only, damage-and-push and push-only with text/icons; show real destinations, blocks, collateral damage and lethal outcomes accurately.
- Preview lifecycle, keyboard access, existing controls, movement, enemy intents, panning and zoom remain usable.
- Tests, production build, Chrome checks, screenshot, independent review, committed plan and local squash merge are complete.

## Execution evidence

- Baseline: local `main` clean at the recorded SHA; Node `v26.0.0`, pnpm `10.20.0`; `pnpm test` passed (7 test files, no failures).
- No external services, dependency changes or publication required. Implementation explicitly authorized together with planning; execute inline without an additional approval gate.

- Task 1 RED: new ranged/no-push, Pusher and map checks failed against the old rules; GREEN: complete suite passed after the shared resolver change and affected fixture updates. The authored five-round defense remains winnable using the new Pusher.
- Task 2 RED: missing preview model and fake hit stage failed; a second run exposed the enemy Pusher being labeled a miss. GREEN: all 7 test files pass, with capability-driven markers and real push-only presentation.
- Google Chrome normal motion: `tests/combat-preview.html` passed 8 scenario checks; `tests/map-combat.html` passed 13 integration checks. Both run the real application through existing controls, with no production testing hooks. Coverage includes both ranged types, melee/Pusher outcomes, blocked/collateral damage, water and lethal deaths, action limits, keyboard P/Escape, selection/target lifecycle, playback/restart, viewport resizing, zoom limits, hit testing, intent overlays and absence of JavaScript errors.
- Native Chrome input: selected Pusher, focused its adjacent enemy with Up, read the stable zero-damage forecast with P, returned with Escape, dragged the map and zoomed with the wheel. A pointer over a different cell takes priority over focus as before; the P reading mode keeps its forecast stable. No production correction was needed.
- Independent read-only whole-branch review of `0259b6f..ac51994`: no significant defects found; browser/visual judgments completed separately by the implementer. No deferred findings or implementation rulings.
- Screenshots: [Pusher preview](../../screenshots/pusher-preview.jpg), [8 combat checks](../../screenshots/attack-preview-checks.jpg), [13 map checks](../../screenshots/attack-map-checks.jpg).
- Pre-integration `pnpm test`, `pnpm build`, and `git diff --check` pass. Latest local main integrated without conflicts or source changes. Final integrated-tree and committed-main checks are required by the last task step.
- Limits: no standalone linter configured; no VoiceOver or physical trackpad test; long-term balance of the extra friendly unit was not evaluated. No network publication or remote Git operation performed.

- Integrated `main` working tree: full `pnpm test`, `pnpm build`, and staged `git diff --check` passed before the squash commit. The same required checks are repeated on the committed result; the final response records its SHA and results.
- Screenshot audit: Chrome returns JPEG data; captures retain their native format with matching `.jpg` filenames.
