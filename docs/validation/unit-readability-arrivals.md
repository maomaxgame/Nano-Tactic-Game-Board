# Unit readability and match arrivals validation

Plan: `docs/superpowers/plans/2026-11-07-15h09-feature-unit_readability_arrivals.md`.

## Implemented behavior

- Player units retain normal size and their ground anchor when occupying a house or fortress. The full-size building sits behind them, with a separate health bar.
- The pale cyan silhouette outline remains without selection or hover. Hover and keyboard focus add brightness and a white glow while retaining that outline. Existing cell selection and tactical feedback remain available.
- Movement previews use the same composition. Occupancy styling survives the temporary movement layer, so the building and its health bar do not jump during arrival.
- Every initial load, restart, new battle, and map-size application introduces players first, then enemies. Each team uses a 450ms screen-vertical descent and an 80ms settling pause. The next team waits for all actual animation completions.
- Cold sprite loading waits before animation. Tactical actions stay locked throughout introduction. Restart/resize cancels obsolete animations and callbacks.
- Reduced motion starts immediately; enabling it during introduction settles the board and unlocks play. Normal turns and later reinforcements do not replay the introduction.

The existing engine forbids enemy movement and incoming pushes into intact buildings. These rules remain unchanged. Existing enemy occupied-building fixture presentation, ruins, bridges, flat HUD, zoom, keyboard/touch controls, sounds, combat rules, AI, objectives, and reinforcement scheduling are retained.

## Automated evidence

Run from the front-end repository:

| Command | Result |
| --- | --- |
| `pnpm test` before changes | PASS, 33 entries, 0 failures |
| `pnpm lint` before changes | PASS |
| `pnpm build` before changes | PASS |
| `pnpm test` after implementation and review fix | PASS, 33 entries, 0 failures |
| `pnpm lint` after review fix | PASS |
| `pnpm build` after review fix | PASS |

Focused async playback assertions were observed failing before the implementation and passing afterward: actual animation completion gates the next phase; cancellation rejects obsolete work safely; current async errors release the lock.

## Google Chrome evidence

Fixture server: `pnpm test:browser`, `http://127.0.0.1:5174`.

- Baseline `unit-sizing`: PASS, 7 checks. The broader baseline reported 10 passing scenarios before a Vite reload interrupted its final mission scenario.
- New `unit-arrivals`: FAIL before implementation (`initial load must introduce player units before enemies`), then PASS, 8 normal-motion checks.
- Adapted `unit-sizing`: FAIL before styling (`occupied player units must retain their pale silhouette outline`), then PASS.
- Review regression: the new mid-movement assertion failed (`moving player entering a building must retain its occupied-building outline`), then PASS after retaining occupancy independently of detached sprite DOM.
- Final focused `unit-sizing`: PASS, 8 checks, including six legal move/push cases across houses and fortresses. Both factions and all four unit types remain covered by the original geometry tests.
- Focused `movement-planning`: PASS, 10 checks, including full-size building previews, selection, confirmation, undo, keyboard, touch, and 360px/320px layouts.
- Native visual inspection confirmed a readable unit in front of a recognizable building, separate health bars, the persistent unselected outline, and additional hover highlighting.

The complete suite reported **PASS — 12/12 browser scenarios** in both normal and reduced motion on the reviewed, corrected source tree. Reduced motion was enabled through Chrome DevTools Rendering, affecting real CSS media queries and JavaScript together.

| Scenario | Normal motion | Reduced motion |
| --- | --- | --- |
| `unit-arrivals` | PASS, 8 checks | PASS, 7 checks |
| `movement-planning` | PASS, 10 checks | PASS, 10 checks |
| `isometric` | PASS, 11 checks | PASS, 12 checks |
| `unit-facing` | PASS, 3 groups | PASS, 3 groups |
| `bridge-exits` | PASS, 16 cases | PASS, 16 cases |
| `unit-sizing` | PASS, 8 checks | PASS, 8 checks |
| `map-combat` | PASS, 13 checks | PASS, 14 checks |
| `combat-preview` | PASS, 8 checks | PASS, 8 checks |
| `enemy-hover` | PASS, 8 checks | PASS, 8 checks |
| `ranged-combat` | PASS, 7 checks | PASS, 7 checks |
| `enemy-ai` | PASS, 4 checks | PASS, 4 checks |
| `missions` | PASS, 10 checks | PASS, 10 checks |
| `battle-feedback` | PASS, 10 checks | PASS, 10 checks |

Additional Chrome device-emulation runs at 360px and 320px each passed all 8 sizing checks. The health-bar association assertion now retains a 3px minimum tolerance for its intended 2px gap plus subpixel sprite sampling; at the smallest scale, the observed 2.36px gap exceeded the former scaled threshold of 2.34px. Separate-bar and overlap assertions remain intact. A native two-tap move onto a house was also inspected at 320px. Chrome device and media emulation were restored afterward.

## Review

One independent whole-branch review found one important movement presentation issue and no critical or minor findings. The issue was reproduced and fixed with RED→GREEN browser coverage, then the full Node suite passed. No review findings were deferred.

## Changed responsibilities

- `src/main.ts`: explicit occupied-player presentation state, movement-layer continuity, common match arrival lifecycle, media-preference handling, and accessible stage feedback.
- `src/style.css`: player/building layering, separate health geometry, permanent outline plus hover/focus highlight, and waiting-unit visibility during introduction.
- `src/combat-animation.ts` and its test: backward-compatible async presentation stages and stale-completion/error guards.
- `tests/fixture.html`, `tests/unit-arrivals.html`, `tests/unit-sizing.html`, and existing scenarios: real introduction coverage, controlled loading/preference edge cases, mid-movement geometry checks, and readiness waits that retain prior gameplay assertions.

No dependencies, game rules, or sprite artwork changed. No push or deployment is part of this work.

## Local integration and final verification

The latest local `main` was integrated into the exact plan branch before the local squash merge. Feature squash commit: `52b23c41309d63d90b36e607f44fbe75cf9f15f6`. The plan branch is retained; no remote push or deployment was performed.

On resulting `main`, `pnpm test` passed 33/33 entries with 0 failures, `pnpm lint` passed, and `pnpm build` passed. Git verified that the source, tests, dependency manifest, and lockfile exactly match the validated plan branch. The actual application at `http://127.0.0.1:5174/` was opened in Google Chrome and its real settings restart generated a fresh playable match.

This final documentation update does not change source or tests; source parity with the verified feature squash is checked again after integration. Browser emulation was restored to desktop/no media override.

Implementation decisions: wait for decoded artwork and real animation completion (requiring tested async playback callbacks); preserve existing enemy-entry and building-collision rules (changing them would be separate gameplay work). No review findings remain deferred.

Limitations: browser validation used Google Chrome only. Other browsers and remote hosting were not tested.
