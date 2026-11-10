# Destroy-building difficulties validation

## Scope

Request: `../documents/my_request/request_model.md`. Plan: `../plans/2026-11-10-22h28-feature-destroy_building_difficulties.md`.

Three levels use target PV 10/15/20, initial armies 3–5/4–6/5–7, waves 2–3/3–4/4–5 and intervals 5/4/4. Existing combat, target placement, result precedence, secondary building rules, blocking damage, controls and projection are preserved.

## Baseline and TDD

- Baseline `pnpm test`: 46 Node test entries, 45 pass, zero failures, one existing optional skip. Baseline `pnpm lint` and `pnpm build`: pass.
- Google Chrome baseline `/tests/difficulty.html`: 34 terminal successful controls.
- Engine RED: missing stored difficulty/max PV, wrong starting armies, wave counts/calendars and HUD counts failed before implementation. Compiler succeeded.
- Engine GREEN: focused difficulty, objective and authored escort/guard modules all pass. The complete suite passes with the same 45/0/1 result.
- Browser RED: `/tests/difficulty.html?run=destroy-building-red` reported `FAIL: assaut : sélection clavier en Facile` before picker changes.
- Final source `pnpm lint`, `pnpm build`, `git diff --check`: pass.

## Requirement coverage

| Requirement | Evidence |
| --- | --- |
| Fixed target PV, initial army bounds, ordinary roles, source immutability | `src/difficulty.test.ts`: assault initialization and generated-map checks |
| Waves and warnings, both count bounds, repetition after turn 20 | `src/difficulty.test.ts`: full player-turn lifecycle through turn 27 at each level and both RNG bounds |
| Announced cells/types/full health preserved; mixed roles and duplicates | `src/objectives.test.ts`: existing assault timing and role checks adapted to Easy 2–3 |
| Elimination alone cannot win; target victory ignores surviving enemies | Engine lifecycle/result checks at all levels, early and late waves |
| Defeat precedence, terminal cleanup and no later arrivals | Engine result checks plus existing lethal blocking generator check |
| Empty/reduced waves, 2-PV blocking and lethal wave cancellation | Difficulty checks at all levels and existing detailed blocking scenarios |
| Target excluded alive/destroyed, ordinary buildings still count | `protectedBuildings` assertions plus actual enemy/ally building attacks and secondary failure checks |
| Default Easy, restart and level changes reset parameters | Engine default/reinitialization checks and real browser picker/restart scenarios |
| Picker, damaged/max PV, hover, health bar, ARIA and wave HUD | Extended `tests/difficulty.html` |
| Isometric map, flat HUD, narrow layout and target appearance | Difficulty/visibility HTML fixtures |
| Other objectives and combat preserved | Complete existing suite, all pre-existing difficulty browser controls, objectives/visibility regressions |

## Browser verification

Real Google Chrome against `pnpm test:browser` at `http://127.0.0.1:5174`:

- `/tests/difficulty.html`: terminal `41 contrôles de difficulté réussis` (34 pre-existing controls plus seven assault controls).
- `/tests/objectives.html`: terminal `PASS — 19 contrôles des objectifs (mouvement normal)`.
- `/tests/objective-visibility.html`: terminal `PASS — 5 contrôles de lisibilité des objectifs (mouvement normal)`.
- Visually inspected actual desktop picker and 360-pixel picker/HUD: full difficulty descriptions fit, target remains red and isometric, HUD reports Difficile / 20/20 PV / every four turns, controls remain reachable.
- Browser fixture damage checks use a real tile interaction after simulated damage, as the existing defense checks do; direct fixture mutation alone does not rerender the HUD.

Screenshots:

- [Desktop picker](../../screenshots/destroy-building-picker-desktop.jpg)
- [360-pixel picker](../../screenshots/destroy-building-picker-mobile.jpg)
- [360-pixel HUD and red target](../../screenshots/destroy-building-hud-mobile.jpg)

## Independent review and integration

Fresh whole-branch review of `4ddf3600b9ddb4e863ab99c383972f7e611807df..73b427df97ba532ba2e5c20862590ab3fda47d86`: no material findings, ready to merge, no declined judgments. The reviewer inspected connected engine/UI flows and tests; the full suite and Chrome were verified by the implementer.

Fixture decision: recreate the two authored assault guards in `src/escort.test.ts` using its existing `put()` helper after random army initialization. This preserves the original AI positioning assertions without changing gameplay. If the fixture assumptions change later, only those test setups need adjustment.

Latest local `main` was integrated on the plan branch (`Already up to date`); its base remained `4ddf3600b9ddb4e863ab99c383972f7e611807df`. Squash commit `fa6c3cb3d917409e26ccd28d437a71ed3a98eefd` was verified on `main`: `pnpm test` (45 pass, zero failures, one baseline optional skip), `pnpm lint`, `pnpm build`, and real Chrome terminal results 41 difficulty / 19 objective / 5 visibility controls. Main and the reviewed plan branch had identical tracked trees.

Final artifact audit identified JPEG screenshots saved with `.png` extensions. Renaming them to `.jpg` preserves the exact captured bytes; links and file signatures were checked. The correction changes only screenshots and this documentation, not game source or tests.

## Limits

The optional decoded-audio signal test is skipped unless `SFX_SIGNAL_TEST=1`; unchanged from baseline. No dependencies, artwork or external publication added.
