# Visual mission panels implementation plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement the tasks below in order. Track results here and in the ignored execution ledger.

**Goal:** Make victory/defeat results, secondary statuses, team health and combat objective headings readable at a glance without changing game behavior.

**Architecture:** Keep rendering in `src/main.ts` and styling in `src/style.css`. Expose the existing secondary objective label/status alongside its unchanged text, and reuse the HUD's accessible `.roster-health` meter for team cards. Exercise the real application through the existing economy browser fixture.

**Tech stack:** TypeScript, Vite, CSS, existing Node tests and HTML browser fixtures; no dependencies.

**Spec:** `../documents/my_request/request_model.md` and its four screenshots (workspace-relative). Scope: clear victory earnings and secondary success/failure, visual team HP, defeat without earnings, and a structured combat heading with visible difficulty and a dedicated turn line.

**Branch:** `maxime_a/2026_11_11/16h15_feature_visual_mission_panels`

**Base commit:** `94a0fce9c8e0f7d721d6e48fa354a97b13592658`

## Global constraints

- Only result, team and mission-objective panels change; reward calculations, saves, HP, selection, progression, controls and map projection remain intact.
- Keep exact values and all reward components accessible, including zero bonuses and saved-building count.
- Keep flat screen-space panels, existing artwork and visual language, keyboard focus and screen-reader information.
- Do not rely on color or animation alone. Add no animations or artwork assets.
- Work locally in this workspace; commit plan and implementation on this branch, then squash into local `main` after checks pass. Retain branch; no remote operations.
- Main checkout is clean. Use a dedicated branch in place; an additional worktree is unnecessary for this bounded change.

## Baseline and preservation map

- `pnpm test`: 49 passed, 0 failed, 1 optional decoded-audio signal test skipped.
- `pnpm lint`, `pnpm build`: passed.
- Chrome `tests/economy.html`: four economic test groups passed before changes.
- `tests/campaign.html`: roster health, selection limits, reduced-group bonus, return/start, persistence and continuation.
- `tests/economy.html`: exact rewards, single settlement, defeat, test mode, storage warning and continued balance.
- `tests/missions.html`, `tests/battle-feedback.html`: secondary outcome text, result reason, result sounds and continue.
- New `tests/panel-clarity.html`: structured earned/balance amounts, all reward components, objective states, health proportions and small-screen geometry.

## Review focus

- Defeat must show cause, secondary state, balance and Continue, with no earnings or bonus breakdown (user addition, screenshot at 16:17:06). Test mode must retain its own copy and must not present fabricated earnings.
- A failed secondary has a zero bonus; incomplete secondary on defeat retains its distinct status.
- Three different maximum HP values must each fill correctly; injured roster units retain exact HP.
- At 320 × 480, panels may scroll vertically but neither content nor controls may overflow horizontally.
- Result rerenders and repeated selection must not settle rewards again or change saved state unexpectedly.

### Task 1: Structured mission result

**Files:** `src/main.ts`, `src/style.css`, `src/interaction.ts`, `tests/panel-clarity.html`, `tests/economy.html`.

**Interfaces:** `secondaryObjectiveInfo(game)` additionally returns `label` and `status`; existing `state` and `text` remain unchanged. `missionEarnings` and save settlement stay untouched.

- [x] Add browser assertions for real campaign results: total 29 coins (15 primary, 5 secondary, two buildings × 2, 5 reduced-group), balance 129 after starting with 100; separately exercise failed and incomplete objectives, zero bonuses and Test mode.
- [x] Open the new scenario in Chrome and confirm it fails because structured result values are absent.
- [x] Replace result paragraphs with compact total/balance blocks, semantic reward breakdown and objective card (icon, label, short status). Only victory displays earnings and breakdown; defeat keeps balance, reason, warning and Continue. Adapt the old zero-earnings text assertion to verify absence of earnings plus unchanged balance. Add responsive styles and reuse existing focus/reduced-motion behavior.
- [x] Rerun the scenario and the existing economy browser checks. Expected: all result checks pass, existing economic behavior preserved.
- [x] Commit as `feat: clarify mission result rewards`.

