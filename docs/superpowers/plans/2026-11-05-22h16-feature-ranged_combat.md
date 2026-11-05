# Ranged Combat and Enemy Intent Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement these tasks with TDD, then request an independent whole-branch review.

**Goal:** Implement the confirmed ranged combat, grenade effects, and discreet intent indicators.
**Architecture:** Extend the existing shared strike resolver so forecasts and committed attacks produce identical impact and blast metadata. Reuse the existing interaction marks, SVG overlay, staged playback, and sound player.
**Tech Stack:** TypeScript, Vite, CSS/SVG, HTMLAudioElement, existing assert-based Node tests.
**Spec:** `../documents/my_request/request_model.md` (original request and confirmed refinements).
**Branch:** `maxime_a/2026_11_05/22h16_feature_ranged_combat`
**Base commit:** `6e0f70f45206fdf1128575ebdade769b0b2e8aff`

## Global Constraints

- Work only inside this nano-tactic-board-game workspace; local Git only.
- One branch and plan for this related request; preserve unrelated work.
- Existing checkout is clean; use its dedicated feature branch without another worktree.
- Keep Long range ID 2 at range 5 / damage 2, Medium range ID 1 at range 3 / damage 3.
- Preserve close combat, Pusher, target eligibility, turn order, and existing mission rules.
- No new dependencies, no standalone linter configured. Use Google Chrome for browser checks.
- The user explicitly requested planning and implementation; proceed after committing this plan.
- Completion includes integration of latest local main, local squash merge, and verification on main.

## Original request and intended behavior

Implement all sections of the spec: direct fire hits only its first blocking obstacle; longest-range units launch grenades over intervening units; blasts hit units of either team and buildings in a five-cell orthogonal cross. Show accurate targeting previews for the selected player launcher and hovered enemy intents. Add grenade flight, explosion, and synchronized launch/impact sounds. Show enemy arrows only on source/target hover, with a one-shot approximately 200 ms reveal, straight for direct fire and curved for grenades. Replace the dotted readiness ring with a small static marker.

Exclusions: no new targeting modes, no terrain blast destruction, no balance changes, no new close-combat or Pusher behavior, no publication or remote Git operations.

## Assumptions and decisions

- Mountains and intact houses/fortresses block direct fire; water, forests, bridges, and building ruins do not add new projectile blocking rules.
- Existing diagonal targeting remains legal. Traverse every cell crossed by the center-to-center ray; an exact corner crossing enters the diagonal cell without treating corner-only neighboring cells as blockers.
- Grenade damage is applied independently once to every unit and destructible building in the cross, including units sharing a building cell.
- Hover previews remain silent and never mutate gameplay. Keyboard focus receives equivalent previews.
- Visual treatment: small static rust-red readiness chevron near the enemy sprite; no surrounding ring.
- Grenade sounds are local, original short effects added through the existing sound player.
- No unresolved gameplay decisions remain; cosmetic details use existing art and sound style.

## Confirmed refinements during execution

- The player requires a visibly moving grenade from the firing unit to the target along its curved trajectory. Browser validation must measure actual projectile movement, not only the presence of a path.
- Selected player units show blue source-to-impact trajectories on valid enemy hover: curved grenades, straight direct fire stopped at blockers, the same stable one-shot reveal as red enemy arrows.
- Grenades deal maximum damage 2 at the center and lower damage 1 on the four adjacent cells, equally for allies, enemies, and buildings. Previews and text must reflect this falloff.

## Review Focus

- Non-45-degree diagonal shots must not skip intervening occupied cells (Task 1).
- Unit and building on one blast cell must each receive exactly one hit (Task 1).
- Friendly fire may kill the launcher or end a mission; forecast and actual outcome must agree (Task 1).
- Hovering child elements, changing focus, rerendering, or zooming must not loop/restart a visible arrow (Task 2).
- Restart and reduced-motion settings must cancel/simplify effects without duplicate damage or stale sound (Task 3).

