# HUD clarity and coherent poison feedback implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task, with a fresh whole-branch review before integration.

**Goal:** Simplify the French HUD, preserve every tactical control and information, and make poison immediately recognizable on the isometric board.

**Branch:** `maxime_a/2026_11_09/13h29_feature_hud_status_clarity`

**Base commit:** `1982c79aab8c4e1269873d5e072d28ab0df34ca3`

**Architecture:** Keep the existing TypeScript string renderer, CSS, game state and combat playback. Restyle existing panels and status markers; retain reinforcement history inside settings. Remove the aim toggle while retaining automatic action targeting and deliberate friendly fire through existing keyboard inputs plus a touch long press.

**Tech Stack:** TypeScript, CSS, Vite, Node test runner, existing HTML browser fixtures in Google Chrome; no new dependencies.

**Spec:** `../documents/my_request/request_model.md` (relative to repository root), including all five screenshots and the subsequent acceptance of the displayed cartouche position. Workflow: `../readme_flow_plan.md`, then `../readme_flow_implement.md`.

## Original request and scope

Implement every section of the spec: French text/PV; compact roster and removal of the left reinforcement report; wider selected cartouche with short descriptions, no repeated PV/readiness, and the displayed position accepted by the user (no additional offset); removal of Viser/Annuler la visée; clear primary/secondary objectives; readable persistent poison, subtle motion and synchronized numeric information.

Preserve deployment, movement, staying, undo, targeting, friendly fire, Medic support, cancellation, keyboard/touch controls, enemy intents/order, health, darts, reinforcement mechanics/history, mission progress, settings, results, and accessibility. Exclude game balance/rule changes, new unit artwork, unrelated architecture changes, dependencies, deployment, and remote Git operations.

## Global constraints

- Work only in this nano-tactic-board-game workspace; local Git only.
- Keep board 2D isometric and screen-space UI flat, including responsive layouts.
- Reuse existing artwork and status symbols. Procedural status accents complement existing sprites; no new map object or sprite sheet is introduced.
- Same mechanic uses consistent colors, symbols, vocabulary and animation across previews, impacts, persistent status and panels; keep team/selection cues distinct.
- Preserve meaningful information, accessibility, all existing controls and behavior assertions. Reduced motion retains a clear static state.
- Use existing two-space indentation and single-quoted TypeScript without statement semicolons.
- Validate with `pnpm test`, `pnpm lint`, `pnpm build` and real Google Chrome fixture results, not server startup alone.

## Decisions and assumptions

- The five captures show the current game, not a target mockup. Keep its restrained dark panels and existing art direction.
- Use a responsive cartouche around 280px wide, capped to the viewport. Keep the displayed position accepted by the user, with no additional offset and its lower edge reachable on every supported layout.
- Compact readiness uses two labeled/icon status indicators; their full meaning remains accessible. Health values, ammunition, phase completion and active effects stay available.
- Reinforcement report has unique cancellation/history information, so move the existing details element into settings rather than delete its data.
- Removing explicit aim otherwise removes touch-only deliberate allied fire. A touch long press on an allied target will provide that action, with a concise instruction; ordinary taps still select allies. Preserve A/Shift-click and Escape/right-click.
- Poison uses the existing skull/status identity in a compact high-contrast badge near the health bar, plus small contained particles. Application, tick and persistent state share a restrained poison color. No game-state mutations for display.
- No unresolved product decisions block implementation.

## Review focus

1. Ordinary allied selection must never fire accidentally; explicit keyboard/touch friendly fire still works after movement and never bypasses phase 1.
2. Narrow and short screens must keep roster, cartouche, deployment, settings and bottom controls reachable without overlap.
3. Poison follows a moving unit, refreshes stacks, expires cleanly, disappears on defeat, works for both teams and remains readable without motion.
4. Reinforcement terrain cancellation, blocked-spawn health changes and arrivals remain readable from settings and reset for a new match.
5. Translation must preserve numeric amounts, timing, death/building distinctions, range and collateral/push information in visual and accessible previews.

## Task 1: Baseline and French tactical text

