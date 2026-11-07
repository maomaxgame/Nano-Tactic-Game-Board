# Faster Epic Battle Music Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans; preserve existing audio behavior and verify each step.

**Goal:** Replace the sleepy 90 BPM battle arrangement with a substantially faster, more energetic epic score.

**Branch:** `maxime_a/2026_11_07/22h57_fix_energetic_bgm`

**Base commit:** `d0136860e75fe924e212de7fe15a09a91d186917`

**Original request:** “improve bgm, actually it is too slow I feel asleep by hearing, more energetic and epic”, using the local *Old War Machines / Into the Breach* excerpt from **100–140 seconds (01:40–02:20)**. This supersedes the earlier 40–70 second reference for this revision.

**Architecture:** Reuse the deterministic original score composer and the same production MP3 path. The latest user instruction sets **130 BPM** and asks for classical orchestral instruments rather than synthetic tones. Replace the oscillator authoring path with an original MIDI arrangement rendered offline through installed FluidSynth and GeneralUser GS 2.0.3 sampled acoustic instruments. Use **32 bars**, approximately **59.076923 seconds**, so complete four-bar/eight-bar phrases loop musically. Tighten articulation, strengthen drum momentum and brass-like calls, and use four eight-bar phrases (about 14.77 seconds each) with energy from the first beat. Preserve the existing playback engine and SFX.

**Initial BGM scope:** `scripts/compose-battle-bgm.mjs`, `scripts/battle-bgm.test.mjs`, `src/assets/music/battle-bgm.mp3`, `tests/battle-music.html`, `docs/audio/battle-bgm.md`, and `docs/validation/energetic-bgm-chrome.txt`.

**Decisions:** 130 BPM is explicitly requested by the user; orchestral timbres are also explicit. Neither is a claim about the reference's exact tempo. Reference analysis is available; auditory input remains unsupported, so subjective similarity must not be claimed.

## Global constraints and review focus

- Keep the exact rounded 32-bar/130-BPM decoded frame count, stereo 44.1 kHz/128 kbps MP3 under 1 MB; preserve seamless circular tails and headroom.
- Preserve all existing SFX assets, runtime controls, trusted-input unlock, lifecycle, accessibility, and gameplay. No new application dependencies or settings. FluidSynth and the sample bank are offline authoring tools; ship only the MP3. Record bank source, license, SHA-256 and reproduction commands; keep the bank in ignored workspace scratch.
- The opening must have a clear fast beat, not a slow introduction; sharper articulation must avoid an undifferentiated sustained wash.
- Four phrase dynamics must retain at least 2 dB contrast; harmonic body and all existing continuity assertions remain covered.
- Verify combined music/four-cue headroom, actual Chrome playback, toggles, and volume; distinguish signal/playback proof from human listening approval.
- Work only in the workspace, on the named branch. Local Git only; squash to local main after checks; retain branch.

## Task 1: Compose the faster arrangement

- [x] Establish baseline with `pnpm test`, `pnpm lint`, `pnpm build`, and `SFX_SIGNAL_TEST=1 node --test scripts/battle-bgm.test.mjs scripts/sfx-assets.test.mjs`.
- [x] Analyze reference 100–140 s. Add a failing decoded-signal check for a clear 130 BPM pulse in the opening; retain all existing size, headroom, stereo, continuity, and dynamic requirements.
- [x] Render 130 BPM/32 bars with immediate driving percussion, sampled strings, cello/bass, French horns/trumpets, timpani and orchestral percussion. Use four phrases; adjust phrase-energy grouping to four without weakening the 2 dB threshold.
- [x] Run the combined signal suite; check the existing 210-combination/five-offset music/SFX mix guardrail. Update fixture tempo copy and measured music documentation. Commit.

## Task 2: Victory and defeat feedback (added by the user)

The user additionally requested one victory SFX and one defeat SFX. Add two original, distinct short outcome cues through the existing SFX renderer/player. Play only on the existing `enteringResult` transition after action playback; clear combat tails first and preserve mute, volume, input unlock, restart cancellation and non-blocking errors.

**Files:** `src/sfx.ts`, `src/sfx.test.ts`, the result-entry block in `src/main.ts`, `scripts/compose-sfx.mjs`, `scripts/sfx-assets.test.mjs`, new `src/assets/sfx/victory.mp3` and `defeat.mp3`, `docs/audio/sfx.md`, relevant audio/battle/ranged fixtures.

- [x] Add focused failing runtime/asset checks and browser assertions for exactly one correct cue, no duplicate on rerender, restart cancellation, and mute/volume semantics.
- [x] Render a rising victory fanfare and a falling defeat cue, each under two seconds, without changing the existing ten effects. Register both and hook the existing result transition.
- [x] Update fixture media counts to twelve without weakening existing checks; extend native palette and signal checks to the two new assets. Keep the existing ten-action combat mix sweep; results clear combat instead of mixing with it.

## Task 3: Verify and integrate

- [x] In Google Chrome, run `/tests/battle-music.html` through three real-time loops, `/tests/music-integration.html`, `/tests/audio-options.html`, and `/tests/audio-palette.html`. Record actual results in `docs/validation/energetic-bgm-chrome.txt`.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, and the explicit combined signal suite. Request a focused independent review, fix significant issues with regression proof, and record the listening limitation.
- [x] Integrate latest local main, commit branch work, locally squash into main, rerun required checks, and report the final commit and preview. Keep the plan branch.

## Latest steering

The 150 BPM oscillator draft is superseded, not delivered as the final result. User asked for orchestral/classical instruments and then explicitly reduced tempo to130 BPM. Replace the draft with sampled violins/strings, cello/bass, French horns/trumpets, oboe/harp accents, timpani and orchestral percussion. Adapt exact-duration browser assertions to the new musical length without weakening lifecycle or loop tests.

## Completion evidence

- `docs/validation/energetic-bgm-chrome.txt` records the final 130 BPM sampled-orchestra asset, native playback, three full loops, outcome lifecycle and signal measurements.
- Chrome: three music loops (177.231 s, no suspensions), integration9/9, options5/5, all12 native cues, battle feedback10/10, ranged combat7/7.
- `pnpm test`:38passed/0failed, optional FFmpeg group explicitly run separately. Combined signal suite16passed/0skipped; lint/build passed.
- Review fix: tracked `/.superpowers/` ignore rule, proven in a fresh repository with global ignores disabled. No sample bank or render scratch is staged or shipped.
- Fixture corrections retain assertions: compare resampled frames against the rounded source frame count; initialize audio after every scenario navigation before checking real native playback.
- User explicitly requests one final main commit, no push. The named branch is retained; final squash SHA and post-merge checks are reported at handoff.
- Auditory input remains unsupported: subjective orchestral realism and musical taste are not claimed verified.
