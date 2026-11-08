# Enemy Opening: Move and Announce

**Branch:** `maxime_a/2026_11_08/23h37_fix_enemy_opening`

**Base commit:** `b1a29e5fe2f9a9a5641c2ffc2b83770f55d872e3`

## Request and behavior

After deployment confirmation, enemies get the opening turn but only move into position and plan their next attacks/actions. They must not attack, push or otherwise resolve offensive actions before the player has had a turn. The player then sees their announced actions and can respond. After the player ends that first turn, resolve the advertised enemy actions through the existing combat sequence.

Keep turn 1 / completed rounds 0, full player actions, mission/wave/fire clocks, deployment controls, restart cancellation, forecast accuracy, ordinary enemy combat, isometric presentation, audio controls and accessibility. Movement retains existing terrain rules. Enemies already in a useful position may stay there. No new phase, new AI algorithm, artwork or dependency.

## Files and call paths

- `src/game.ts`: `startBattle` → `enemyTurnActions` opening branch; preserve `enemyMovementPath`, end-of-opening forecast planning and ordinary combat.
- `src/tactical-flow.test.ts`: adapt the old immediate-opening-attack expectations; add all-role no-offense, structure/fire preservation and forecast-to-first-normal-attack checks.
- `src/main.ts`: opening feedback and deployment confirmation copy must describe positioning/planning rather than immediate attacks.
- `tests/deployment.html`, `tests/tactical-flow.html`: preserve placement/input/clock checks, expect intact initial units and assert readable, accurate enemy forecasts after opening.
- Existing `src/enemy-ai.test.ts`, `src/fire.test.ts`, `src/mission.test.ts`, `src/secondary.test.ts` and Chrome enemy-AI/hover/combat-preview/mission scenarios cover shared behavior.

### Task 1: Test and implement the opening rule

- [x] Establish the `pnpm test` baseline.
- [x] Write focused failing engine checks: distant enemy movement; no offensive actions from Cutter/Rifle/Grenade/Pusher even against a 1-HP ally; unchanged player/building/forest state and clocks; visible immutable forecasts; first normal enemy turn executes its advertised action; terminal combat still stops correctly after the player gets control.
- [x] Compile with the existing test compiler and run `.test-dist/tactical-flow.test.js`; confirm failures against the current opening attack.
- [x] Skip only offensive resolution during `opening`; reuse movement, player handoff and planning. Preserve normal enemy turns.
- [x] Adapt browser expectations and feedback copy; assert no opening damage, announced attacks visible to the player and ordinary actions still execute after their turn.
- [x] Run focused engine tests, full `pnpm test`, `pnpm lint` and `pnpm build`.

### Task 2: Verify and integrate locally

- [x] In Google Chrome verify deployment/tactical flow plus enemy AI, hover, combat previews and missions. Inspect opening movement and next-action information.
- [x] Obtain a fresh read-only review, fix important findings and record evidence.
- [x] Commit on the plan branch, integrate latest local `main`, squash merge locally and retain the branch.
- [x] Verify resulting `main` with test/lint/build and the two affected browser scenarios; report the squash SHA and any limitations.

## Evidence

- Baseline `pnpm test`: 40 passed, zero failed, one existing opt-in decoded-audio check skipped.
- Focused engine RED: three checks failed on live opening attacks, building/forest damage and lethal damage before the player got control.
- GREEN: all ten tactical-flow assertion groups passed, along with deployment, enemy AI, fire, mission and secondary-objective modules. The four enemy roles leave an adjacent 1-HP ally alive and unmoved; opening preserves structures/forest/clocks; the first normal enemy attack equals the displayed forecast.
- Full `pnpm test` after the change: 40 passed, zero failed, same one opt-in audio skip. `pnpm lint` and `pnpm build` passed.
- Chrome focused suite: **PASS — 6/6 browser scenarios (normal motion)**: deployment (6 groups), tactical flow (7), enemy AI (4), enemy hover (8), combat preview (8), missions (10).
- Browser checks verify full Rifle health 7 at player turn 1, visible/read-only next-attack forecast 7 → 4, and actual health 4 only after the player ends that turn. Placement, swaps, mobile controls, restart/size reset and opening cancellation assertions remain active.
- Fresh independent review: no substantive findings. The parent owns runtime appearance and full-suite verification; both are checked separately. No code or review changes outside this request.
- Production behavior changes only the live attack call in the existing `opening` phase. Normal attacks, movement terrain effects, player handoff and fresh forecasts use their existing paths; feedback describes positioning and planning.
- Local squash integration retains the branch. Final resulting-main test/lint/build and focused Chrome confirmation are rerun before the final response; the squash SHA is reported there.
- Full 18-scenario browser suite is not repeated; these six scenarios exercise the affected opening, offense, forecasts, controls and mission paths.
