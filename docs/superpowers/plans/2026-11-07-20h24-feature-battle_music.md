# Battle Music Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan task by task. Planning and implementation were both explicitly requested.

**Goal:** Deliver one original, compact, continuous battle-music MP3 with the tense, emotional atmosphere requested by the user.

**Branch:** `maxime_a/2026_11_07/20h24_feature_battle_music`

**Base commit:** `daaa5d4284bef432561aa3ea3000f997fe4293ba`

**Spec:** `../documents/my_request/request_model.md`

**Original request:** Create original instrumental battle music for this browser game, using the supplied *Old War Machines* MP3 as the main atmosphere reference. Convey military resolve, dramatic tension, urgency, and hope; support concentration and gameplay effects; avoid vocals, long introductions, fatigue, abrupt changes, and audible loop seams. Deliver a small MP3 with measured properties and honest validation results. The user clarified that proximity to the MP3's atmosphere matters more than a strict 16-bit sound palette.

**Architecture:** Store the asset in `src/assets/music/`, beside the existing `src/assets/sfx/` convention. Compose and synthesize an original score with a deterministic, dependency-free Node script, then encode it with installed FFmpeg. Keep the reproduction source and measurements; do not add game playback or controls.

**Tech stack:** Node.js, built-in Node APIs, FFmpeg/libmp3lame, FFprobe, Google Chrome/Web Audio; existing pnpm scripts for regression checks. The measured runtime is Node.js 26.0.0, satisfying the project's `>=22.12.0` requirement.

## Global constraints

- Work only inside the `nano-tactic-board-game` workspace. Use local Git only.
- Preserve all existing game behavior, controls, accessibility, settings, assets, and unrelated work.
- Deliver actual music, not a placeholder or an edited copy of the soundtrack. Do not sample the reference.
- Treat 60–75 seconds, 44.1 kHz stereo, 96 kbps, and less than 1 MB as suggested targets, not user-mandated limits.
- Follow the reference's broad atmosphere; allow modern synthesis.
- Verify actual playback in Google Chrome and report any unavailable subjective listening checks honestly.
- No game integration, publishing, network generation, package installation, or changes to the reference file.

## Evidence and decisions

- Starting checkout: clean local `main`, at the base commit above.
- Existing audio: ten MP3 effects loaded by `src/sfx.ts`; there is no battle-music playback to preserve or extend within this asset-only scope.
- Reference: 221.126525 seconds, 8,928,907 bytes, stereo 44.1 kHz, 320 kbps audio. Signal analysis gives ambiguous pulse candidates including about 60 and 90 BPM. This is not an auditory description.
- Tools available: Node, FFmpeg, FFprobe, FluidSynth. No extra synthesis libraries are needed.
- Composition choice: 24 bars of 4/4 at 90 BPM, exactly 64 seconds. Original D-minor harmony, warm moving pads, pulsed bass, restrained melodic phrases, and layered military-style percussion. Three eight-bar sections supply variation and return naturally to the opening.
- Synthesize note releases, delays, and ambience into a circular buffer so their tails continue through the wrap. Encode with gapless MP3 metadata; measure the decoded duration instead of trusting container duration.
- Loudness goal: background level around −19 LUFS, true peak below −3 dBTP, with no clipping. Final values must be measured.
- Listening limitation: this tool session has no confirmed auditory input. Analyze the reference signal and document that limitation. Use actual Chrome playback plus decoded/offline signal measurements; do not label those as a subjective listening review.

## Review focus

- Encoder padding must not insert a silent tail or change the decoded loop length.
- Cyclic reverb and delays must carry across the boundary without fading the whole track to silence.
- Every section must contain meaningful audio; a silent or clipped output must fail verification.
- Browser decoding and real-time playback must work, with three continuous repetitions observed.
- Tests must distinguish technical audio checks from musical taste and perceived compression quality.

## Task 1: Create the reproducible music asset

**Files**

- Create: `scripts/compose-battle-bgm.mjs` — original score, synthesis, circular mixing, MP3 export.
- Create: `scripts/battle-bgm.test.mjs` — verify the real encoded asset and its decoded signal.
- Create: `src/assets/music/battle-bgm.mp3` — final deliverable.