### Task 1: Resolve ranged impacts and grenade blasts

**Files:** Modify `src/game.ts`, `src/game.test.ts`; update affected combat assertions in existing tests only where requested behavior changes.
**Interfaces:** Extend `AttackForecast` with `impact?: Position` and `blast?: Position[]`. Real strikes carry their resolved impact; grenades also carry their clipped cross. Reinforcement damage can omit projectile metadata.

- [x] Add failing tests for unobstructed and intercepted direct shots on both teams, multiple allied/enemy blockers, mountains, buildings, ruins, diagonal rays, unchanged range, grenade cross/friendly fire/buildings/stacked cells/board edges, and forecast purity/equality with execution.
- [x] Run `pnpm test`; expected new assertions fail on missing interception or splash, not setup errors.
- [x] Resolve the first blocking cell for medium-range attacks before calling the shared damage code. Keep existing melee/Pusher paths.
- [x] Resolve grenades over units and apply damage once to each unit and building: 2 at the impact cell, 1 on each orthogonal neighbor. Preserve immutable effect snapshots and existing objective/result updates.
- [x] Populate impact/blast metadata for previews and enemy actions; enemy intent target identity must describe the actual first impact.
- [x] Replace old assertions requiring grenade immunity to collateral with the new cross rules; retain direct-fire no-push coverage.
- [x] Run `pnpm test` and `pnpm build`; expected both pass. Commit `feat: add ranged interception and grenade blasts`.

### Task 2: Render truthful hover previews and discreet readiness

**Files:** Modify `src/interaction.ts`, `src/interaction.test.ts`, `src/combat-animation.ts`, `src/combat-animation.test.ts`, `src/main.ts`, `src/style.css`, and browser fixtures/checks in `tests/`.
**Interfaces:** Consume Task 1 impact/blast metadata. Extend `intentConnections` with optional hovered position to filter source/planned-target visibility, retaining all-plan mode for action rendering. Use straight SVG paths for direct fire and curved paths for grenade blasts.

- [x] Add failing interaction/path tests: actual blocker marks rather than intended target; collateral units/buildings; no-hover hides all, enemy/target hover filters correctly, shared targets reveal every matching plan, grenade paths differ from direct paths.
- [x] Run `pnpm test`; expected new observable behavior assertions fail.
- [x] Use actual impact health and effects in text/marks. Player selection plus legal enemy hover shows a blue straight/curved trajectory, and the exact grenade cross including empty affected cells, allies, and buildings. Reuse stable path reconciliation for both teams.
- [x] Update enemy SVG groups by stable source/target/path identity so existing visible arrows are retained. Reveal paths once in 200 ms; arrowhead appears at completion; completed paths stay static. Clear unrelated/stale arrows on exit or state changes.
- [x] Show enemy blast cells with the corresponding hovered intent, independently from player targeting previews. Suppress previews during playback, dragging, or ended battles.
- [x] Replace dotted source circles with a small readiness chevron under the existing readiness condition. It remains visible without hover.
- [x] Honor reduced motion with immediately complete arrows; keep keyboard preview support and readable text.
- [x] Add deterministic browser fixture for player/enemy grenades, allied blockers, shared targets, buildings, and collateral. Run `pnpm test`, `pnpm build`; expected pass. Commit `feat: add accurate ranged targeting previews`.

### Task 3: Animate and sound grenade attacks; verify and integrate

**Files:** Modify `src/combat-animation.ts`, `src/combat-animation.test.ts`, `src/sfx.ts`, `src/sfx.test.ts`, `src/main.ts`, `src/style.css`; add local launch/explosion assets in `src/assets/sfx/`; update browser checks and this plan with evidence.
**Interfaces:** Extend `SoundCue` with grenade launch/impact cues; `strikeFeedback` emits them once at travel/hit stages. Main presentation consumes resolved impact and blast metadata.

