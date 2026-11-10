# Escort return rules implementation plan

**Branch:** `maxime_a/2026_11_11/00h13_fix_escort_return_rules`
**Base commit:** `276e58cd2b90ab8e3f60aadf178956f490d614f0`

## Request and intended behavior

Follow-up corrections to the escort implementation:

1. During the return to extraction, enemies prioritize the Civil-escorte. Return begins at the existing dialogue activation (`mission.objective === 'escort' && mission.escortActive`). If a legal attack or movement position can target the escort, it takes priority over other targets, including a lethal attack on the last soldier. Preserve existing fallback behavior when the escort cannot be targeted.
2. The Civil-escorte cannot push any allied or enemy unit. It waits whenever its next cell is occupied. The player must push or destroy a blocking enemy to open the path.

Keep all three difficulty settings, fixed-route recovery, automatic movement before enemy attacks, wave timing (first effective step = T−1; next turn = arrival regardless of waiting), defeat/extraction rules, ordinary civilian abilities, other objectives, 2D isometric projection and flat HUD unchanged. External pushes can still displace the escort. No dependencies, artwork, or new controls.

## Scope and smallest implementation

- `src/game.ts`: update shared `bestEnemyAttack` scoring using the actual impact/effects (including Medic poison, grenade splash and Pusher displacement), inherited by movement planning and previews. Preserve score positions consumed by protective pushes and guards. Remove automatic escort push eligibility and execution.
- `src/escort.test.ts`, `src/objectives.test.ts`: regressions for all five ordinary roles, moving/blocked escort, fragile alternative target, movement positioning, unreachable-escort fallback, allied/enemy blocking, player push/kill clearance and fire damage.
- `src/interaction.ts`, `src/main.ts`: remove obsolete escort-push instructions and feedback; explain that the player clears the route.
- `tests/objectives.html`: replace automatic-push scenario with real player clearance, preserving fire, movement, wave and accessibility assertions; verify announced/live escort targeting over a vulnerable soldier. Reuse `tests/enemy-ai.html` and `tests/objective-visibility.html` for compatibility.
- `../documents/my_request/request_model.md`: reconcile both new rules and their acceptance criteria with the user's latest instructions. Existing committed plans remain historical records.
- Validation report: `docs/superpowers/validation/2026-11-11-escort_return_rules.md`.

No unresolved product decision. Priority applies after activation, and fallback targets remain legal when the escort is unreachable. Preserve existing avoidance of attacks that would directly grant player extraction victory.

## Ordered steps

- [x] Establish baseline with `pnpm test`, `pnpm lint`, `pnpm build`.
- [x] Write focused attack/movement/blocking/player-clearance tests and observe expected failures before changing production behavior.
- [x] Apply the smallest shared engine correction, then rerun focused tests and `pnpm test`; adapt obsolete push assertions without weakening unrelated behavior.
- [x] Reconcile UI copy, browser scenarios and the request document. Run `pnpm lint`, `pnpm build` and actual Google Chrome scenarios `/tests/objectives.html`, `/tests/enemy-ai.html`, `/tests/objective-visibility.html`; inspect reported results and relevant visuals.
- [x] Request independent diff review, address material findings, record verification evidence and commit changes on the plan branch.
- [x] Integrate latest local `main`, rerun required checks, squash locally into `main` as `fix: correct escort return behavior`, verify resulting source and retain the plan branch. No push or deployment.

## Acceptance checks

- Every ordinary enemy role prefers the activated escort when both it and a vulnerable soldier are legal targets; preview and live resolution agree for stationary and advancing escort at every difficulty.
- Movement planning uses the same priority; blocked lines/range still allow fallback targets. Inactive escort immunity and unrelated objective AI remain unchanged.
- Neither allied nor enemy blockers are moved/damaged by the escort. Route and reinforcement calendar remain unchanged while waiting, and player clearance allows movement to resume.
- Player push/fire and ordinary attack effects still work. UI instructions describe the new rules, and browser checks preserve existing wave, route, accessibility and projection assertions.

Verification logs stay inside this workspace at `../documents/verification/escort_priority-2026-11-11/`.
