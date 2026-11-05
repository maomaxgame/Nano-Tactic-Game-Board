# Mission types implementation plan

> **For agentic workers:** Use superpowers:executing-plans. Track steps below.

**Goal:** Add distinct survival and unlimited elimination missions, predictable reinforcement warnings, spawn blocking, and a compact persistent mission HUD.

**Architecture:** Infer mission type once from the existing map: a fortress means survival, otherwise elimination. Keep serializable mission state in `Game`; advance waves only at the start of a new player turn, after all enemy phases. Reuse damage resolution, enemy types, terrain rules, and the existing test/browser fixture tools.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, existing assert-based tests, Google Chrome. No new dependencies.

**Spec / original request:** `../../../../documents/my_request/request_model.md` (French request: “Deux types de missions : défense / survie et élimination”). Every numbered requirement is covered below.

**Branch:** `maxime_a/2026_11_05/13h43_feature_mission_types`

**Base commit:** `bd071f051ef62cb74379932a91837435cf4c32a4`

## Rules and scope

- Survival: random fixed inclusive 10–25 complete turns; defeat takes precedence, including final-turn damage. Eliminating all currently present enemies wins immediately (later user refinement); pending waves are cancelled. Existing loss of all protected buildings or friendly units still loses.
- Elimination: unlimited turns, all enemies at start, victory on last enemy destruction after checking defeats. Building protection applies when the map starts with protected buildings; a map without buildings can be an elimination battle.
- Random scenarios split equally between fortress survival and three-house elimination. Survival starts with 2–5 existing enemies; elimination with 4–7. No mini-boss needed.
- First wave at turn 1 + a random 3/5/7 turn interval; each following wave scheduled from the previous appearance turn with an independently chosen 3/5/7 interval. Schedule fixed once chosen, truncated at the survival limit.
- Announce 1–3 existing enemy types on distinct empty traversable nonbuilding cells at the start of the preceding player turn. Reveal count and cells only then. Reduce count for capacity; omit empty warnings. Markers and announcement remain stable for that full playable turn.
- At arrival, cancel a player-blocked spawn and deal 2 HP once using normal destruction rules. Other obstacles/enemies cancel that spawn without damage. Never relocate or postpone cancelled enemies. Report each outcome. Clear all warnings/markers on any result; no late spawning.
- HUD always shows type, objective and current turn. Exact requested French mission/countdown copy; inclusive remaining-turn count. Survival has both countdowns, next-turn enemy count, no-further-wave state, textual/icon urgency for impending wave and final three turns. Elimination has neither countdown. Mission summary stays fixed at the screen edge over a fullscreen board.
- No new enemy mechanics, dependencies, mission picker, unrelated refactor, or game audio changes. Existing combat interactions, animation cancellation, accessibility, resizing and restart retained.

## Change reach

- `src/game.ts`: `Game`, `createGame`, result checks, enemy-turn generator, wave scheduling and shared damage; all callers in `main.ts`, `interaction.ts`, and tests.
- `src/map.ts`: generator's fortress/house choice and initial army size; `src/scenario.test.ts` validates both.
- `src/interaction.ts`: mission/result/countdown text; `src/interaction.test.ts` and new `src/mission.test.ts`.
- `src/main.ts`, `src/style.css`: persistent compact HUD, announcements/reports, spawn markers and accessible cost text. Existing map navigation and combat paths preserved.
- `package.json`: include focused mission tests in existing command. No lockfile change.
- Existing `src/game.test.ts` and `src/interaction.test.ts`: adapt old five-turn/always-defense fixtures to explicit fortress survival.
- `tests/browser-server.mjs`, `tests/battle-feedback.html`, new `tests/missions.html`: deterministic survival/elimination/wave fixtures, browser checks without production test hooks.
- `docs/game-rules.md`, browser evidence: document rules, assumptions and checks.

## Review focus

- Last friendly dies while killing the final enemy: defeat takes precedence (engine test).
- Final enemy movement must finish before survival victory (generator test).
- Spawn damage kills final friendly: no later spawn or warning persists (engine test).
- Warning with fewer valid cells or none: count and markers agree and future schedule proceeds (engine/browser tests).
- Narrow viewport and expanded threat details must not scroll away mission/countdowns (Chrome checks).

## Task 1: Mission and reinforcement engine

**Files:** `src/game.ts`, `src/map.ts`, `src/mission.test.ts`, `src/game.test.ts`, `src/scenario.test.ts`, `package.json`.

