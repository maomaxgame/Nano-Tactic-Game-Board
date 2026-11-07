# Audio Options Implementation Plan

> Use `superpowers:executing-plans`, focused TDD and a fresh final review. The user explicitly requested implementation.

**Goal:** Add one global audio-volume slider and an independent sound-effects mute control to the existing options.
**Branch:** `maxime_a/2026_11_07/21h54_feature_audio_options`
**Base commit:** `624fb348020e3e7c15fa6aaecdaf6cbbc2781a1d`
**Original request:** “add global audio volume control in options, add sfx mute in options too.”
**Architecture:** Extend the current music and SFX controllers with a normalized volume setter, and the SFX controller with an enabled setter. A single native range input updates both; reuse the existing music-toggle pattern for SFX.
**Tech stack:** TypeScript, native range/button controls, current Web Audio and HTMLAudio backends. No new dependencies or audio abstraction.

## Behavior and scope

- Work only inside this workspace and use local Git. Starting main is clean.
- Global range 0–100%, default 100%, scales each existing 0.5 channel level; zero silences both channels. Apply changes to playing and future audio without restarting music.
- Global volume never changes music/SFX enabled choices. SFX mute stops current effects and suppresses future cues until re-enabled; music continues independently.
- Remember choices across matches in the current page, matching existing music behavior. No reload persistence or separate per-channel sliders requested.
- Clamp controller volumes to 0–1 and ignore non-finite input, preserving valid media values.
- Keep silent input priming, four-voice effect limit, retries, lazy music loading, loop/cache and all game controls intact.
- Preserve flat HUD, isometric board and narrow-screen access. Add menu scrolling only where needed for the taller options list.
- Do not modify the music file or deferred composition branch.

## Files and acceptance

- `src/sfx.ts`, `src/sfx.test.ts`: volume before/after unlock, immediate SFX mute, priming race, retry and reset preservation.
- `src/music.ts`, `src/music.test.ts`: cached gain before/after initialization, live/zero volume without source restart, clamping and muted-state preservation.
- `src/main.ts`, `src/style.css`: labeled native range with percentage, accessible pressed-state SFX button, existing settings styling and short-screen scrolling.
- `tests/fixture.html`: extend optional native music instrumentation to observe gain nodes.
- Create `tests/audio-options.html`; reuse existing `tests/music-integration.html` and `tests/battle-feedback.html` assertions.
- Update `docs/audio/battle-bgm.md` and create `docs/validation/audio-options-chrome.txt`.

## Ordered checks

- [x] Fresh baseline: `pnpm test`, `pnpm lint`, `pnpm build`.
- [x] Add focused controller assertions first and observe RED for missing volume/mute APIs. Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/sfx.ts src/sfx.test.ts src/music.ts src/music.test.ts && node --test .test-dist/sfx.test.js .test-dist/music.test.js`.
- [x] Implement the smallest controller changes and observe GREEN; wire the two options with no gameplay changes.
- [x] Verify default/zero/live volume, independent mute choices across volume and match changes, current-effect cancellation, delayed priming, numeric bounds and a short/narrow options menu.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, `node --test scripts/battle-bgm.test.mjs`.
- [x] With `pnpm test:browser`, run `/tests/audio-options.html`, `/tests/music-integration.html`, and `/tests/battle-feedback.html` in Google Chrome; inspect their actual reported results and keyboard UI behavior.
- [x] Record evidence, obtain fresh whole-branch review, fix important findings, commit intended changes, and integrate latest local main.

Then perform the authorized local squash merge with `feat: add global volume and effects mute`, retain the branch, and rerun the automated checks on main. Record post-merge results and final SHA in the execution ledger and delivery report.
