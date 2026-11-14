# World map inputs and SFX Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan task by task. The user explicitly requested planning and implementation; continue after committing the plan.

**Goal:** Keep right-click navigation on the world map, dismiss mission cards without consuming the outside target's action, and give world-map controls consistent existing confirmation/back sounds.

**Branch:** `maxime_a/2026_11_14/16h17_fix_world_map_inputs_sfx`

**Base commit:** `50209ef4ce707fc60e3df8128b8a4920d5eece5b`

**Architecture:** Keep map input handling in `src/world-map-screen.ts` and remove the global map-to-menu right-click route from `src/main.ts`. Pass the existing SFX player into the map; capture enabled button activation before panel handlers replace their DOM. Preserve existing main-owned mission/team/menu-return sounds.

**Tech Stack:** TypeScript, Vite, native DOM/dialogs, existing `SoundEffects`, existing browser fixtures and muted headless Google Chrome. No new dependencies.

**Spec:** Workspace `documents/my_request/request_model.md` (from application root: `../documents/my_request/request_model.md`), including both user clarifications.

## Original request, scope and decisions

- Right-click on the world map must not return to the main menu. Preserve deliberate menu-button and Escape navigation.
- Mission cards still open on hover/focus/click. Left or right outside click closes the card first, then activates an enabled clickable target with that same click. Blank targets only dismiss. Inside-card controls remain functional.
- Sound scope is only the world map and its submenus, including mission/team selection reached from it. Main menu, settings and combat behavior stay unchanged.
- Confirm: enabled map points, service/group openers, clinic admission, recruitment, buying/selling, group upgrade/unit-slot selection, inventory page selection, install acceptance and existing mission/team selection.
- Back: card/panel X, return buttons, clinic withdrawal, install cancel and user dismissal through Escape/right-click. Blank outside-card dismissal uses back; a click that also activates another control uses that control's cue once.
- Programmatic panel/screen cleanup and hover/focus stay silent. Disabled, hidden and closed-dialog controls must not produce validation sounds.
- Preserve economy, saves, recruitment/healing/installation rules, focus restoration, keyboard/touch access, audio preferences and the existing world-map BGM gain of 0.65.
- No open blocking decisions. Inventory pagination is selection (confirm in either direction); it does not leave the submenu. Existing drag/drop behavior remains available; this request adds sounds to buttons, not hover/drag events.

## Global constraints

- Work only in the nano-tactic-board-game workspace; use local Git only.
- Preserve existing functionality and tests; do not delete, skip or weaken behavior assertions.
- Reuse `confirm` / `back` from `src/sfx.ts` and their existing MP3s. Respect SFX mute/volume and BGM independence.
- Keep map projection, artwork and UI layout unchanged. No new audio assets or dependencies.
- Use Google Chrome with browser output muted. Status melodies remain separate.
- Commit on this plan branch, integrate latest local main, validate, squash into main and verify again. Retain the task branch.

## Baseline and affected files

- Application clean on main at Base commit. `pnpm test`: 53 pass, 0 fail, 1 existing opt-in SFX signal skip. `pnpm lint` and `pnpm build`: pass.
- Existing browser baseline: `world-map`, `clinic`, `upgrades`, `economy`, `context-music`, `audio-options`; results recorded under workspace `documents/validation/request-model/` before implementation.
- Production: `src/world-map-screen.ts`, `src/main.ts`. Panel APIs, SFX assets/controller and audio settings need no changes.
- New browser regression scenario: `tests/world-map-inputs.html`, using existing `tests/fixture.html?fixture=music-context&music=tracked` to observe real main routing, native dialogs, actual audio elements and the Web Audio graph.
- Existing regression fixtures/scenarios stay intact. Add focused fixture instrumentation only if needed; avoid exposing production test-only APIs.

## Review Focus

1. Native pointer/focus/click order must not reopen a dismissed card on blank space or consume the new mission/service target.
2. Clicks on nested SVG/span content and keyboard-generated clicks must use the owning enabled button once.
3. Panel re-rendering, disabled controls and stale closed-confirmation controls must not lose or duplicate sounds/actions.
4. Nested install confirmation cancellation closes only that confirmation; programmatic cleanup stays silent.
5. Hidden-map handlers must not change main-menu/settings/combat audio; volume/mute and the existing BGM boost survive navigation.

