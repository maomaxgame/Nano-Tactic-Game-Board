# Integrate Battle Music Plan

> Use `superpowers:executing-plans` with focused TDD and a fresh final review. Implementation is explicitly requested.

**Goal:** Play the delivered BGM during battles with user activation, continuous looping, and a music toggle.
**Branch:** `maxime_a/2026_11_07/21h33_feature_integrate_battle_music`
**Base commit:** `48c323af4dd5a7852e04eb818b8a72c6be4c12c9`
**Original request:** “fais l'intégration de la bgm au jeu, on modifiera la bgm plus tard”.
**Spec:** This request supersedes the earlier asset-only exclusion in `../documents/my_request/request_model.md`.
**Architecture:** Add a small `BattleMusic` controller using Web Audio, the same decode-once buffer loop proven by the existing fixture. Connect it to the existing main render/reset lifecycle and settings menu. Preserve the delivered 90 BPM MP3 unchanged; the unfinished 120 BPM revision is saved separately at `d8c7eaf` on `maxime_a/2026_11_07/21h26_fix_battle_music_intensity`.
**Tech stack:** TypeScript, browser AudioContext/fetch, existing Vite/Node/pnpm tools; no dependency additions.

## Constraints and decisions

- Work only inside this workspace, local Git only, preserve unrelated work.
- No music rewriting in this task. Keep the delivered MP3 SHA-256 `2dc2530cafb03c02d9f23c372eff3a86f43dbd984f10791cd2d9e8fd569c7c93`.
- Create no AudioContext and fetch no music until a trusted pointer/key gesture. Cache one decoded buffer and keep at most one playing source.
- Play through player/enemy turns and final action animations; stop when the actual result panel appears.
- Stop/reset for a new match, then start once at its opening. Pause while the document is hidden or page is left; resume when an active battle returns.
- Add one accessible music on/off button to the current settings menu, independent of existing effects. Keep that choice across matches in this page. Use a fixed 0.5 music gain; no new slider or persistence layer.
- Fetch, decode, autoplay and unavailable Web Audio failures must leave gameplay functional and allow later input to retry.
- Keep the map isometric and HUD flat; preserve all existing controls, feedback, settings, and accessibility.

## Files and coverage

- Create `src/music.ts`, `src/music.test.ts`: controller and focused async lifecycle/race/failure tests.
- Update `src/main.ts`: trusted activation, render/reset/visibility lifecycle, settings toggle.
- Update `package.json`: include the new unit test in the existing test command.
- Update `tests/fixture.html` only behind optional music-test query parameters; create `tests/music-integration.html` to exercise the real Web Audio graph and game lifecycle.
- Update `docs/audio/battle-bgm.md`; create `docs/validation/music-integration-chrome.txt` with observed results.
- Baseline: current clean main has 36 passing test groups; fresh baseline test/lint/build runs recorded before implementation.

## Ordered implementation

- [x] Write controller tests first; observe expected RED, then implement activation, buffer caching, source lifecycle, toggle, cancellation and retry.
- [x] Run focused `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/music.ts src/music.test.ts && node --test .test-dist/music.test.js`.
- [x] Wire existing main lifecycle and button, preserving effect playback and existing UI capabilities.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, and `node --test scripts/battle-bgm.test.mjs`; inspect the built MP3 URL and untouched asset hash.
- [x] Run `pnpm test:browser`, open `/tests/music-integration.html` in Google Chrome, and verify reported results for lazy start, loop/cache, toggling, restart, visibility, victory/defeat, and unavailable audio. Check settings visually and keyboard access.
- [x] Run relevant existing `/tests/battle-feedback.html` and `/tests/missions.html` scenarios in Google Chrome; preserve their assertions and inspect their actual results.
- [x] Record validation, obtain a fresh whole-branch review, fix important findings, and commit only this integration.
- [x] Integrate latest local main and inspect changes from the recorded base.

Then perform the authorized local squash merge into main using `feat: integrate battle background music`, retain both work branches, and verify the resulting main with the same automated checks. Record final outcomes and SHA in the execution ledger and delivery report. Subjective similarity to the reference remains unverified; composition changes are deferred by the user.

Independent review of 48c323a..99b5c56 found no Critical, Important or Minor issues. Existing browser gates subsequently passed: 10 battle-feedback and 10 mission scenarios. Latest local main integration returned Already up to date.; no changes required new branch checks.