- [x] Add failing tests for ID 2 grenade launch/impact feedback, a single impact stage for multiple victims, unchanged melee/direct cues, and new sound asset loading/playback.
- [x] Run `pnpm test`; expected new cue assertions fail.
- [x] Add original compact launch/explosion sound assets and register them with existing audio loading/cancellation.
- [x] Show a visible grenade following the arcing path during travel and a short explosion footprint at impact. Apply existing damage/death feedback to every victim, including buildings; do not reapply engine damage.
- [x] Keep sounds tied to stages, not victim count; previews silent, reduced motion simplified, restart cancels pending presentation/audio.
- [x] Run `pnpm test`, `pnpm build`, and `git diff --check`; expected all pass.
- [x] Start `pnpm test:browser`; verify deterministic ranged fixture in Google Chrome plus existing combat/mission regression pages. Capture screenshot evidence inside workspace.
- [x] Audit every spec section against tests and runtime evidence; obtain fresh whole-branch review, address consequential findings, and commit `feat: add grenade animation and sound effects`.

## Acceptance and evidence checklist

- [x] Both teams: first obstacle only for direct fire; straight preview stops there.
- [x] Both teams: longest-range grenades fly over units and damage exactly the cross, including allies/buildings, once per victim.
- [x] Forecasts, health/destruction, objectives, and actual outcomes agree; stats, eligibility, and turn sequence preserved.
- [x] Selected player launcher + legal enemy hover shows exact zone; clears correctly and causes no gameplay/audio side effects.
- [x] Enemy hover/source or planned target reveals only matching red arrows and grenade zones; shared targets supported.
- [x] One-shot fast reveal, no idle looping or rerender restarts; reduced motion immediate.
- [x] Dotted halo gone; discreet readiness marker retained independently of hover.
- [x] Actual grenade projectile/explosion, all-victim feedback, synchronized single launch/impact sounds, cancellation/settings respected.
- [x] Focused regression tests, full `pnpm test`, `pnpm build`, Google Chrome runtime evidence and independent review. The separate local integration gate below remains mandatory.

## Local integration gate

After implementation and review pass, merge the latest local main into the feature branch and rerun pnpm test and pnpm build. Switch to main, squash merge this branch, and commit with feat: add grenade combat and hover intents. Run pnpm test, pnpm build, git diff --check, and git status --short on the resulting main. Keep the feature branch. Report the actual squash SHA and post-merge results in the final response; do not infer them from pre-merge checks.

## Validation evidence

- pnpm test: all 11 test files pass, including first-blocker interception, diagonal rays, stacked buildings, 2/1 grenade falloff, friendly fire, self-damage, forecast parity, and damage-total text.
- pnpm build: TypeScript checks and Vite production build pass. No standalone lint command is configured.
- git diff 6e0f70f45206fdf1128575ebdade769b0b2e8aff --check: clean.
- Google Chrome ranged-combat.html?audio: 7 groups pass in normal and emulated reduced motion, including measured projectile displacement/curvature, blue player paths, stable hover/focus transitions, exact blast previews, native grenade audio playback, and restart cancellation.
- Chrome combat-preview.html: 8 groups pass. Chrome battle-feedback.html: 10 groups pass with real native audio and unavailable-audio fallback.
- Chrome enemy-hover.html: 7 groups pass, including pending-miss readiness and actual-blocker preview marks.
- Chrome map-combat.html: 13 groups pass; missions.html: 10 groups pass; unit-sizing.html: 7 groups pass.
- Independent whole-branch review found two consequential issues (hover state cleared by focus/rerender, and inaccurate total blast damage text). Both have regression coverage and are fixed. Further runtime validation caught inactive inserted SVG motion; explicit beginElement now passes actual movement checks.
- Visual evidence outside the front-end Git repository: ../documents/grenade-preview.png and ../documents/ranged-checks-reduced.png.