## Task 1: Correct map card and right-click routing

**Files:** Modify `src/world-map-screen.ts`, `src/main.ts`; create `tests/world-map-inputs.html`.

**Interfaces:** Consume existing `createWorldMapScreen(host, choose, back, progress?)`, its card/panel state and native button actions. Preserve its public `open`/`close` interface; the new scenario will also exercise Task 2.

- [x] Add browser assertions: hover still opens; both outside buttons dismiss on blank targets; both outside buttons activate another mission/service with the same click; inside-card click stays open; X and Escape preserve focus; repeated right-click never returns to main.
- [x] Run `node documents/validation/request-model/browser-checks.mjs task1-red world-map-inputs` from workspace root. Expected: scenario fails on current right-click/outside-card behavior; record exact failure.
- [x] Implement dismissal before target activation, using capture where needed for native focus/click ordering. Convert right-click to existing button activation only for an outside-card clickable target. Preserve panel context-menu dismissal handlers.
- [x] Remove automatic map-to-menu behavior from the application context-menu route while preventing fallthrough into stale combat selection.
- [x] Run new scenario plus `world-map`, `world-map-cards`, `world-map-navigation`, `context-music`. Expected: every scenario reports passed, card content/actions/accessibility remain intact.
- [x] Commit `fix: preserve world map outside-click actions`.

## Task 2: Connect scoped UI SFX and verify the complete request

**Files:** Modify `src/world-map-screen.ts`, its caller in `src/main.ts`, and `tests/world-map-inputs.html`.

**Interfaces:** Append optional `playSound: (cue: 'confirm' | 'back') => void` callback after `progress` in `createWorldMapScreen`. Main supplies `cue => sounds.play(cue)`; existing standalone fixture callers may retain silent defaults. Do not duplicate main-owned `#world-launch`, `#world-back` or team routes.

- [x] Add exact one-cue assertions for every spec table row, map points/openers, both inventory page buttons, nested child clicks, X/return/Escape/right-click and mission/team transitions. Assert healing/refund, recruitment, buy/sell and installation still occur once. Cover disabled and stale closed-dialog no-ops.
- [x] Add native backend assertions for muted and zero-volume service actions, preserved BGM source/gain, no hover sounds, and no sounds from programmatic panel cleanup.
- [x] Run new scenario before implementation. Expected: missing service/map cues fail, while Task 1 assertions pass.
- [x] Wire map button sounds in capture phase, guarding hidden/disabled/closed controls. Route native dialog cancel/context-menu dismissal and card Escape exactly once; leave programmatic close silent.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` from application root. Expected: all required checks pass, only existing opt-in signal test skipped.
- [x] From workspace root run `node documents/validation/request-model/browser-checks.mjs branch world-map-inputs world-map world-map-cards world-map-navigation world-map-viewport clinic upgrades economy context-music audio-options music-integration`. Expected: every scenario reports passed; inspect scenario results, not server startup alone.
- [x] Run trusted Chrome mouse/keyboard checks for outside clicks, service activation, focus and nested confirmation dismissal. Inspect desktop/mobile map/card/dialog presentation. Record results/screenshots under workspace `documents/validation/request-model/`.
- [x] Commit `fix: connect world map menu sound effects`.

## Completion and integration

- [x] Request one fresh whole-branch review against this plan and the source request. Resolve important findings with focused red/green regression checks; record any limitations.
- [x] Merge latest local `main` into the task branch; inspect changes since Base commit. Rerun required checks after any integration changes.
- [x] Record validation and acceptance evidence in `docs/validation/world-map-inputs-sfx.md`; update this plan's completed checkboxes. Commit documentation on the task branch.
- [ ] Switch to local main, squash this task branch, commit `fix: correct world map clicks and menu sounds`. Keep task branch.
- [ ] On resulting main rerun `pnpm test`, `pnpm lint`, `pnpm build` and the affected Chrome scenarios; verify clean status and retained branch.
- [ ] Stop only task-owned server/browser processes. Report behavior, evidence, limits and squash SHA; mark the goal complete only after the full acceptance audit.

Post-squash verification is recorded in workspace documents/validation/request-model/main-checks.json and main-browser.json; the final report identifies the resulting main commit.
