# Mini-boss music implementation plan

**Branch:** `maxime_a/2026_11_14/17h48_fix_mini_boss_music`

**Base commit:** `2b496bc2f4d5a978cd6a1ddd8dfc96b61f11d72b`

## Request and scope

Use `src/assets/music/battle-boss-bgm-v1.mp3` for mini-boss combats. The file is already registered as the `boss` track in `src/music.ts`. Reuse it without modifying the MP3, volume, audio preferences, ordinary combat or world-map music.

No unresolved decisions. Main and test expectations are the only code callers that change; the music controller and its tests already cover track switching, caching, lifecycle and volume.

## Implementation

- [x] Update `tests/context-music.html`: make expected track an explicit launch argument; expect `boss` for mini-boss and final boss, `battle` for ordinary combat. Check mini-boss gain remains 0.2 at 40% master volume and keep existing cache/mute/lifecycle assertions.
- [x] Run the scenario in muted headless Google Chrome before editing production. Expected: mini-boss expected boss buffer fails because current route selects battle.
- [x] In `src/main.ts`, extend the existing boss-objective condition to include `mini-boss`; add no helper, track, dependency or asset.
- [x] Verify `context-music`, `audio-options`, `music-integration`, `world-map-inputs`; run `pnpm test`, `pnpm lint`, `pnpm build`; inspect exact reported results.

## Integration and validation

Commit this plan before implementation. Commit the verified fix on its branch, obtain a focused independent review, integrate latest local main, squash into main as `fix: use boss music for mini-boss battles`, and rerun required checks on main. Keep this branch. Use local Git only.

From application root: `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm test:browser`.

From workspace root: `node documents/validation/mini-boss-music/browser-checks.mjs main context-music audio-options music-integration world-map-inputs`.

Acceptance: mini-boss/final boss use the exact existing boss MP3; ordinary combats use battle MP3; world-map boost, preferences, single-source playback and three-track cache survive transitions. Raw baseline/red/green/main results live in workspace `documents/validation/mini-boss-music/`. Browser output stays muted; no subjective listening required for track routing.

Validation before integration: 53 unit tests passed, 1 existing optional signal test skipped; lint/build passed; four muted Chrome scenarios / 32 result groups passed. Red regression failed specifically on mini-boss expecting boss track; green passed after the one-line route change. Independent read-only review: no findings. No audio asset or gain changes; no subjective listening. Post-squash results are recorded in workspace documents/validation/mini-boss-music/main-browser.json and main-checks.json.
