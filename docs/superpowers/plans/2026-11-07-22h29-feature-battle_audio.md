# Battle Audio Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Track steps with the checkboxes below.

**Goal:** Replace the calm score and basic effects with tense battle music and a coherent tactical board-game sound palette.

**Branch:** `maxime_a/2026_11_07/22h29_feature_battle_audio`

**Base commit:** `f61de122051ad4ba0ea462d04bebf352eddd66c8`

**Spec / original request:** `../documents/my_request/request_model.md` from the front-end repository. The user selected 00:40–01:10 of `../documents/my_request/Old War Machines Into the Breach OST [youaretube.com].mp3` as the emotional reference. Music must be dramatic, urgent, varied, and seamless; all ten SFX must become recognizable, satisfying game sounds rather than unwanted noise. Preserve controls, event timing, accessibility, and non-blocking playback failures.

**Architecture:** Render replacement MP3 assets offline with the existing deterministic score composer and a small deterministic SFX renderer. Keep `BattleMusic`, `SoundEffects`, their public interfaces, and gameplay event wiring intact. Sound design and mastering carry the change; no runtime audio engine or dependency is needed.

**Tech stack:** Existing Node.js, TypeScript/Vite, Web Audio/HTMLAudioElement; installed FFmpeg/FFprobe for asset rendering and signal checks.

## Scope and decisions

- Modify `scripts/compose-battle-bgm.mjs`, `src/assets/music/battle-bgm.mp3`, and `docs/audio/battle-bgm.md`.
- Create `scripts/compose-sfx.mjs`, asset checks in `scripts/sfx-assets.test.mjs`, and replace all ten `src/assets/sfx/*.mp3` files. Document source, reproduction, and the intended cue palette.
- Extend `scripts/battle-bgm.test.mjs` without weakening its existing continuity, headroom, stereo, size, or duration checks. Keep the 64-second loop; retain 24 bars at 90 BPM, with a sixteenth-note motor and three contrasting eight-bar phrases. Reference analysis favored the 60/90/180 pulse family, so a faster arbitrary tempo was rejected.
- Add an actual-asset browser fixture `tests/audio-palette.html` for decoding, cue playback, repeats, overlap, and manual listening; retain the three existing audio fixtures and their behavior assertions.
- Include portable asset-file checks in `pnpm test`; keep FFmpeg-based signal checks explicit because FFmpeg is an offline authoring tool, not an application dependency.
- No new settings, UI changes, gameplay changes, copied soundtrack audio, network services, or application dependencies. All replacement audio is original synthesis.
- Assumption: cinematic game stylization is preferred to strict physical realism, per the user's clarification. Percussion, bass, modal impacts, mechanical details, and water layers should communicate actions clearly.
- Auditory input is unavailable in this session (audio tool explicitly rejected input). Analyze the reference excerpt and current assets, perform actual playback and signal checks, and clearly distinguish these from a subjective listening review. The request explicitly permits reporting this limitation.

## Global constraints

- Work only in this workspace. Local Git only; keep the plan branch. The implementation workflow authorizes local squash merge into `main` after checks pass.
- Preserve all ten cue IDs, master volume, independent toggles, trusted-gesture unlock, cancellation, voice limits, music lifecycle, retry/error handling, and animation synchronization.
- Preserve isometric map and all existing game functionality. Use Google Chrome for browser validation.
- Do not add dependencies. Keep assets compatible with existing MP3 playback and budget; keep BGM below 1 MB at 44.1 kHz stereo/96 kbps.

## Review focus

- Loop wrap: rhythm, harmony, ambience, encoder padding, and browser-decoded continuity must agree.
- Mix: low-frequency weight must not clip or mask short action cues; confirmation/back remain quieter than combat.
- Repetition and overlap: repeated native cues and simultaneous music/effects remain clean, bounded, and cancellable.
- Controls and lifecycle: volume, independent mute, restart, hidden page, and failed playback preserve their existing contracts.
- Quality evidence: decoded signal and actual playback results must not be represented as subjective listening approval.

### Task 1: Battle score

**Files:** `scripts/compose-battle-bgm.mjs`, `scripts/battle-bgm.test.mjs`, `src/assets/music/battle-bgm.mp3`, `tests/battle-music.html`, `docs/audio/battle-bgm.md`.

**Interfaces:** Consume the existing offline stereo renderer. Produce the same asset path and 64-second decoded length; `BattleMusic` stays unchanged.