**Files:** `src/interaction.ts`, `src/main.ts`, `src/game.ts` (`unitStatus`), `src/map.ts` (`describeCell`), `src/selection.ts` (empty accessible label); affected existing `src/*.test.ts` and browser text assertions.

**Interfaces:** Preserve exported function names, signatures, return object shapes and rule behavior. Text functions produce French labels; `battleResult` labels become `Victoire | Défaite` consistently with rendering.

- [x] Read all five captures and map affected capabilities to existing tests.
- [x] Run baseline `pnpm test`, `pnpm lint`, `pnpm build`; save results under `../documents/validation/hud-status-clarity/`. Run the existing browser regression suite in Chrome.
- [x] Add focused expectations for French previews, live announcements and `PV`, including healing, poison, blocked push and collateral damage. Confirm meaningful failures against current English output with `pnpm test`.
- [x] Translate displayed and accessible strings, retaining game terms/numbers and internal identifiers. Update translation-dependent expectations without reducing their behavioral checks.
- [x] Run `pnpm test` and `pnpm lint`. Commit this coherent text change.

## Task 2: Compact HUD and direct action controls

**Files:** `src/main.ts`, `src/style.css`, `tests/tactical-flow.html`, `tests/tactical-readability.html`, `tests/forest-fire.html`, `tests/missions.html`, new `tests/hud-clarity.html`, `tests/browser-checks.html`; fixture setup only if needed.

**Interfaces:** Keep existing panel IDs, roster datasets, health meters and game functions. Remove `#aim-toggle`; preserve `aiming` automatic state, A/Shift-click and existing cancellations. Keep `#wave-report`/`#wave-report-detail` inside `.settings-menu`.

- [x] Add failing browser checks for no aim toggle, accessible compact readiness, no repeated cartouche PV/readiness, retained movement/range/darts, objective hierarchy, report access via settings, and responsive panel bounds.
- [x] Add touch checks: ordinary allied tap selects; long press deliberately attacks only after movement; drag, pointer cancellation and release before threshold never attack; no duplicate synthetic click after a successful hold.
- [x] Observe failures in Chrome before product changes.
- [x] Make mission hierarchy explicit with short headings and distinct visual markers while preserving IDs/live regions/countdowns/progress.
- [x] Compact roster using existing portraits, uniform health bars and two distinguishable readiness indicators; retain full accessible labels, deployment state, darts and effects.
- [x] Widen/restyle cartouche, shorten descriptions, remove duplicate health/readiness and aim button; keep the accepted position without an extra transform and reserve responsive space.
- [x] Move reinforcement history into settings, preserving upcoming-wave announcements and board warnings.
- [x] Add the minimum touch hold handling, cancelling pending hold on movement/release/cancellation/reset; preserve all ordinary selection/keyboard behavior. Update obsolete aim-button fixture checks to observable behavior, keeping friendly-fire/cancellation coverage.
- [x] Run new HUD fixture plus tactical-flow/readability, forest-fire, missions, deployment and selection in Chrome. Run `pnpm test`, `pnpm lint`, `pnpm build`; commit.

## Task 3: Coherent poison feedback

**Files:** `src/main.ts`, `src/style.css`, `tests/medic.html`, `tests/hud-clarity.html`, `tests/browser-server.mjs` if a deterministic poisoned visual setup is needed.

**Interfaces:** Continue reading `GameUnit.poisonDamage` and `poisonTurns` from displayed snapshots. Reuse `.unit-poison`, `unitEffectsText`, poison strike stages and existing movement/impact playback; no rule changes or new exported service.

- [x] Extend checks for readable damage and remaining turns, matching accessible description, both teams, movement attachment, expiry, defeat, noninteractive effects and normal/reduced motion; confirm new display checks fail before changes.
- [x] Restyle the existing poison badge with a shared poison palette and recognizable icon; add small local particles to its attached unit group. Keep health, sprite, team and intent readable.
- [x] Use the same palette for application/tick feedback, previews and roster/context poison information. Ensure reduced-motion CSS suppresses particles while preserving the badge.
- [x] Verify real poison stacking/ticks/expiry through existing Medic scenario and new focused cases, including multiple affected units and movement; capture normal/reduced and narrow layouts in Chrome.
- [x] Run required commands and affected browser scenarios. Commit.