**Interfaces:** `createGame(map, random?)`, `enemyTurnActions(game, random?)`, `runEnemyTurn(game, random?)`; serializable `game.mission` discriminates survival/elimination, survival stores fixed limit, next wave turn and announced spawn positions/types; `game.waveReport` stores arrival outcomes. `SPAWN_BLOCK_DAMAGE = 2`.

- [x] Write focused tests first; run `pnpm test` and verify failures show missing mission behavior.
- [x] Implement fixed mission configuration and defeat-first results; move complete-turn accounting after enemy movement.
- [x] Implement stable scheduled waves, full-turn warnings, terrain/capacity checks, per-spawn blocking, shared damage, cleanup and reports.
- [x] Adapt legacy defense fixtures and randomized scenario invariants; cover elimination beyond turn 25, limits 10/25 with enemies remaining, immediate survival elimination victory, final-turn damage/movement, 3/5/7 spacings, sizes 1/2/3, capacity 0/1, stability, partial/lethal/departed blocking, obstacle cancellation, terminal cleanup and repeat-call safety.
- [x] Run `pnpm test` (expected all pass), then commit `feat: add mission objectives and reinforcement waves`.

## Task 2: Persistent mission display and Chrome verification

**User refinement during implementation:** Remove the entire top banner and all redundant information. Use a fullscreen board with an immersive edge HUD: only mission type/objective/current turn and required survival counters/warnings remain permanently visible in a compact corner. Put controls at the lower edge. Remove logo, portrait, army/action summaries, inline rules and duplicated threat list; keep board threats, contextual previews, accessible live feedback and an on-demand reinforcement report. Check desktop and 360px full-board layout.

**Files:** `src/interaction.ts`, `src/interaction.test.ts`, `src/main.ts`, `src/style.css`, browser fixtures/checks, `docs/game-rules.md`.

**Interfaces:** consumes Task 1 state; text helpers provide mission summary and survival countdown/announcement copy; board markers use the same announced positions as arrival logic.

- [x] Write text and browser assertions first; confirm missing display behavior.
- [x] Add type-specific results/objectives, compact always-visible mission summary and two survival countdowns; warn with text/icon as well as color.
- [x] Render distinct spawn markers, accessible descriptions, pre-block cost and arrival report; clear terminal announcements and markers. Keep board actions usable.
- [x] Update deterministic fixtures and existing browser victory expectation to new survival duration. Document rule choices and test coverage.
- [x] Run `pnpm test`, `pnpm build` (expected all pass; no lint configured). Start `pnpm test:browser`, open `/tests/missions.html`, `/tests/battle-feedback.html`, `/tests/map-combat.html`, `/tests/combat-preview.html` in Google Chrome, inspect desktop and 360px layouts, capture visual evidence. Verify ordinary move/attack/end turn/restart and keyboard interactions alongside wave blocking.
- [x] Commit `feat: show mission objectives and wave countdowns`.

## Integration

- [x] Fresh whole-branch review; fix material findings with focused regression tests.
- [x] Merge latest local `main` into plan branch, rerun required checks if base changed.
- [x] Squash merge locally into `main` as `feat: add survival and elimination missions`; retain plan branch.
- [x] Run `pnpm test` and `pnpm build` on resulting `main`, inspect clean status, record squash SHA and remaining limitations. No remote actions.


## Initial verification record (before follow-ups)

- `pnpm test`: all 10 test files pass, including focused mission cases and final-turn squad/building defeat precedence.
- `pnpm build`: TypeScript and production build pass. No lint command configured.
- Google Chrome: mission checks 5/5 (including fullscreen desktop/360px HUD and 10/25-turn survival), map/combat 13/13, attack previews 8/8, battle feedback 10/10 including real browser audio and unavailable audio handling.
- Chrome evidence: `docs/screenshots/missions-browser-checks.png`, `docs/screenshots/missions-edge-hud-desktop.png`.
- User refinement replaces the original banner design: only required mission information remains permanent; board threats/health and contextual previews retained. Reinforcement outcomes available through the compact on-demand report.

- Fresh independent review of `bd071f0..472ee1c`: no concrete defects; ready to merge. Reviewer inspected code/tests read-only; checks above were run by implementer.
- Review scope decisions: visual taste judged from Chrome screenshots and explicit fullscreen/edge-HUD requirements; enemy counts, equal mission distribution and 2 HP blocking retained as documented balance choices. Extended human balance playtesting remains outside this change.
- Local main integration on plan branch: already up to date at recorded base.
- Squashed main tree: `pnpm test` passes all 10 test files; `pnpm build` passes. Plan branch retained; no remote operations.

## Follow-up: MP3 audio, starting camera and survival changes