- [x] Analyze the selected reference excerpt and baseline score; record tempo/spectral/dynamic evidence without claiming listening.
- [x] Add a failing signal test for stronger phrase-level dynamics (at least 2 dB difference between quietest/loudest eight-bar RMS) while retaining existing constraints.
- [x] Render a 90 BPM score with driving low ostinato, accented drums, short string-like pulses, broader brass-like phrases, and three contrasting sections. Use circular tails and filters for continuity.
- [x] Run `node --test scripts/battle-bgm.test.mjs`; expected: all checks pass, exact 64-second decode, no clipping/silent gaps or excessive boundary step.
- [x] Update fixture copy and document original composition, structure, measured properties, and listening limitation. Commit.

### Task 2: Tactical SFX palette

**Files:** `scripts/compose-sfx.mjs`, `scripts/sfx-assets.test.mjs`, `src/assets/sfx/*.mp3`, `package.json`, `docs/audio/sfx.md`.

**Interfaces:** Produce unchanged paths for `move`, `shot`, `strike`, `drown`, `shot-impact`, `strike-impact`, `confirm`, `back`, `grenade-launch`, `grenade-impact`. Consume no reference samples. `SoundEffects` stays unchanged.

- [x] Add failing asset tests: reject the current over-basic cues through purposeful duration/body checks; verify all ten distinct decodable files, bounded peak/DC, short edge fades, quiet endings, quieter UI cues, and unclipped mixing of all 210 four-cue combinations at five music positions. Add portable presence/MP3 checks to the existing `pnpm test` command.
- [x] Render deterministic layered effects: mechanical movement, gun report/impact, push whoosh/contact, water plunge/bubbles, launcher/explosion/debris, and concise tactile UI clicks.
- [x] Run `node --test scripts/sfx-assets.test.mjs` and `pnpm test`; expected: all signal and existing runtime tests pass. Record file sizes, timings, and peak/loudness balance. Commit.

### Task 3: Browser proof and local integration

**Files:** `tests/audio-palette.html`, `docs/validation/battle-audio-chrome.txt`, both audio documents, this plan.

**Interfaces:** Consume the actual asset files and existing audio lifecycle fixture APIs. Produce reviewable playback controls and explicit browser pass/fail results; no production UI additions.

- [x] Add a fixture that decodes all ten real effects, plays repeated/overlapping cues with music, and reports decode/playback failures. Expose individual native cue buttons for review.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, `SFX_SIGNAL_TEST=1 node --test scripts/battle-bgm.test.mjs scripts/sfx-assets.test.mjs`.
- [x] Start `pnpm test:browser`. In Google Chrome, run `tests/battle-music.html` through three full loops, `tests/music-integration.html`, `tests/audio-options.html`, and the actual-asset palette fixture. Inspect the game and trigger real movement/combat, volume, and independent toggles. Record actual results.
- [x] Request one fresh whole-branch review; fix significant findings with focused regression proof. Update acceptance checklist and limitations.
- [x] Integrate latest local `main` into this branch, rerun affected checks if integration changes files, squash merge locally into `main`, then rerun required checks. Report plan, branch, squash SHA, and listening limitation.

## Baseline

At base commit: `pnpm test`, `pnpm lint`, `pnpm build`, and `node --test scripts/battle-bgm.test.mjs` passed. Existing score: 90 BPM, 24 bars, 64 seconds, decoded peak 0.5042, RMS 0.09022, 768,786 bytes.

## Completion evidence

- Implementation and checks: `docs/validation/battle-audio-chrome.txt`, `docs/audio/battle-bgm.md`, and `docs/audio/sfx.md`.
- Final review correction: offline cue alignment now matches live simultaneous playback. Added 210-combination/five-position mix regression: RED 1.258 peak, GREEN 0.904 after offline mastering margin.
- Three real-time music loops passed in Chrome (192.005 s, no suspensions), integration 8/8, options 5/5, and actual native-asset palette passed.
- Full suite 38 passed/0 failed; optional signal group deliberately run separately: combined signal suite 14 passed/0 skipped. Lint/build passed.
- Local integration and post-merge checks follow the implementation workflow; resulting commit and final command results are reported at handoff. No network publication.
- Subjective listening is unavailable and is not claimed. Human review can use `/tests/audio-palette.html`.
