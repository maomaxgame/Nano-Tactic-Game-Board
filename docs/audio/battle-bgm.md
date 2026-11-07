# Iron Resolve: Orchestra

Original orchestral battle score for Nano Tactic. Production asset: [`src/assets/music/battle-bgm.mp3`](../../src/assets/music/battle-bgm.mp3). Authoring source: [`scripts/compose-battle-bgm.mjs`](../../scripts/compose-battle-bgm.mjs).

## Musical direction

The current reference is **01:40–02:20 (100–140 seconds)** of the user's local *Old War Machines / Into the Breach* file. The user explicitly requested **130 BPM**, more energy and epic development, and classical orchestral instruments instead of synthetic timbres.

The composition uses **32 bars of 4/4 at 130 BPM**, arranged as four eight-bar phrases of approximately 14.77 seconds. Violins carry a short repeated motor; cello and double bass support the rhythm; French horns state the theme and trumpets reinforce its larger calls. String ensemble, oboe responses and harp accents provide contrasting colors. Timpani and an orchestral percussion kit replace electronic drum synthesis. Dynamics, articulation, register and small deterministic timing/velocity differences provide movement without relying on an increased runtime volume.

The harmonic palette moves through C minor, Ab major, F minor and a G dominant return. The four phrases introduce the theme immediately, answer it with lighter woodwind/strings, reach a fuller brass-led climax, then drive back toward the opening. The notes and orchestration are original; no soundtrack audio is sampled.

The instruments use the sampled **GeneralUser GS 2.0.3** bank by S. Christian Collins, rendered with installed FluidSynth. [Author's repository](https://github.com/mrbumpy409/GeneralUser-GS) and [license](https://github.com/mrbumpy409/GeneralUser-GS/blob/main/documentation/LICENSE.txt) document its source and music-production terms. Only the finished MP3 ships in the application; the bank, MIDI and temporary WAV stay in ignored authoring scratch. No application dependency or runtime synthesizer was added.

**Listening limitation:** auditory input is unsupported in this session. Signal analysis and actual Chrome playback can establish delivery, tempo structure, continuity and levels, but do not establish subjective orchestral realism or a perceptual match to the reference. The palette page provides a human listening preview.

## Measured production asset

| Property | Result |
| --- | --- |
| Tempo / meter / bars | 130 BPM / 4/4 / 32 |
| Decoded frames | 2,605,292 at 44,100 Hz |
| Decoded duration | 59.0769161 seconds (32 bars rounded to one source frame) |
| Encoding | MP3, 128 kbps, stereo |
| File size | 946,451 bytes, below 1 MB |
| Integrated loudness | −20.71 LUFS |
| True peak | −5.90 dBTP |
| Loudness range | 5.40 LU |
| Decoded sample peak / RMS | 0.505024 / 0.073205 |
| Lowest 50 ms RMS | 0.015285 |
| Eight-bar RMS contrast | 5.25 dB |
| Opening beat attack/pre-attack energy ratio | 2.86 on the 130 BPM grid |
| Energy above 250 Hz, one-pole test | 55.48% |
| MP3 SHA-256 | `1a312184ada56cf8d785c68b25539a25feebeecce173fd833c5ba3aa4293fc11` |

FFmpeg loudness values are the analyzer's input measurements. Existing music gain remains 0.5 × master volume. The decoded signal test retains size, stereo, headroom, silence-window, harmonic-body, dynamics and loop-discontinuity guards. The duration and phrase count now follow the explicitly requested 130 BPM/32-bar structure, rather than the old 64-second arrangement. The new opening-pulse check first rejected the slower draft before this render.

## Rendering and looping

The renderer writes a standard MIDI score for three performances, with acoustic GM programs, orchestral percussion, restrained room reverb and chorus disabled. The middle performance supplies the loop so instrument releases and room ambience are already active. A 40 ms continuation blend at the opening aligns the sample phase across the wrap without inserting or dropping time. Constant mastering gain preserves phrase dynamics; the MP3 includes encoder delay/padding metadata.

`BattleMusic` still decodes once and uses a looping AudioBufferSourceNode. Its trusted-input unlock, mute/volume, visibility, restart and failure behavior are unchanged. Victory/defeat cues are separate effects and begin when the visible result stops battle music.

Chrome results: [`docs/validation/energetic-bgm-chrome.txt`](../validation/energetic-bgm-chrome.txt). Review page: [`tests/audio-palette.html`](../../tests/audio-palette.html).

## Reproduce

Requires installed Node.js, FluidSynth and FFmpeg/FFprobe for offline authoring only. From the front-end directory:

```sh
mkdir -p .superpowers/instruments
curl -fL https://raw.githubusercontent.com/mrbumpy409/GeneralUser-GS/main/GeneralUser-GS.sf2 -o .superpowers/instruments/GeneralUser-GS.sf2
node scripts/compose-battle-bgm.mjs
SFX_SIGNAL_TEST=1 node --test scripts/battle-bgm.test.mjs scripts/sfx-assets.test.mjs
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

The bank must have SHA-256 `9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe`; the renderer rejects a different revision. An existing copy may be passed as the first argument to the composer. Generated MIDI/WAV files are under `.superpowers/orchestra-render/`; encoder/renderer versions may affect exact audio bytes. The bank is not downloaded by the application or included in its bundle.
