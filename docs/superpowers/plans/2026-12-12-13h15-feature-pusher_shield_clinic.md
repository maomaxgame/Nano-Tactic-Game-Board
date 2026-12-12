# Pusher shield and instant clinic implementation plan

Branch `maxime_a/2026_12_12/13h15_feature_pusher_shield_clinic`

Base commit `ed47805ed59e4880c03164e155de39e8fa0400e2`

Request `../documents/my_request/request_model.md` from the application root. Implement the standard Pusher action for both teams and replace timed clinic treatment with confirmed immediate healing. Keep the existing mini-boss roster and service access rules.

## Shield rules and combat

- [x] In `src/tactical-flow.test.ts`, exercise the second click after movement with and without a target, staying in place, three uses per unit, a rejected fourth use, and resetting in a new battle. Run the focused tests before editing the rules.
- [x] Track shield uses, whether the unit actually moved, and the active shield in `src/game.ts`. Track the AI cooldown by round. Make the same activation predicate available to action availability, interaction, and AI. Keep older checkpoint units usable and validate new saved fields in `src/player-progress.ts`.
- [x] In `src/game.test.ts` and `src/medic.test.ts`, establish shield expiration, blocked HP loss and displacement, the three requested collision outcomes in forecasts and committed results, and Medic healing and poison. Reuse shared attack resolution and damage application. Handle tile removal consistently with anchored units and retain position-dependent defeat rules for units without a shield.
- [x] In `src/enemy-ai.test.ts`, cover preserving immediate wins and legal drowning pushes, establishing a future drowning push, intercepting a real threat to a unit or building, choosing ordinary actions without a useful defensive position, cooldown, and zero remaining uses. Build on enemy movement and attack forecasts, keeping protection relative to the team's actual units and objectives.

## Combat presentation

- [x] Connect `src/interaction.ts` and `src/main.ts` to the existing unit details, accessible combat feedback, and playback system. Show shield uses on both teams, show unavailable feedback even when an ordinary push remains available, and render 0 PV for shield-blocked damage while retaining Medic and collateral effects.
- [x] Derive the planting and planted frames from the existing Pusher artwork and reference files using the map artwork workflow. Retain the source and document the frames and stable ground pivot in `docs/artwork-prompts.md`. Integrate up to four frames using `src/unit-animation.ts`, `src/style.css`, and the playback system.
- [x] Add a short metallic impact with a low thump using the existing SFX pipeline in `scripts/compose-sfx.mjs` and `src/sfx.ts`. Play one cue at ground contact and verify normal and reduced-motion playback, volume and mute.

## Instant clinic

- [x] In `src/player-progress.test.ts`, cover prices of 3, 5 and 8 coins, exact funds, insufficient funds, repeat confirmation, upgraded maximum health, immediate deployment availability, persistence, and legacy paid care with and without an active mission.
- [x] In `src/player-progress.ts`, validate offers again before confirmation, update health and coins together, and complete previously paid care during save loading. Keep active mission state and its checkpoint valid.
- [x] Rework `src/clinic-panel.ts` and its styles for a French confirmation step with the quoted price, accessible cancellation, safety against stale offers, and immediate update. Use the same panel in campaign and service preview. Update the service fixture and browser expectations for the instant treatment flow.

## Verification and integration

- [x] Run `pnpm test` (includes deployment integration), `pnpm lint`, `pnpm build`, and `pnpm test:sfx:signal`.
- [x] Run `pnpm test:browser pusher-shield tactical-flow combat-preview medic campaign clinic services-integration enemy-ai battle-feedback asset-preload audio-options audio-palette performance` and `pnpm test:browser --reduced pusher-shield`. Inspect the shield and mobile clinic in headless Chrome at gameplay scale.
Commit implementation on this branch, integrate latest local `main`, rerun required checks, and squash into local `main`. Verify resulting `main` and keep the feature branch.
