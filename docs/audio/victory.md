# Victory: Boss Protocol

Three-second joyful victory cue. Primary reference: [`battle-boss-bgm-v1.mp3`](../../src/assets/music/battle-boss-bgm-v1.mp3), whose embedded authoring metadata specifies **144 BPM, A minor, GeneralUser GS 2.0.3**.

The new original score keeps that pulse and instrument bank while resolving into **A major**. An electric-piano ascent, strings, harp, synth-string backing, timpani and orchestral percussion replace the earlier brass-like repeated fanfare. No reference audio is sampled or modified. The melody and sustained resolution fit inside three seconds, with a short faded release.

Only the finished MP3 ships. Existing SFX volume, mute, preload, result trigger and music lifecycle are unchanged. The bank and offline tools were already used by the [battle BGM authoring workflow](battle-bgm.md); no application dependency was added.

## Reproduce

Requires the existing FluidSynth, FFmpeg and verified bank at `.superpowers/instruments/GeneralUser-GS.sf2` (GeneralUser GS 2.0.3; source/license and hash documented in [battle-bgm.md](battle-bgm.md)).

```sh
node scripts/compose-sfx.mjs victory
pnpm test:sfx:signal
```

Authoring source: [`scripts/compose-victory.mjs`](../../scripts/compose-victory.mjs). Ignored MIDI and WAV outputs: `.superpowers/victory-render/`. The old command without a cue still regenerates all SFX, including this victory render.

Measured decoded duration: **3.000 seconds**. MP3: **49,088 bytes**, stereo, 44.1 kHz, 128 kbps. Decoded sample peak: **0.473673**; RMS: **0.0757274**. Existing signal tests verify quiet edges, sustained ending, bounded levels and mix headroom.

Playback and signal checks establish delivery and technical quality. Subjective similarity to the reference and the perceived joyful character require human listening; this session has no auditory input.
