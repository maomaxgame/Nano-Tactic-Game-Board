# Boss-Referenced Victory Cue Plan

**Branch:** `maxime_a/2026_11_14/23h05_fix_boss_victory_timbre`

**Base commit:** `289c6ceb9d1f4ff7edb565af3c2956e5391c23c2`

**Request:** The victory cue sounds too western. Use `src/assets/music/battle-boss-bgm-v1.mp3` as the primary reference, keeping a joyful three-second victory.

**Evidence:** The reference's embedded authoring metadata states A minor, 144 BPM, orchestral arrangement and GeneralUser GS 2.0.3. The existing battle composer already uses installed FluidSynth and the same verified bank at `.superpowers/instruments/GeneralUser-GS.sf2`. Current decoded-SFX baseline: 17 passed. The previous main validation at this exact base passed the full suite, lint/build and audio browser checks.

## Scope and decisions

- Replace only the victory asset and its offline authoring source. Keep its existing SFX path, volume/mute controls, result trigger and three-second duration.
- Compose an original short rising cadence in A major, at the reference's 144 BPM. Use sampled strings, electric piano, harp and orchestral percussion from the same bank; omit the repeated brass-like fanfare that prompted the feedback.
- Add a dedicated short MIDI authoring script, using the existing battle composer's MIDI/FluidSynth/encoding conventions. Delegate victory regeneration to it from the existing SFX command, deleting the old unused synthesized lead.
- Offline rendering tools and bank are already installed. Add no application dependency and ship only the MP3. Never modify the boss reference or other assets.
- Keep MP3 stereo 44.1kHz, strictly below 250,000 bytes, restrained gain and soft edges.
- Subjective similarity is not proven by signal analysis or programmatic playback; provide a focused preview for the user.

## Files and callers

- Create `scripts/compose-victory.mjs`: bounded score, verified bank, FluidSynth render, controlled mastering, three-second MP3.
- Modify `scripts/compose-sfx.mjs`: route its victory cue to this renderer; preserve other cues.
- Replace `src/assets/sfx/victory.mp3` only among assets.
- Create `docs/audio/victory.md`: reference, palette, rendering command and measured delivery.
- Update `../documents/my_request/request_model.md` with the new primary reference.
- Preserve `scripts/sfx-assets.test.mjs`, `src/sfx.ts`, `src/music.ts`, `src/main.ts` and all UI/logic behavior assertions.

## Ordered execution and acceptance

- [x] Read the source/reference metadata and capture the current signal/runtime baseline. User feedback is the perceptual regression evidence; no fabricated automated test for musical taste.
- [x] Implement the score with MIDI boundary assertions; render only victory. Verify the reference and all other cue hashes remain unchanged.
- [x] Run `pnpm test:sfx:signal` and `node --test .test-dist/sfx.test.js .test-dist/music.test.js`; require zero failures. Measure with `ffprobe -v error -show_entries format=duration,size:format_tags -of json src/assets/sfx/victory.mp3`.
- [x] Play the reference excerpt and new cue at the existing game gain. Verify the production build serves and decodes the current three-second asset in muted Google Chrome.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`. Obtain one independent read-only review of the focused diff and fix substantive findings with relevant proof.
- [ ] Commit implementation on this branch, merge latest local main, then local squash merge into main. Retain the branch. Verify main with tests, lint/build and signal checks; no deployment or remote Git operations.

Evidence directory: `../documents/validation/victory-boss-reference-2026-11-14/`. For browser delivery reuse the existing project-local muted Chrome/production harness; the three-second byte bound must follow the new asset's measured size rather than an old hardcoded byte count.
