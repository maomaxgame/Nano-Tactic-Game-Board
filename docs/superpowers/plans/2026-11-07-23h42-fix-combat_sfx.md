# Cutter and Rifle SFX Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan inline, with TDD and a final independent review. Track steps below.

**Goal:** Give Cutter a heavy knife slash and wet target impact, and Rifle a sharper bullet impact, preserving every other sound and audio behavior.

**Branch:** `maxime_a/2026_11_07/23h42_fix_combat_sfx`

**Base commit:** `ab56e0c9efc23d666d95de57dea5d2ca2c45c5bb`

**Spec:** `../../../../documents/my_request/request_model.md` (outside the front-end Git repository).

**Original request:** “refacto sfx for unit cutter -> make more slash big knife and ouch more splash. refacto sfx for unit rifle -> make the ouch more gun shot.” Confirmed: “ouch” is target impact, not a voice; Rifle firing must stay unchanged.

**Architecture:** Keep deterministic synthesis and native MP3 playback. Existing `strike` and `strike-impact` serve Pusher and reinforcement damage, so preserve their files and add `slash` / `slash-impact` for Cutter. Only Rifle's existing `shot-impact` asset is replaced; routing stages and visual impact types stay unchanged.

**Tech Stack:** Existing TypeScript/Vite, Node.js, FFmpeg, pnpm 10.20.0, Google Chrome. No dependencies added.

## Scope and constraints

- Audio only: no gameplay, artwork, UI, music, voice, or timing changes.
- New Cutter clips retain the original 0.30 s attack and 0.33 s impact lengths; Rifle impact remains 0.31 s.
- Keep `shot.mp3` and all eleven unaffected existing MP3s byte-identical to Base commit.
- Preserve priming, gain, volume/mute, four-voice cap, replay, cancellation, error recovery, missed attacks, and drowning/outcome cues.
- Assume “splash” means a short wet splat with scattered droplets. The surrounding game palette supplies the style; no external sample reference is required.
- Signal measurements cannot prove artistic quality. Attempt listening only if supported, and state any limitation.

## Review focus

- Pusher and reinforcement impacts must retain original sounds, including zero-damage contact (routing tests and byte comparison).
- Both teams must play Cutter slash at travel and wet impact only on contact; misses remain silent (routing and Chrome battle tests).
- Rifle must retain its firing asset and projectile timing (byte comparison and Chrome battle tests).
- The expanded palette must still prime, mute, replay, cancel, and limit overlap (runtime and Chrome audio options/palette tests).
- New effects plus music must retain headroom, clean edges, and audible bodies (all original signal assertions plus expanded four-cue combination sweep).

## Task 1: Focused combat sound redesign

**Files:**
- Modify: `scripts/compose-sfx.mjs`, `src/sfx.ts`, `src/combat-animation.ts`.
- Add: `src/assets/sfx/slash.mp3`, `src/assets/sfx/slash-impact.mp3`.
- Replace: `src/assets/sfx/shot-impact.mp3`.
- Tests: `src/combat-animation.test.ts`, `src/sfx.test.ts`, `scripts/sfx-assets.test.mjs`.
- Fixtures: `tests/audio-palette.html`, `tests/audio-options.html`, `tests/battle-feedback.html`, `tests/music-integration.html`, `tests/ranged-combat.html` (also asserts the native clip count).
- Documentation: `docs/audio/sfx.md`, `docs/validation/cutter-rifle-sfx-chrome.txt`.
- Inspect but preserve: `src/main.ts` call sites, `tests/browser-server.mjs`, `package.json` (existing commands already include affected tests).

**Interfaces:** Existing `strikeFeedback(unitID: UnitID, stage: StrikeStage)` continues returning `{ cue: SoundCue | null, impact: 'projectile' | 'melee' | 'grenade' | null }`. Add two `SoundCue` values and registrations; no playback API changes.

- [x] Establish baseline: `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm test:sfx:signal`; inspect existing source, callers, and fixtures.
- [x] Write routing regressions with literal expected cues: Cutter `slash`/`slash-impact`, Pusher `strike`/`strike-impact`, Rifle `shot`/`shot-impact`, Grenade unchanged. Retain miss, drowning, reinforcement, and timing assertions. Expand native clip/asset checks to fourteen distinct clips; include both new cues in decoding and all four-cue combinations.
- [x] Run focused tests and confirm failures identify Cutter's old shared routing and absent slash files, before production changes: `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/combat-animation.test.ts src/sfx.test.ts`, then `node --test .test-dist/combat-animation.test.js .test-dist/sfx.test.js scripts/sfx-assets.test.mjs`.
- [x] Add slash synthesis with a pronounced rising blade swish and low weight; add a wet impact with brief body and dispersed resonant droplets. Sharpen Rifle impact with a ballistic crack and compact pressure body. Preserve original recipes and deterministic per-cue seeds for unrelated assets.
- [x] Register and route Cutter cues only. Update fixture counts and specific Cutter expectations without removing assertions. Extend palette overlap checks to exercise new cues as well as original cues.
- [x] Render: `node scripts/compose-sfx.mjs`. Compare every existing MP3 against Base commit; only `shot-impact.mp3` may differ. Rerender once and compare hashes to establish reproducibility.
- [x] Run focused tests, `pnpm test:sfx:signal`, `pnpm test`, `pnpm lint`, and `pnpm build`; all must pass. Record decoded durations/peaks/RMS and true-peak/loudness measurements for modified/new cues using FFmpeg.
- [x] Start `pnpm test:browser`; use Google Chrome to run `/tests/audio-palette.html`, `/tests/audio-options.html`, `/tests/battle-feedback.html`, `/tests/music-integration.html`, and `/tests/ranged-combat.html?audio`. Inspect actual reported assertions and real Cutter/Rifle combat, overlaps, synchronization, mute, volume, restart, and preserved Pusher behavior.
- [x] Update audio documentation and validation record with real results, hashes, coverage, and listening limitations. Commit implementation on the plan branch.
- [x] Obtain fresh whole-branch code review; resolve material findings with focused regression proof. Integrate latest local `main`; rerun required checks if integration changes the tree.

## Final integration gate

Squash merge locally to `main` per `readme_flow_implement.md`, retain plan branch, then run `pnpm test`, `pnpm lint`, `pnpm build`, and `pnpm test:sfx:signal` on resulting `main`. Report squash SHA and remaining limitations.

## Acceptance

All three requested sound changes are rendered and used at their existing combat stages. Pusher, reinforcement, Rifle firing, and other existing assets remain unchanged. Fourteen cues pass runtime/asset/signal checks, all affected Chrome scenarios pass, and documentation reports measurements and any subjective-listening limitation. Required post-merge checks pass on local `main`; no network push or branch deletion.

## Execution record

Implementation commit: `77fbf38`. Independent whole-branch review found no Critical, Important, or Minor issues and approved merging. `git merge main` reported already up to date. Validation evidence: `docs/validation/cutter-rifle-sfx-chrome.txt`. The final integration gate is verified against local Git history and the post-merge command results.
