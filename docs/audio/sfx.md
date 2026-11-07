# Tactical sound effects

All ten MP3s are original, deterministic synthesis from [`scripts/compose-sfx.mjs`](../../scripts/compose-sfx.mjs). No recordings, downloaded samples, soundtrack excerpts, or new dependencies are used. Existing cue paths, playback timing, 0.5 runtime gain, voice limits, cancellation, unlock, volume, mute, and non-blocking failures remain unchanged.

The palette uses short mechanical and material contacts, inharmonic damped resonances, filtered air/water excitation, and saturated pressure bodies. Discrete details communicate each action; stereo room taps are only 29/43 ms at low levels. It favors readable game Foley over literal weapon simulation. Unfiltered noise and sustained electronic beeps are avoided.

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

Measurements describe decoded 44.1 kHz stereo, 128 kbps MP3s before the existing runtime gain. LUFS-I uses FFmpeg `ebur128`, with each clip padded to three seconds of digital silence so clips shorter than the 400 ms analysis window can be measured. These short-cue figures are approximate comparisons rather than long-program loudness targets. Combat is roughly -19 to -21 LUFS; movement, water tail, and UI are deliberately quieter. Maximum measured true peak is -5.2 dBFS; assets have no clipping. Offline mastering reserves additional room for the existing four-voice limit and music. The signal suite checks all 210 combinations of four simultaneous cues at five music offsets, including a loop wrap: maximum tested mixed peak is 0.904 at the existing 0.5 gains. This is a measured set of alignments, not an exhaustive guarantee for every possible timing offset.

## Reproduce and verify

From the front-end directory, with Node.js and the installed FFmpeg available:

```sh
node scripts/compose-sfx.mjs
pnpm test
pnpm test:sfx:signal
```

The renderer keeps temporary WAVs inside `.superpowers/sfx-render/`. It seeds each cue independently, fades edges, removes DC, limits synthesis gain, and encodes the unchanged production paths. Repeated renders on the same FFmpeg version produce identical MP3 bytes; encoder versions may differ.

`pnpm test` includes the portable asset presence, MPEG header/sample-rate, size, and distinct-hash checks. It does not require FFmpeg. `pnpm test:sfx:signal` explicitly enables decoding and checks all ten durations, finite samples, sample headroom, DC offset, soft attack edges, quiet endings, sustained shot/explosion/water bodies, quieter UI RMS, and the four-cue/music combination sweep. Existing SFX runtime tests retain their behavior assertions.

For a loudness/true-peak measurement of any cue:

```sh
ffmpeg -hide_banner -i src/assets/sfx/shot.mp3 -af apad=whole_dur=3,ebur128=peak=true -f null -
```

## Verification record and limits

The new checks first failed on the original assets: shot was 0.18 s, drowning 0.42 s, grenade impact 0.48 s, and UI RMS exceeded combat. Movement also failed the soft-start check. Replacement assets pass all 13 portable/signal checks, including the ten decoded cue subtests.

Subjective listening was unavailable in this session: the audio-input tool rejected audio as unsupported. Signal measurements establish delivery, duration, levels, and clean boundaries; they do not establish perceived realism, satisfaction, or artistic quality. Native-browser playback and actual-game overlap/control checks are recorded separately in the battle-audio validation report when completed.
