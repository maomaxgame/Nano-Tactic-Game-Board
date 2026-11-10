# Objective and reinforcement readability validation

Plan: `docs/superpowers/plans/2026-11-10-15h09-fix-objective_reinforcement_readability.md`.

Base: `67e1cc14ee687b3bb5ea1bdff17ca4ae0aff304a`.

## Behavior and decision

- Objective instructions no longer print extraction or next-step coordinates; health, route, push/wait and soldier-survival information remain available, alongside existing map markers.
- Every scheduled wave has a numeric countdown, including `dans 1 tour`. An empty wave retains its date and unavailable-cell explanation without invented markers. A cancelled wave's field is hidden; survival deadlines remain visible.
- User explicitly chose to delay the escort's first arrival to provide a full warning turn. A first step resolved during enemy turn T announces at player T+1 and arrives at T+2, then T+7, T+12, etc. Blocked/displaced escorts do not start the schedule until an effective route step. Other reinforcement rules remain unchanged.

## Baseline

- `pnpm test`: 44 runner passes, 0 failures, one existing opt-in audio signal test skipped.
- `pnpm lint` and `pnpm build`: exit 0.
- Google Chrome `tests/objectives.html`: PASS, 17 controls; the active escort objective disclosed extraction and next-step coordinates.

## Red/green proof

- Task 1 failed on `active escort (none) must describe extraction and next step without coordinates`, then passed across all objective types and the active, blocked and pushing escort states.
- Task 2 failed on immediate first arrivals, missing initial warning markers and nonnumeric imminent countdowns. The corrected focused suite passed all three modules: escort, objectives and interaction.
- New engine checks verify a complete playable warning turn, exact arrival cells/types, five-turn recurrence while blocked and defeat before first arrival. Presenter coverage checks both timed defenses, assault, escort, no-wave modes, empty waves and terminal results.
- Independent review found that closing the enemy-turn iterator at the first escort movement could lose a schedule assigned after the animation yield. A focused test reproduced `expected 3, got null`. Scheduling now commits atomically with the actual route step, before `updateResult` and the yield; terminal results still clear it. The new interrupted/resumed-iterator regression and the three focused modules pass (`review-red.log`, `review-green.log`). No other substantive finding was reported.
- Existing assertions about count, blocking damage, accessibility, movement, push/fire animation, route stability and terminal cleanup remain intact; presentation-dependent assertions follow the requested numeric wording and hidden cancelled-wave field.

## Feature verification

- Full `pnpm test`: 300 custom behavior checks, 44 runner passes, 0 failures, one existing optional decoded-audio check skipped.
- `pnpm lint` and `pnpm build`: exit 0.
- Google Chrome `tests/objectives.html`: PASS, 19 controls, including both timed defenses' warning/arrival cycle, assault's first and second warning and terminal cleanup, and escort's first playable warning, exact arrival and next warning while blocked. The 360px rendered escort objective, countdown and blocking explanation were inspected visually; no coordinate pairs or clipped HUD text.
- Google Chrome `tests/missions.html`: all 10 controls passed, preserving three stable markers, keyboard movement, blocking damage, restart cancellation, victory/defeat cleanup, inclusive survival deadlines and hidden final-wave field. This scenario does not use the subsequently refined escort iterator path.
- Google Chrome `tests/objective-visibility.html`: PASS, 5 controls, covering routes on adjacent forests, protection/extraction markers, selection and animation, extreme zooms and mobile isometric projection. Final `tests/objectives.html?check=final-warning` rerun after the reviewed iterator fix: PASS, 19 controls.
- `git merge main` on the plan branch: `Already up to date.` Integrated source: 301 custom behavior checks, 44 runner passes, 0 failures, the same one opt-in audio skip; lint and build exit 0. Logs: `integrated-test.log`, `integrated-lint.log`, `integrated-build.log`.
- Local squash and final main revalidation follow the plan branch's last commit. Their fresh command output is stored in `main-test.log`, `main-lint.log`, `main-build.log` and `completion.txt` in the detailed-log directory below; the final response reports the squash SHA. The branch is retained and no Git network operation is used.

Detailed logs: `../documents/validation/objective_reinforcement_readability/` (outside the front-end Git repository). Google Chrome runs use the local `pnpm test:browser` server at `127.0.0.1:5174`; sandbox required execution permission for the local listener.

No dependencies or artwork added. Combat-log and tactical-preview coordinates are outside the requested objective-text change. The optional audio signal test was not enabled.