Latest user instructions supersede the original survival rule: destroying every currently present enemy now wins immediately in survival, even with a future/announced wave. Defeat still takes precedence for the whole strike; clear pending waves on either result. Update mission objective and all tests/docs that previously required continuing on an empty map. Timed survival remains an alternative victory with enemies alive through the last complete turn.

Use eight actual MP3 assets with native HTML audio playback, replacing runtime oscillators. Generate original short effects locally with existing audio tooling; ship no new runtime dependency. Preload/prime clips on user input, keep four-voice bound, repeated-cue restart, cancellation on restart and safe autoplay/decode failure handling. Update native-media tests and Chrome fixtures; old AudioContext lifecycle changes are superseded by native MP3 playback.

Remove extra CSS `zoom: 1.5` that defeats automatic tile fitting. Preserve wheel zoom/panning and verify initial map fits 1100×720 and 360×640.

For a player blocking a spawn, expose its resolved damage as an enemy-phase action and reuse hit/death playback. Show damage on that tile once, preserve pre-impact health until the hit, then remove a lethally damaged unit after destruction feedback. Cancel that enemy regardless of lethal damage, keep other wave members independent, honor reduced motion, and cancel stale playback on restart.

- [x] Write focused failing tests for native MP3 playback, survival elimination/cleanup, spawn-block hit/death and initial camera fit.
- [x] Implement audio/assets and updated victory/objective rules using existing interfaces.
- [x] Implement damage playback for blocked spawns, including lethal/reduced-motion/restart cases.
- [x] Run `pnpm test`, `pnpm build`, MP3 codec validation and affected Google Chrome suites; update evidence/docs.
- [x] Review follow-up diff, commit on plan branch, integrate latest local main and squash fixes into main; verify resulting main.


### Additional confirmed follow-up scope

- One fixed random secondary objective per survival/elimination mission: no player unit lost; no building destroyed; Perfect units (no friendly damage); Perfect buildings (no building damage); Masterpiece (neither takes damage). User confirmed random single objective, bonus only. Fail permanently on relevant actual damage/destruction, never from forecasts; retain primary victory/defeat. Show one compact progress line and result status; reset on restart.
- Bottom enemy initiative rail with existing sprites and order numbers. Hover or keyboard focus highlights corresponding current board unit without selection/actions. Preserve turn/selection, handle moved/dead enemies, clear highlights on leave/restart/results; keep narrow viewport usable.
- Add focused secondary-objective matrix and initiative-order tests plus Chrome hover/focus and result coverage.

- Latest action-rule refinement: a successful player attack consumes any remaining movement. Move-then-attack remains legal, invalid attacks spend neither action, and enemy attack/reposition phases remain unchanged. Apply centrally, update status/feedback and behavior/browser tests.


### Follow-up implementation evidence

- Eight original MP3 files validated with `ffprobe`: MP3, mono, 44100 Hz, durations 0.14–0.42s; production build emits all eight as separate assets. Native audio clips are silently primed at user activation, safely replayed/cancelled, with four-voice limit and bounded volume.
- Focused RED→GREEN checks cover native MP3 behavior; survival elimination and wave cleanup; five secondary-objective injury/loss cases and preview isolation; nonlethal/lethal blocking hit/death; and player attack consuming movement while invalid attempts and enemy reposition remain unchanged.
- Follow-up independent review found one important initiative mismatch: attack forecasts contain projected future positions. Fixed by capturing actual `enemyTurnOrder` with each action snapshot, then presenting those real positions until the push stage. Regression uses a legal chained push with differing actual/projected enemy positions; test failed before fix and passes afterward, full 11-file suite green.
- Review scope: visual style and enemy balance retain documented choices and user-confirmed single random bonus; Chrome provides actual rendering/playback validation. Physical non-Chrome devices remain untested.


### Final follow-up validation

- `pnpm test`: 11/11 test files pass, including native MP3 cancellation, all five bonuses, block damage/death, real initiative snapshots and attack consuming movement.
- `pnpm build`: passes; all eight MP3 assets emitted separately. No lint configured and no dependency added.
- Google Chrome final tree: 10/10 mission/bonus/initiative checks, 10/10 battle/audio checks (all eight actual MP3 files decoded/played), 13/13 map/camera checks, 8/8 preview/action checks. Includes desktop/360px, early survival victory with announced wave, lethal block/restart, future-position initiative regression, and attack-before-move rejection.
- Updated evidence: `docs/screenshots/missions-browser-checks.png` and `docs/screenshots/missions-edge-hud-desktop.png`. Native mobile/non-Chrome playback and extended balance playtesting remain untested.
- Follow-ups integrated into local main after current main was merged into plan branch. Squashed main tree passes all 11 test files and production build; plan branch retained.
