# Tactical sound effects

All fourteen MP3s are original, deterministic synthesis from [`scripts/compose-sfx.mjs`](../../scripts/compose-sfx.mjs). No recordings, downloaded samples, soundtrack excerpts, or new dependencies are used. The Cutter/Rifle update adds `slash` and `slash-impact` for Cutter and replaces only Rifle's `shot-impact`. The other eleven existing assets remain byte-identical to commit `ab56e0c9efc23d666d95de57dea5d2ca2c45c5bb`, including Rifle firing (`shot`), Pusher (`strike` / `strike-impact`), reinforcement damage (`strike-impact`), and both outcomes. Combat stage timing, 0.5 runtime gain, voice limits, cancellation, unlock, volume, mute, and non-blocking failures remain unchanged.

The palette uses short mechanical and material contacts, inharmonic damped resonances, filtered air/water excitation, and saturated pressure bodies. Discrete details communicate each action; stereo room taps are only 29/43 ms at low levels. It favors readable game Foley over literal weapon simulation. Unfiltered noise and sustained electronic beeps are avoided. Outcome cues add rounded harmonic tones: a rising C-major fanfare for victory and a descending minor phrase settling into a low resonance for defeat.

| Cue | Design | Duration | Bytes | Sample peak | RMS | LUFS-I |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| move | Two weighted footfalls, sole contact, small mechanical latch | 0.27 s | 5,477 | 0.406 | 0.062 | -25.3 |
| shot | Sharp report, pressure body, metal mechanism, short room return | 0.50 s | 9,239 | 0.528 | 0.091 | -19.2 |
| shot-impact | Rifle bullet crack, compact pressure body and scattered chips | 0.31 s | 5,895 | 0.537 | 0.093 | -18.7 |
| slash | Cutter: rising broad blade swish, low weight and brief steel edge | 0.30 s | 5,895 | 0.403 | 0.091 | -17.4 |
| slash-impact | Cutter: wet slap/body with dispersed short descending droplets | 0.33 s | 6,313 | 0.516 | 0.097 | -19.6 |
| strike | Pusher: short rising air displacement into physical contact | 0.30 s | 5,895 | 0.456 | 0.082 | -20.9 |
| strike-impact | Pusher/reinforcement: dense low/mid thump with short material resonance | 0.33 s | 6,313 | 0.507 | 0.113 | -20.4 |
| grenade-launch | Latch, hollow launcher pressure, departing air | 0.36 s | 6,731 | 0.516 | 0.094 | -20.7 |
| grenade-impact | Heavy pressure, low rumble, twelve dispersed debris contacts | 1.12 s | 18,852 | 0.418 | 0.099 | -20.5 |
| drown | Plunge, hollow water body, descending submerged bubble cluster | 1.42 s | 23,867 | 0.498 | 0.069 | -23.0 |
| confirm | Restrained rising pair of tactile contacts | 0.13 s | 2,969 | 0.162 | 0.027 | -33.5 |
| back | Restrained falling pair of tactile contacts | 0.13 s | 2,969 | 0.174 | 0.027 | -33.5 |
| victory | Rising four-note major fanfare, tactile attacks, bright closing chord | 1.70 s | 28,465 | 0.329 | 0.082 | -18.3 |
| defeat | Descending minor phrase, darker low chord and pressure tail | 1.80 s | 29,719 | 0.299 | 0.072 | -20.2 |

Measurements describe decoded 44.1 kHz stereo, 128 kbps MP3s before the existing runtime gain. LUFS-I uses FFmpeg `ebur128`, with each clip padded to three seconds of digital silence so clips shorter than the 400 ms analysis window can be measured. These short-cue figures are approximate comparisons rather than long-program loudness targets. Combat is roughly -17 to -21 LUFS; movement, water tail, and UI are deliberately quieter. The updated bullet impact, slash, and wet impact measure -5.4, -7.9, and -5.7 dBFS true peak respectively; assets have no clipping. The signal suite checks all 495 combinations of four distinct gameplay cues at five music offsets, including a loop wrap, preserving coverage of the original ten gameplay cues. Maximum measured mix sample peak is 0.973078 at the existing 0.5 gains with battle music. This is a measured set of alignments, not an exhaustive guarantee for every possible timing offset.

Outcome playback uses the existing result-entry guard after final action playback finishes. It clears lingering combat effects, then plays the matching cue once when the result becomes visible; it does not replay on renders, visibility changes, or channel re-enable. Restart clears the outcome. Both cues use the existing SFX level and mute controls; muted outcomes are discarded. Battle music stops at the result, so outcome cues are validated individually rather than added to arbitrary combat combinations.

## Reproduce and verify

From the front-end directory, with Node.js and the installed FFmpeg available:

```sh
node scripts/compose-sfx.mjs
pnpm test
pnpm test:sfx:signal
```

The renderer keeps temporary WAVs inside `.superpowers/sfx-render/`. It seeds each cue independently, fades edges, removes DC, limits synthesis gain, and encodes the unchanged production paths. Repeated renders on the same FFmpeg version produce identical MP3 bytes; encoder versions may differ.

`pnpm test` includes the portable asset presence, MPEG header/sample-rate, size, and distinct-hash checks. It does not require FFmpeg. `pnpm test:sfx:signal` explicitly enables decoding and checks all fourteen durations, finite samples, sample headroom, DC offset, soft attack edges, quiet endings, sustained shot/explosion/water bodies, quieter UI RMS, sustained outcome bodies, and the twelve-gameplay-cue four-cue/music combination sweep. Existing SFX runtime tests retain their behavior assertions across all fourteen clips.

For a loudness/true-peak measurement of any cue:

```sh
ffmpeg -hide_banner -i src/assets/sfx/shot.mp3 -af apad=whole_dur=3,ebur128=peak=true -f null -
```

## Earlier palette/outcome verification

The new checks first failed on the original assets: shot was 0.18 s, drowning 0.42 s, grenade impact 0.48 s, and UI RMS exceeded combat. Movement also failed the soft-start check. Replacement gameplay assets passed their original portable/signal checks. The outcome extension first failed the twelve-clip runtime assertion, the missing cue types, and the portable asset check for missing `victory.mp3`. After registration, synthesis, and the result-entry hook, focused runtime checks pass and the portable/signal suite passes all 15 tests, including twelve decoded cue subtests. SHA-256 comparison confirms the original ten MP3s are unchanged. New browser assertions cover outcome timing, distinct native playback, one-time delivery, combat cancellation, restart, and mute/re-enable behavior; their results belong in the current validation report.

## Cutter/Rifle verification and limits

New routing and fourteen-clip tests first failed against the previous Cutter mapping, twelve-clip registration, and missing slash assets, then passed after implementation. Reinforcement feedback is checked for every unit role. Eleven unchanged asset hashes and a repeated deterministic render protect unrelated audio, including Rifle firing and Pusher. The expanded signal suite passes 17 tests, including all fourteen decoded cues and the 495-combination mix sweep.

Native Google Chrome checks cover all fourteen cues, the original overlap group plus Cutter/Rifle overlap, live volume/mute, restart, music independence, and actual friendly/enemy combat synchronization. Results and commands are recorded in [`cutter-rifle-sfx-chrome.txt`](../validation/cutter-rifle-sfx-chrome.txt).

Subjective listening is unavailable through the current tools. Actual native playback and signal measurements establish delivery, duration, levels, and clean boundaries; they do not establish perceived realism, satisfaction, or artistic quality. Use `/tests/audio-palette.html` to audition `slash`, `slash-impact`, and `shot-impact` individually or against music.
