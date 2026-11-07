# Iron Resolve

Original battle score for Nano Tactic, replacing the calmer *Signal Under Fire*. Asset: [`src/assets/music/battle-bgm.mp3`](../../src/assets/music/battle-bgm.mp3). Reproduce with [`scripts/compose-battle-bgm.mjs`](../../scripts/compose-battle-bgm.mjs); no samples, downloaded instruments, copied soundtrack audio, or application dependencies.

## Direction and reference

The user chose **00:40–01:10** of the local *Old War Machines / Into the Breach* reference as the desired battle emotion. They want urgency, drama, involvement, and polished tactical-game effects rather than strict physical realism.

Signal analysis of that 30-second excerpt found onset-correlation candidates in the 60/90/180 BPM family and prominent C, Eb, F, G, and Ab pitch classes. This supports a C-minor palette and a broad 90 BPM pulse with fast internal subdivisions; it does not identify the reference's instruments or prove its exact tempo/key. A Hann-windowed FFT analysis at 11,025 Hz found about 68.9% of its energy between 200–2000 Hz, versus 20.4% for the previous score. The replacement brings that band to about 53.7%, making the orchestration less dependent on soft low fundamentals.

The new composition retains **24 bars of 4/4 at 90 BPM, exactly 64 seconds**, preserving the existing player and fixtures. Short bowed-string-like harmonic pulses create a sixteenth-note motor; syncopated saturated bass, layered drum accents, tom fills, and broad brass-like calls provide weight and motion. C-minor/add11, Abmaj7, F-minor, and G7(b9) harmony supplies tension and a dominant return to the opening.

Three eight-bar phrases create an opening with space for tactical decisions (0–21.33 s), a fuller upper-register middle (21.33–42.67 s), and a reduced motor that rebuilds toward the return (42.67–64 s). The notes and phrase shapes are original. Dramatic development comes from rhythm, harmonic content, register, arrangement, and dynamics; the runtime volume controls are unchanged.

**Listening limitation:** audio input is unsupported in this session. The reference and replacement were decoded and analyzed, and actual playback was exercised in Chrome. No subjective listening comparison, musical similarity approval, or perceived SFX clarity is claimed. Human listening remains necessary to judge the final character against the selected reference.

## Measured asset

| Property | Result |
| --- | --- |
| Title | Iron Resolve |
| Decoded duration / frames | 64 seconds / 2,822,400 |
| Encoding | MP3, 96 kbps, 44,100 Hz, stereo |
| File size | 768,781 bytes, below 1 MB |
| Integrated loudness | −19.52 LUFS (previous score: −20.31 LUFS) |
| True peak | −5.90 dBTP |
| Loudness range | 5.40 LU (previous score: 2.10 LU) |
| Decoded sample peak | 0.506618 |
| Decoded RMS | 0.087135 |
| Lowest 50 ms RMS | 0.021779 |
| Eight-bar RMS contrast | 4.14 dB (previous score: 1.12 dB) |
| Energy above 250 Hz, one-pole high-pass test | 46.20% |
| SHA-256 | `693b84756222936c80ee00cb69e11c6a0def78a697e40f7a2ddade412fe59c10` |

FFmpeg `loudnorm` values above are the analyzer's **input** measurements, not its normalized output. Frequency-band estimates depend on the analysis window/filter and do not measure perceived musical quality. Existing runtime gain remains 0.5 × master volume, leaving space for effects.

## Loop and playback checks

The renderer wraps note tails and stereo ambience into a circular buffer, warms filters for one full period, and applies a fixed mastering gain. There is no fade-out gap. MP3 delay/padding metadata preserves the exact decoded loop length. `BattleMusic` continues to decode once and use `AudioBufferSourceNode.loop`; its lifecycle, trusted-input unlock, error handling, and independent toggle are unchanged.

The Node signal test retains its original size, format, exact duration, headroom, minimum-window energy, stereo-width, and boundary-discontinuity assertions. Added checks pin phrase-level dynamics and useful harmonic body above 250 Hz. These are objective guardrails, not substitutes for listening.

Chrome fixture: [`tests/battle-music.html`](../../tests/battle-music.html). Start the fixture to check decoding, three offline copies and three real-time loops. A separate actual-asset review page, [`tests/audio-palette.html`](../../tests/audio-palette.html), provides individual SFX buttons, a looping music player, native cue checks and representative music/four-effect mix headroom. Browser results are recorded in [`docs/validation/battle-audio-chrome.txt`](../validation/battle-audio-chrome.txt).

## Reproduce and verify

From the front-end repository, with installed Node.js, FFmpeg and FFprobe:

```sh
node scripts/compose-battle-bgm.mjs
node --test scripts/battle-bgm.test.mjs
ffmpeg -hide_banner -nostdin -nostats -i src/assets/music/battle-bgm.mp3 -af loudnorm=print_format=json -f null -
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

In Google Chrome, run `/tests/battle-music.html`, `/tests/music-integration.html`, `/tests/audio-options.html`, and `/tests/audio-palette.html`. The fixture server starting successfully is not a browser-test pass.