### Task 2: Team health meters

**Files:** `src/main.ts`, `src/style.css`, `tests/panel-clarity.html`; preserve the checks in `tests/campaign.html`.

**Interfaces:** Existing team buttons, `data-team-unit`, `aria-pressed`, handlers and HP sources remain. Reuse `.roster-health` and `--health-fill`; add a team-specific size rule.

- [x] Extend browser assertions: full 4/4 and 5/5, injured 6/7 and 1/7; rendered ratio, meter name/value/max and visible numbers must agree. Confirm selection and start/return still work.
- [x] Run in Chrome. Expected: fail because team cards lack meters.
- [x] Render existing health data in a full-width meter on each card, with current/max PV visible and movement shown separately. Keep selected marker and existing click handling.
- [x] Run the focused scenario and existing campaign checks in Chrome. Expected: all pass, including keyboard and mobile checks.
- [x] Commit as `feat: show health bars in team selection`.

### Task 3: Combat mission heading

User addition: screenshot `../documents/my_request/Capture d’écran 2026-11-11 à 16.19.56.png`. For unlimited missions, place the entire `Tour x` on its own line; display difficulty clearly and improve objective-panel hierarchy.

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `src/main.ts`, `src/style.css`, `tests/panel-clarity.html`.

**Interfaces:** Add `missionHeading(game)` returning title, optional difficulty label, unlimited flag and turn text; keep `missionText(game)` output compatible by composing those fields. Render heading spans rather than parsing a French sentence. Existing objective conditions, countdowns and roster ResizeObserver remain unchanged.

- [x] Add unit assertions for unlimited civilian defense with all three difficulty labels, a turn beyond 100, and timed/legacy mission headings. Extend Chrome scenario to measure turn line, difficulty, long text and HUD/roster separation.
- [x] Run focused unit check and Chrome scenario. Expected: missing structured heading/turn line.
- [x] Render title, difficulty badge, unlimited indication and a dedicated unbroken turn line with restrained spacing and existing panel styling. Preserve legacy text meaning and all tactical overlays.
- [x] Run unit checks and Chrome `tests/panel-clarity.html`, `tests/hud-clarity.html`, `tests/missions.html`, `tests/difficulty.html`. Expected: no behavioral/layout regressions.
- [x] Commit as `feat: improve mission objective heading`.

### Task 4: Validate, document and integrate

**Files:** This plan, `docs/superpowers/validation/2026-11-11-visual_mission_panels.md`, panel screenshots under `docs/screenshots/`.

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Expected: no failures; optional signal test may remain skipped as at baseline.
- [x] In Google Chrome, read final results from `/tests/panel-clarity.html`, `/tests/economy.html`, `/tests/campaign.html`, `/tests/missions.html`, `/tests/battle-feedback.html`, `/tests/hud-clarity.html`, `/tests/difficulty.html`. Use `pnpm test:browser` to serve them; server startup alone is not a passing check.
- [x] Inspect and capture team/victory/defeat layouts at desktop and at 320 × 480, and combat HUD at desktop/mobile gameplay sizes. Check focus, button activation, exact values, all secondary statuses and vertical scrolling. Record evidence in the validation document.
- [x] Request one independent branch review; fix material findings with focused regression proof. Commit validation and completed plan.
- [x] Merge latest local `main` into this branch and rerun affected checks if it changed. Squash into local `main` with `feat: clarify mission panels`, preserving unrelated changes and retaining branch.
- [x] Verify `main` with `pnpm test`, `pnpm lint`, `pnpm build` and browser fixtures, then report commit, evidence and limitations.

## Decisions and exclusions

Use a compact list rather than hiding victory rewards behind a new interaction. Keep zero victory bonuses visible; hide earnings entirely on defeat as explicitly requested. Keep HP numbers inside meters to preserve precision. No animation, new map object, economy rebalance, component framework, dependency or broad refactor is needed. No unresolved product decision blocks implementation.