**Interfaces:** The composer writes the MP3 at the fixed asset path. The test consumes that MP3 using FFprobe and FFmpeg. Neither is imported by the game.

- [x] Write the artifact test first. Missing MP3 must fail with a clear asset-missing assertion.
- [x] Run `node --test scripts/battle-bgm.test.mjs` and confirm that expected failure.
- [x] Implement the score and deterministic synth with Node built-ins. Render the complete 64-second cyclic mix, master with headroom, and encode 44.1 kHz stereo MP3 at 96 kbps, with no cover art or reference samples.
- [x] Run `node scripts/compose-battle-bgm.mjs`.
- [x] Run `node --test scripts/battle-bgm.test.mjs`. Assert one MP3 audio stream, 44.1 kHz stereo, file below 1,000,000 bytes, about 96 kbps, exactly 2,822,400 decoded stereo frames, no clipping, no prolonged silence, stereo content, and a bounded boundary step relative to neighboring samples.
- [x] Measure integrated loudness and true peak with FFmpeg. Adjust the music or mastering when necessary, then rerun affected checks.
- [x] Commit the asset, reproduction source, and checks on the plan branch.

## Task 2: Verify browser looping and document delivery

**Files**

- Create: `tests/battle-music.html` — isolated, user-started Web Audio verification fixture, with play/stop and results. This is not game integration.
- Create: `docs/audio/battle-bgm.md` — composition, measurements, reproduction commands, browser evidence, and remaining verification limitations.
- Create: `docs/validation/battle-music-chrome.txt` — results observed in the actual Chrome window.
- Update: this plan's checkboxes and evidence.

**Interfaces:** The fixture fetches `/src/assets/music/battle-bgm.mp3`, decodes once, and loops an `AudioBufferSourceNode`. It reports decoded length, continuous playback progress, context suspension, errors, and offline three-loop boundary checks.

- [x] Implement the fixture with explicit user-started playback and low listening volume; no autoplay in the game.
- [x] Start `pnpm test:browser`; open `/tests/battle-music.html` in Google Chrome.
- [x] Verify browser decode yields 2,822,400 frames at 44.1 kHz. Render three loops offline and inspect seam continuity and sample alignment.
- [x] Start real-time playback and observe three complete 64-second repetitions, without a suspended context or media error. Stop playback afterward. Record technical results separately from unavailable subjective listening checks.
- [x] Write measured duration, rate, channels, bitrate, bytes, loudness, peak, SHA-256, musical choices, loop implementation notes, and exact reproduction/check commands in `docs/audio/battle-bgm.md`.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, and `node --test scripts/battle-bgm.test.mjs`. Preserve logs and investigate any failures. The browser fixture server alone is not a passing browser test.
- [x] Review the whole branch with a fresh reviewer, fix important findings, then commit validated changes.

Independent review of `daaa5d4..142a203` found no Critical, Important, or Minor issues. The reviewer independently ran the audio artifact test successfully. Subjective listening, perceptible codec quality, and fatigue were not judged; these limitations remain explicit in the delivery notes. Game integration and `HTMLAudioElement.loop` are outside the requested scope.

## Integration and completion

- [x] Merge latest local `main` into the plan branch and inspect the diff from the recorded base.
- [x] Rerun affected checks after any integration changes. Local `main` was unchanged, so integration returned `Already up to date.` and introduced no changes requiring new branch checks.

The remaining post-commit gates are performed on the actual squash result; their evidence and final SHA are recorded in the execution ledger and delivery report rather than claiming future results in this pre-merge commit:

1. Squash merge locally into `main`, keeping the plan branch, using `feat: add looping battle music`.
2. Verify resulting `main` with `pnpm test`, `pnpm lint`, `pnpm build`, and `node --test scripts/battle-bgm.test.mjs`.
3. Audit every specification requirement against the final asset, browser results, and documented limitations. Report the MP3 path, measured properties, checks, and squash commit SHA. Do not claim subjective listening that was not performed.
