# Combat Readability and Victory Cue Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task by task. The user explicitly requested both planning and implementation.

**Goal:** Show accurate squad statistics, replace the victory cue with a futuristic 3-second fanfare, and keep announced enemy blast areas visible without hovering.

**Architecture:** Reuse combat stat helpers in the existing interaction presentation module. Draw persistent enemy areas from displayed attack forecasts, keeping hover details and player previews separate. Recompose only the victory asset using the existing deterministic SFX composer and preserve its runtime integration.

**Tech Stack:** TypeScript, Vite, CSS, existing Node test runner and browser fixtures, Google Chrome CDP, ffmpeg.

**Spec:** `../documents/my_request/request_model.md` (relative to repository root); its three screenshots are current-state references, inspected before planning.

**Branch:** `maxime_a/2026_11_14/22h25_feature_combat_readability`

**Base commit:** `8a128db650347edcd6e2b42fee2fa3fa631d2ffc`

## Original request and scope

1. Team selection from the world map: current/maximum PV, attack DMG, MOV; totals include equipped bonuses, displayed as `3 DMG (+1)`. Omit zero-bonus suffixes, sum duplicate equipment, preserve wounds and describe special attacks accurately.
2. Victory: joyful futuristic melody, 3 seconds, strictly below 250,000 bytes, coherent with current BGM, controlled by existing SFX settings.
3. Combat: show all currently announced enemy areas without hover; existing central red, lighter peripheral red, correct overlap/update/removal, isometric projection and preserved tactical information.

Exclusions: combat rules, saves, new settings, other sound assets/BGM, HUD redesign, new map objects, dependencies, remote Git operations and deployment.

## Global constraints

- Work only inside this nano-tactic-board-game workspace. The front-end checkout is clean, so use its requested plan branch in place; another worktree is unnecessary.
- Preserve functionality, keyboard/touch controls, health meters, equipment badges and screen-reader information.
- Map remains 2D isometric; HUD stays screen-aligned.
- Use `pnpm` 10.20.0. Existing Node is v26.0.0 and satisfies the supported floor.
- Browser checks use headless Google Chrome with `--mute-audio`; focused audio playback is separate from browser checks.
- Preserve existing assertions, adapting only superseded presentation/asset bounds. Add tests at missing behavior boundaries.
- Local plan commit, implementation commits, integrate latest local main, then local squash merge and verify. Retain task branch.

## Assumptions and decisions

- Bonus suffixes describe equipped upgrades only; PV bonuses describe maximum health, never restore a wounded unit.
- For damage, display normal per-target damage rather than a hypothetical sum across victims. Grenades show center and splash; Pusher/Medic distinguish direct damage from collisions/poison/healing.
- Persistent areas cover `outcome.blast` of displayed announced forecasts, including empty cells. Enemy range and hypothetical actions remain separate. Hover still controls verbose badges.
- Reuse the current SFX synthesis/mixing pipeline. Compose an original 3-second electric-synth fanfare with fast short opening notes, a rhythmic relaunch and a shorter sustained final major chord, following the user’s FF13-style rhythmic reference, with electronic BGM-like timbre rather than organ; use current BGM as timbre/mix reference.
- No unresolved decision blocks implementation.

## Review focus

- Owned but unequipped bonuses must not inflate statistics; duplicate equipped bonuses must add once each.
- Wounded units retain current PV and accessible meter values after richer labels.
- Poison and collision must not look like guaranteed direct damage.
- Hover exit, dragging, rotation and player previews must not erase announced enemy areas; central targets win visual overlap.
- Victory respects disabled/zero-volume SFX, plays once per result and does not change the other thirteen assets or BGM.

## Task 1: Accurate team-selection statistics

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `src/main.ts`, `tests/team-statistics.html`; adjust `src/style.css` only if visual verification requires it.

**Interfaces:** Produce `teamUnitStatistics(unit: RosterUnit): { health: string, damage: string, movement: string }`; consume existing `unitMaxHealth`, `unitMovement`, `unitAttackDamage`, `upgradeCount`. Existing `interaction.test.ts` is already in `pnpm test`.

