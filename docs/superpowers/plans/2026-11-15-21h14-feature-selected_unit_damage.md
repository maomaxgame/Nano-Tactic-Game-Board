# Selected unit damage display implementation plan

**Branch:** `maxime_a/2026_11_15/21h14_feature_selected_unit_damage`

**Base commit:** `f8d154e151d81bfaeac42976c01f30d43a442c16`

**Request:** En combat, afficher aussi les dégâts de l'unité sélectionnée dans le cartouche en bas à gauche.

## Scope and approach

Show an explicit Dégâts row in the shared allied/enemy cartouche, using actual combat values. Reuse the existing team statistics damage format: equipped power bonuses, grenade center/area damage, conditional push collisions and Medic poison/healing remain distinguishable. BOSS damage follows its current attack mode. Preserve all existing panel information, selection, commands, responsive layout, flat HUD and isometric map. No combat-rule, save, asset or dependency changes.

`teamUnitStatistics()` already formats damage but constructs an allied roster actor. Extract only its damage text into `unitDamageText(unit: GameUnit): string`, reused by team statistics and the combat cartouche. Use `unitAttackDamage()` for actual values and `attackUnitID()`/`weaponID()` for reused boss weapons. Show power bonuses only when combat actually applies them.

Files: `src/interaction.ts`, `src/interaction.test.ts`, `src/main.ts`, `src/style.css`, `tests/selection-details.html`. Existing callers: team picker in `src/main.ts`, team-statistics assertions in `src/interaction.test.ts`. No configuration or new test fixture is needed.

## Steps and acceptance

- [x] Establish current `pnpm test`, `pnpm lint`, `pnpm build` and selection/HUD browser baselines.
- [x] Add focused assertions for actual upgraded Rifle damage, grenade center/splash, conditional Pusher collisions, enemy bonus isolation and changing BOSS weapons. Add cartouche checks for enemy, BOSS and upgraded ally. Confirm expected RED before implementation.
- [x] Extract the existing damage formatting, preserving team picker text. Add the Dégâts row with compact wrapping styles. Confirm focused unit/browser checks GREEN.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; run `/tests/selection-details.html`, `/tests/hud-clarity.html` and `/tests/combat-preview.html` using muted headless Google Chrome. Inspect desktop and mobile screenshots.
- [x] Obtain one independent read-only review and resolve material findings.
- [ ] Integrate latest local main and squash merge locally. Keep the plan branch; no deployment or push.
- [ ] Verify resulting main with required checks and report commit and remaining limitations.

## Validation commands

From `nano-tactic-game-board-front/`: `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm test:browser`. Focused unit command: `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/interaction.test.ts`, then `node --test .test-dist/interaction.test.js`.

Browser logs and screenshots: `../documents/validation/selected-unit-damage-2026-11-15/`. Regression tests retain all existing behavior assertions. The already documented unrelated panel-clarity menu wording mismatch remains outside this request.

No unresolved product choice blocks this small addition.

## Validation record

- Baseline: pnpm test 53 passed, 0 failed, 1 optional audio signal check skipped; lint/build passed; selection-details and hud-clarity passed in muted Chrome.
- RED: missing damage formatter and missing cartouche damage row reproduced. GREEN: focused interaction tests and selection/HUD/attack-preview browser scenarios passed with original assertions retained.
- Actual upgraded Rifle damage displayed as `4 DMG (+1)`; grenade BOSS displays `3 DMG au centre · 2 DMG en zone`.
- Independent review by GPT-6.1 Sol, high reasoning, found enemy collision wording needed to reverse player-relative teams. Checked game.ts collision logic, added a failing formatter assertion, fixed the wording, and reran focused checks successfully. Existing allied team picker text remains unchanged.
- Desktop, mobile and enemy screenshots captured and inspected in the validation folder. Damage remains readable, cartouches remain flat, and controls remain reachable.
- Full post-review and resulting-main verification are recorded in the validation logs.

Post-review branch gates: `pnpm test` passed (53 passed, 0 failed, 1 optional signal check skipped); lint/build passed. All three affected Chrome scenarios passed.
