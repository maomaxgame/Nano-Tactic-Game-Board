# World-map and final-boss music implementation plan

> Execute task by task with `superpowers:executing-plans`; use TDD for controller and screen-routing changes.

**Goal:** Play the supplied world-map and final-boss BGM in their respective contexts, with no music in the main menu.

**Branch:** `maxime_a/2026_11_14/15h04_feature_context_music`

**Base commit:** `e3b23cd9cc9ea42b7844606ccdbccdee0e275ec6`

**Spec / original request:** `../documents/my_request/request_model.md` from the application root: integrate `menu-map-monde-bgm-v1.mp3` for world-map mission selection and `battle-boss-bgm-v1.mp3` for the final boss only. The main menu must remain silent. Keep ordinary/mini-boss music, SFX, settings, lifecycle behavior and UI.

**Architecture:** Extend the existing `BattleMusic` controller to select one of three tracks atomically through `setPlaying(playing: boolean, track?: MusicTrack)`. Keep one context, gain and active source; cache files and decoded buffers per track. Capture the selected track before asynchronous loading and reject stale playback after every await. Route from actual visible screens and `game.mission.objective`, not picker state.

**Tech stack:** Existing TypeScript, Vite and Web Audio; Node.js v24.3.0, installed pnpm v10.23.0 (package declares 10.20.0). No dependency changes.

## Scope and decisions

- `MusicTrack` values: `battle`, `world-map`, `boss`. Existing no-argument preload and `setPlaying(true)` retain battle behavior.
- Copy the supplied MP3s unchanged to `src/assets/music/`; retain original source files. Use Vite `new URL(..., import.meta.url)` assets.
- World-map BGM continues without stopping or restarting through its contextual dialogs and the pre-mission character/team selection opened from the world map. Returning from team selection to the map keeps the same active source. Switching to combat selects its appropriate track; the main menu and Test-mode selection remain silent.
- Final-boss music starts when its combat screen becomes active, including deployment, matching existing battle music timing. Mini-boss missions retain ordinary battle music.
- Main menu, results, hidden document and page exit stop BGM. Returning to an active screen restores its correct track without overlap.
- Preserve current volume, independent BGM/SFX switches and existing persistence behavior. Do not add saved audio preferences, fades, controls, dependencies or unrelated refactors.
- No unresolved blocking decisions. Work in the clean existing checkout on the task branch; no extra worktree needed.

## Files and review focus

- Modify `src/music.ts`, `src/main.ts`, `src/music.test.ts`, and `tests/fixture.html` (forward the new track argument in existing instrumentation).
- Add both MP3 assets and a focused browser scenario using the existing browser fixture server; extend fixture instrumentation only as needed to exercise real app transitions.
- Review rapid A → B → A transitions, out-of-order load/decode completion, failures from obsolete tracks, muted/zero-volume context switches, and visibility changes during loading. Add controller/browser assertions for these cases.
- Existing browser regressions: `music-integration.html`, `battle-music.html`, `audio-options.html`, and affected world-map/campaign flows. Preserve their behavior assertions.

## Task 1: Track-aware controller and asset delivery

- [x] Extend the existing audio harness with distinguishable track buffers and deferred loads. Add assertions for switching all three tracks, stopping the previous source, reusing each cache, stale loads, failures and settings across switches.
- [x] Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/music.ts src/music.test.ts && node .test-dist/music.test.js`; confirm the new track assertion fails before implementation.
- [x] Add track URLs and per-track loading state; keep a single active source. Default loader accepts `MusicTrack`, and existing injected argument-free loaders remain compatible. Stop the old source before changing tracks and guard asynchronous completion against the captured track.
- [x] Copy the two MP3s, run the focused command again and confirm all controller assertions pass.

## Task 2: Screen routing and browser proof

- [x] Add a browser test covering silent menu → map → ordinary battle → map → boss battle → result → silent menu, mini-boss music, team selection, mute/volume, visibility and rapid navigation. Exercise actual screen controls and the existing economy fixture where deterministic mission completion is needed.
- [x] Run the new scenario in muted headless Google Chrome before routing changes; confirm failure because the map has no BGM.
- [x] Update `syncMusic` to choose world-map/boss/battle or silence from visible screen state. Call it when closing the map and opening team selection as well as existing lifecycle points. Ensure main-menu visibility takes precedence.
- [x] Forward track arguments through existing test instrumentation. Run new and existing affected browser scenarios in Google Chrome with `--mute-audio`; inspect the actual game screen and retain evidence under `../documents/validation/bgm/`.

## Task 3: Validate and integrate locally

- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; require no new failures. Baseline: all commands passed, 54 test entries, 53 passed and one pre-existing opt-in SFX signal check skipped.
- [x] Check source/copied/built MP3 hashes and HTTP delivery from the production preview. Confirm both new URLs resolve and decode in Chrome without runtime errors.
- [x] Review the whole change, resolve substantive findings with regression checks, and commit implementation on the plan branch.
**Final integration gate:** Merge latest local `main` into the plan branch and rerun required checks. Squash merge into local `main` per `readme_flow_implement.md`, retain the task branch, and verify resulting `main` with the same commands and browser scenarios. Do not push or publish.

## Evidence

Baseline logs: `../documents/validation/bgm/baseline-{test,lint,build}.log`. Record TDD, branch/main command results, browser reports and production asset evidence alongside these logs. Report actual verification and any remaining limits at completion.

Branch evidence: all six targeted Chrome scenarios passed (30 reported result groups, including a scenario covering 44 mission cards); the production build served all three exact MP3s with HTTP 200, decoded each once, stopped on a real background-tab transition, and played the correct tracks for ordinary, mini-boss and final-boss missions. One shared AudioContext, no runtime errors. Independent review approved without findings. Final local-main results are recorded in `../documents/validation/bgm/verification.json` after the integration gate.

## Follow-up: continuous map music during character selection

User clarification: the world-map BGM must continue throughout character selection before a mission. The prior decision to silence this dialog is superseded.

Files: `src/main.ts` (`syncMusic`), `tests/context-music.html`, and the request document outside the application repository. Keep the existing controller and all other audio behavior.

1. Update the browser regression to require the exact same active source when opening character selection and returning to the world map, then confirm it fails before changing routing.
2. Include an open team dialog with a selected world mission in the world-map audio context. Keep the main menu and Test-mode picker silent; preserve correct ordinary/mini-boss/final-boss tracks when launching.
3. Check mute and hidden-tab behavior while selecting characters, then run `pnpm test`, `pnpm lint`, `pnpm build` and muted Google Chrome scenarios `context-music`, `music-integration`, `audio-options` and `menu-flow`. Reuse the branch and locally squash into `main` after checks pass.

Validation evidence for this clarification: `../documents/validation/bgm-team-selection/` and `../documents/validation/bgm/team-*-browser.json`.