- [x] Add literal tests for ordinary units, duplicate power/movement/protection bonuses, a wounded unit, grenade center/splash, Pusher and Medic. Run `pnpm test` and confirm missing formatter fails.
- [x] Implement the formatter in the existing presentation module and render its three fields in `openTeamSelection`, retaining meter semantics, badges and selection controls.
- [x] Add a real browser fixture that seeds isolated browser storage, opens the campaign team picker, checks rendered statistics/meter/selection and fits at 390px. Verify existing `upgrades`, `services-integration` and `menu-flow` scenarios.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; commit `feat: show squad stats and equipped bonuses`.

## Task 2: Persistent enemy areas

**Files:** `src/main.ts`, `src/style.css`, `tests/enemy-areas.html`; use existing `tests/fixture.html` and ranged authored scenario without adding production test hooks.

**Interfaces:** Consume `connectionPlans: EnemyAttackPreview[]` populated from `displayedIntents`, `outcome.blast`, `outcome.impact`, and tile coordinates. Preserve `data-blast` for transient player/hover areas; add a persistent tile class for enemy splash and its accessible description.

- [x] Add a browser check that compares announced grenade forecasts with rendered tiles before hover; verify it fails on the baseline.
- [x] Mark persistent blast tiles during `renderCell`, based on all displayed forecasts. Keep center color higher priority than peripheral areas; prevent transient blast overlay from washing out centers. Preserve hover details and player blast previews.
- [x] Extend the fixture with real rerenders after intent changes, resolved/dead attacker, off-map, overlapping grenade attacks, simultaneous player preview, board rotation and drag/hover exit. Check all four rotations and large mini-boss blast footprints.
- [x] Verify `combat-preview`, `ranged-combat`, `enemy-hover`, `combat-indicators`, `board-rotation`, and new `enemy-areas` in Chrome; save and inspect a screenshot.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; commit `feat: keep enemy blast areas visible`.

## Task 3: Victory melody and final verification

**Files:** `scripts/compose-sfx.mjs`, `scripts/sfx-assets.test.mjs`, `src/assets/sfx/victory.mp3`. Existing `src/sfx.ts` and SFX settings/callers should remain unchanged.

**Interfaces:** Existing `render(cue, seconds, targetRms, compose)` and `SoundEffects.play('victory')`; preserve MP3 44.1kHz stereo and current volume/mute/result lifecycle.

- [x] Update victory-specific duration and byte assertions to 3 seconds and `< 250000`; retain bounds for other cues. Enforce duration in the existing decoded signal tests, keeping the default suite free of a new ffprobe dependency; keep the existing decoded buffer, which accommodates 3 seconds. Run asset test and confirm old cue fails duration.
- [x] Add optional cue selection to existing composer so regenerating victory cannot overwrite unrelated assets. Replace victory composition with an original electric-synth fanfare with the requested short-note rhythm, sustained major resolution and quiet tail; generate only victory.
- [x] Run `node --test scripts/sfx-assets.test.mjs` and `pnpm test:sfx:signal`; inspect measured duration, bytes, RMS, peak, quiet edges and mix headroom. Compare other assets with Base commit.
- [x] Perform focused playback of a short existing-BGM excerpt and new victory; stop playback afterward. Verify existing Chrome `audio-options`, `music-integration`, `battle-feedback` and relevant result checks with output muted.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; commit `feat: add futuristic victory melody`.
- [x] Obtain one independent whole-branch review, fix substantive findings with a failing regression test, and record evidence under `../documents/validation/request-model-2026-11-14/`.
- [ ] Merge latest local `main` into plan branch, rerun required checks, then squash merge into local `main` with `feat: improve squad stats and combat readability`. Rerun required checks and browser scenarios on main; record final SHA and report any limitations.

## Validation commands and evidence

From the front-end repository: `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm test:sfx:signal`, `pnpm test:browser` (fixture server only).

Chrome harness: execute affected `/tests/*.html` and require their reported `data-state="passed"`; save JSON, desktop/mobile team screenshots and persistent-area screenshots. Use CDP with a dedicated headless Chrome profile inside validation directory, `--mute-audio`, without native desktop control.

Audio: `ffprobe -v error -show_entries format=duration,size -of json src/assets/sfx/victory.mp3`; decoded signal test must pass including quiet edges and four-cue/music mix headroom. Inspect production build asset and result integration.

Baseline logs: `../documents/validation/request-model-2026-11-14/baseline-{test,lint,build}.log`.