## Task 4: Whole-scope verification, review and local integration

**Files:** Plan progress and `docs/superpowers/validation/` report/screenshots as appropriate; only product/test fixes justified by verification or review.

- [x] Run complete browser suite, adding HUD clarity and tactical-readability to its list; run relevant battle-feedback/audio/settings checks separately when not included.
- [x] Verify normal and reduced motion and desktop/narrow/short layouts in Google Chrome; provide captures of final HUD/poison.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, inspect outputs and record results with requirement-by-requirement acceptance evidence.
- [x] Request a fresh whole-branch review on an allowed model (GPT-6.1 Terra xhigh or GPT-6.1-Sol high), covering the five review-focus conditions. Resolve material findings, rerun affected checks and commit.
- [x] Integrate latest local `main` into the plan branch. Rerun required checks after any integration change.
- [x] Squash merge locally into `main` only after all acceptance criteria pass; keep the plan branch. Use `feat: simplify tactical HUD and poison feedback` with no attribution.
- [x] Verify resulting `main` with `pnpm test`, `pnpm lint`, `pnpm build` and relevant Chrome scenarios. Report behavior, results, captures, limitations, plan path, branch and squash SHA. Mark the goal complete only with this evidence.

## Acceptance criteria

- Every displayed health reference uses PV and the affected interface/accessible announcements are French.
- Roster is visibly smaller while still showing per-unit health, movement, action, selection, effects and ammunition.
- No reinforcement report remains in the left panel; complete history is reachable through settings.
- Selected cartouche is wider, concise, free of duplicate PV/readiness and obsolete aim buttons, with the accepted position (superseding the initial 25% offset) and no inaccessible content.
- Existing deployment, movement/action gating, staying, undo, ordinary ally selection, deliberate friendly fire, support and cancellation remain usable by mouse, keyboard and touch.
- Main and secondary objectives and their progress are immediately distinguishable, still in the upper-left panel.
- Poison is obvious without selection, coherent across application/ticks/persistence/info, follows units, updates/clears correctly, never blocks input and remains understandable with reduced motion.
- Isometric map, flat HUD, settings/audio/results and all existing behavior assertions are preserved; tests, lint, build and real browser checks pass.

## Execution evidence

Baseline: unit suite 42 passed, 1 existing optional audio-signal skip; lint/build passed; Chrome 19/19 original scenarios. Focused French/PV, HUD, poison, history and geometry checks were observed RED then GREEN.

Final branch: unit suite 42 passed, 0 failed, 1 existing optional audio-signal skip; lint/build passed. Chrome normal motion 22/22; native reduced motion 22/22, followed by the final focused reduced HUD 3/3. Separate real-audio options 5/5 and battle-feedback 10/10 passed. Both panel ResizeObserver callbacks defer layout writes to avoid crossed resize notifications.

Fresh whole-branch Terra xhigh review: cartouche offset clarified by the user, history visibility/summary width fixed, root language set to French. All material findings resolved; no minor findings deferred. Keyboard-only failures after closing DevTools disappeared when Chrome was reactivated, without product changes.

Requirement mapping and three native Chrome captures: [validation report](../validation/hud-status-clarity/README.md). Full command logs remain in `../documents/validation/hud-status-clarity/` outside the application repository.

Local integration: latest local main merged into the feature branch without conflicts; implementation squash `f95efc92bd1cc9d0151e66fa662f48c03c971341`. The resulting main passed unit tests (42 passed, 1 existing optional skip), lint, build, Chrome HUD 3/3 and poison 3/3, followed by visual inspection of the Medic showcase. The plan branch is retained. Final plan/report updates add documentation only; no product code changes after verification. No deployment or remote Git operations.

### User clarification during implementation

After seeing the Medic cartouche in the live Chrome capture, the user replied « c’est ok pas besoin ». The displayed position is accepted; no additional downward offset is needed. The spec, CSS and geometry checks are updated accordingly. This supersedes the initial 25% requirement, rather than claiming a cancelling bottom/transform combination implements it.
