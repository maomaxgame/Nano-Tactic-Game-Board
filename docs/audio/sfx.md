# Tactical sound effects

All twelve MP3s are original, deterministic synthesis from [`scripts/compose-sfx.mjs`](../../scripts/compose-sfx.mjs). No recordings, downloaded samples, soundtrack excerpts, or new dependencies are used. The original ten gameplay assets remain byte-identical. Their cue paths and playback timing, 0.5 runtime gain, voice limits, cancellation, unlock, volume, mute, and non-blocking failures remain unchanged. Victory and defeat each have one new cue.

The palette uses short mechanical and material contacts, inharmonic damped resonances, filtered air/water excitation, and saturated pressure bodies. Discrete details communicate each action; stereo room taps are only 29/43 ms at low levels. It favors readable game Foley over literal weapon simulation. Unfiltered noise and sustained electronic beeps are avoided. Outcome cues add rounded harmonic tones: a rising C-major fanfare for victory and a descending minor phrase settling into a low resonance for defeat.

| Cue | Design | Duration | Bytes | Sample peak | RMS | LUFS-I |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| move | Two weighted footfalls, sole contact, small mechanical latch | 0.27 s | 5,477 | 0.406 | 0.062 | -25.3 |
| shot | Sharp report, pressure body, metal mechanism, short room return | 0.50 s | 9,239 | 0.528 | 0.091 | -19.2 |
| shot-impact | Distinct hard contact and small scattered chips | 0.31 s | 5,895 | 0.547 | 0.091 | -19.3 |
| strike | Short rising air displacement into physical contact | 0.30 s | 5,895 | 0.456 | 0.082 | -20.9 |
| strike-impact | Dense low/mid thump with short material resonance | 0.33 s | 6,313 | 0.507 | 0.113 | -20.4 |
| grenade-launch | Latch, hollow launcher pressure, departing air | 0.36 s | 6,731 | 0.516 | 0.094 | -20.7 |
| grenade-impact | Heavy pressure, low rumble, twelve dispersed debris contacts | 1.12 s | 18,852 | 0.418 | 0.099 | -20.5 |
| drown | Plunge, hollow water body, descending submerged bubble cluster | 1.42 s | 23,867 | 0.498 | 0.069 | -23.0 |
| confirm | Restrained rising pair of tactile contacts | 0.13 s | 2,969 | 0.162 | 0.027 | -33.5 |
| back | Restrained falling pair of tactile contacts | 0.13 s | 2,969 | 0.174 | 0.027 | -33.5 |
| victory | Rising four-note major fanfare, tactile attacks, bright closing chord | 1.70 s | 28,465 | 0.329 | 0.082 | -18.3 |
| defeat | Descending minor phrase, darker low chord and pressure tail | 1.80 s | 29,719 | 0.299 | 0.072 | -20.2 |

Measurements describe decoded 44.1 kHz stereo, 128 kbps MP3s before the existing runtime gain. LUFS-I uses FFmpeg `ebur128`, with each clip padded to three seconds of digital silence so clips shorter than the 400 ms analysis window can be measured. These short-cue figures are approximate comparisons rather than long-program loudness targets. Combat is roughly -19 to -21 LUFS; movement, water tail, and UI are deliberately quieter. Maximum measured true peak is -5.2 dBFS; assets have no clipping. Offline mastering reserves additional room for the existing four-voice limit and music. The signal suite checks all 210 combinations of four simultaneous original gameplay cues at five music offsets, including a loop wrap: the current mixed peak with the 130 BPM orchestral battle music at the existing 0.5 gains is recorded in the current validation report. This is a measured set of alignments, not an exhaustive guarantee for every possible timing offset.

Outcome playback uses the existing result-entry guard after final action playback finishes. It clears lingering combat effects, then plays the matching cue once when the result becomes visible; it does not replay on renders, visibility changes, or channel re-enable. Restart clears the outcome. Both cues use the existing SFX level and mute controls; muted outcomes are discarded. Battle music stops at the result, so outcome cues are validated individually rather than added to arbitrary combat combinations.

## Reproduce and verify

From the front-end directory, with Node.js and the installed FFmpeg available:

```sh
node scripts/compose-sfx.mjs
pnpm test
pnpm test:sfx:signal
```

The renderer keeps temporary WAVs inside `.superpowers/sfx-render/`. It seeds each cue independently, fades edges, removes DC, limits synthesis gain, and encodes the unchanged production paths. Repeated renders on the same FFmpeg version produce identical MP3 bytes; encoder versions may differ.

`pnpm test` includes the portable asset presence, MPEG header/sample-rate, size, and distinct-hash checks. It does not require FFmpeg. `pnpm test:sfx:signal` explicitly enables decoding and checks all twelve durations, finite samples, sample headroom, DC offset, soft attack edges, quiet endings, sustained shot/explosion/water bodies, quieter UI RMS, sustained outcome bodies, and the original ten-cue four-cue/music combination sweep. Existing SFX runtime tests retain their behavior assertions.

For a loudness/true-peak measurement of any cue:

```sh
ffmpeg -hide_banner -i src/assets/sfx/shot.mp3 -af apad=whole_dur=3,ebur128=peak=true -f null -
```

## Verification record and limits

The new checks first failed on the original assets: shot was 0.18 s, drowning 0.42 s, grenade impact 0.48 s, and UI RMS exceeded combat. Movement also failed the soft-start check. Replacement gameplay assets passed their original portable/signal checks. The outcome extension first failed the twelve-clip runtime assertion, the missing cue types, and the portable asset check for missing `victory.mp3`. After registration, synthesis, and the result-entry hook, focused runtime checks pass and the portable/signal suite passes all 15 tests, including twelve decoded cue subtests. SHA-256 comparison confirms the original ten MP3s are unchanged. New browser assertions cover outcome timing, distinct native playback, one-time delivery, combat cancellation, restart, and mute/re-enable behavior; their results belong in the current validation report.

Subjective listening was unavailable in this session: the audio-input tool rejected audio as unsupported. Signal measurements establish delivery, duration, levels, and clean boundaries; they do not establish perceived realism, satisfaction, or artistic quality. Native-browser playback and actual-game overlap/control checks are recorded separately in the battle-audio validation report when completed.
