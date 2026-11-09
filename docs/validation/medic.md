# Medic validation — 2026-11-09

Plan: `docs/superpowers/plans/2026-11-09-11h34-feature-add_medic.md`.
Branch: `maxime_a/2026_11_09/11h34_feature_add_medic`.
Base: `4680a618d88603e0386a266630cef606889b1282`; plan commit `940930f`.

## Baseline and automated checks

Before implementation, `pnpm test` passed 40 Node tests with zero failures and one pre-existing opt-in decoded-audio signal check skipped. `pnpm lint` and `pnpm build` exited 0. After engine, interaction and review fixes, the complete suite passed 42 tests with zero failures and the same optional audio skip; lint and build exited 0. Final feature-branch command summaries are retained in `medic-feature-checks.txt`.

New Medic combat and interaction checks were compiled and observed failing before implementation. The cancelled-aim regression, poison-doomed enemy preview and dedicated self-heal animation checks were each observed failing and then passing after their correction. The actual Chrome reduced-motion check exposed an impact animation overriding the shared reduced-motion CSS; the shared override was strengthened rather than removing the check.

## Acceptance mapping

| Requirement | Evidence |
| --- | --- |
| 4 HP, 3-step movement, 4-step lobbed range | `src/medic.test.ts`: real construction, reachable cells, maximum range, intervening mountain and move-before-action rejection. |
| Three shared darts, no fourth ranged action | Mixed heal/poison sequence in Medic tests and Chrome; forecasts and invalid attempts preserve resources. Reinforcement tests verify a new Medic arrives with three darts. |
| Immediate +2 heal capped at maximum, full-health rejection | Engine tests cover ally, self, occupied building and budget preservation; Chrome verifies actual HP and feedback. |
| Free-of-darts contact and self-heal, including zero stock | Engine and Chrome cover self, adjacent ally and enemy; support still consumes its ordinary action. |
| Stacking poison refreshes all stacks for three enemy turns | Engine checks mixed dart/melee applications and movement; Chrome checks stacking, renewal, exact n/n+1/n+2 ticks and no fourth tick. |
| Poison before attacks, defeat and objectives | Engine checks poison-doomed locked attacker cannot attack, forecasts are pure, resumed iterators do not tick twice, and player damage fails the relevant secondary objective. |
| Units inside buildings, no building effects | Engine and Chrome check ranged/contact/self support without changing building HP or applying building poison. |
| Existing unit identities and availability preserved | Scenario/deployment/reinforcement tests retain all four original roles and add Medic, including deterministic Pusher selection. |
| Enemy AI and preview integration | Engine tests verify enemy healing and pure forecasts. Chrome verifies enemy Medic healing-target descriptions. |
| Selection, keyboard, touch, aiming cancellation and undo | Medic interaction and Chrome tests cover active aim, Escape restoring selection/deselection and undo, A-key self-heal, and touch click at 390px. Existing tactical scenarios retain their behavior assertions. |
| Coherent artwork and inward self-heal | `docs/artwork/medic/` retains actual concept, reference, isometric base, ordinary animation source, self-heal source, contact sheets, GIF and geometry audits; exact prompts in `docs/artwork-prompts.md`. Parent inspected both contact sheet and self-heal atlas. Chrome verifies selected frames and sprite sources during playback. |
| Isometric board, flat HUD and responsive display | Chrome Medic scenario checks 390px layout; existing isometric, sizing, facing, bridge, selection and movement scenarios check established rendering behavior. |
| Reduced motion, feedback and cancellation | Dedicated self-heal and poison stages use existing playback; Chrome checks no dart motion in reduced mode and static support impacts. Existing arrival/movement/combat scenarios exercise cancellation and reset. |

## Artwork geometry

`src/assets/medic-animations.png`: 1086×362 RGBA, six 181px columns and two team rows. Idle, attack and hurt each have two drawn frames. `src/assets/medic-self-heal.png`: 362×362 RGBA, two self-directed poses per team. Source geometry audits report transparent cell boundaries and a visible foot baseline at local y=169 in every frame. `sips` independently confirmed dimensions and alpha for both runtime files. No existing atlas was overwritten.

## Browser verification

Google Chrome ran the real Vite browser fixtures. Native computer control timed out, so final automated verification uses an isolated headless Google Chrome profile with its local test/debug protocol. It does not use another browser or modify a user's browser profile. Temporary profiles and diagnostic results stay in this plan's ignored workspace until final evidence is copied here.

The Medic scenario passed all nine checks in normal motion; the individual check results are in `medic-chrome-normal.txt`. Both final full Chrome passes are green: **19/19 normal motion and 19/19 reduced motion**, including all nine Medic checks in each. Exact per-scenario results are retained in `medic-browser-normal.txt` and `medic-browser-reduced.txt`. Desktop, 390px and actual self-heal captures are `medic-board-desktop.png`, `medic-board-mobile.png` and `medic-self-heal.png`; measured layout is in `medic-layout.json` (390px document width, projected map matrix, flat HUD).

Short animation stages are observed using `MutationObserver` before the action. The earlier polling-only test missed a completed dart flight; the actual dart, curved path, no-grenade and reduced-motion assertions remain in place.

Existing browser fixtures were adapted to the established move-before-action controls: bridge exit refreshes source selection after resetting its movement in the fixture; outline deselection uses Escape; the secondary-objective collateral scenario validates movement before firing. The exact health-bar assertion now includes the additional Medic. Shared movement validation selects by exact board coordinates, preserving scenarios with several units of the same type. The test server excludes its ignored `.superpowers` directory from file watching: observed temporary Chrome HTML artifacts previously triggered reloads of live test documents; a probe HTML file no longer caused a reload after the fix. No behavior assertion was removed or relaxed.

## Decisions and limits

- Medic follows the existing shared two-team registry and both mission modes; there is no purchase/economy or save system to extend.
- Healing does not cleanse poison; normal damage/objective accounting applies. No new shield or cleanse mechanic was introduced.
- The authored example places Medic at `[8][1]` to keep the original Pusher route free.
- No new runtime dependency or sound asset. Support feedback reuses the existing sound settings and clips.
- The optional decoded-audio signal test was not enabled. Other browsers and physical touch hardware were not tested.

## Local integration

The plan and implementation were locally squash-merged into `main` as `653a4c6` (`feat: add medic unit`). Required checks were then rerun on main: `pnpm test` passed 42 tests with zero failures and the same one optional audio skip; `pnpm lint` and `pnpm build` exited 0. Exact summaries are in `medic-main-checks.txt`. The final validation-record commit changes documentation only; the application and test source trees remain identical to the verified implementation commit. The plan branch is retained; no push or publication occurred.

The clean starting checkout allowed an in-place plan branch inside the requested workspace; no additional worktree or external repository was created.
