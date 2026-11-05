# Request: battle results, randomized scenarios, and audiovisual action feedback

In `nano-tactic-game-board-front/`, make battle outcomes clear, generate a different combat scenario whenever a battle starts, and add short action sounds and distinct visual hit effects so combat is easier to follow.

## Battle result UI

- When the battle ends, display a prominent **Victory** or **Defeat** label centered in the game area. Use the existing match result as the source of truth.
- Give the label a short, subtle entrance animation, such as a fade with a slight scale change. Play it once per battle result, after any final combat animation finishes.
- Place a **New battle** button centered directly below the result label.
- Clicking the button must reuse the existing match-reset lifecycle, dismiss the result display, and start a fresh battle with a newly generated combat scenario.
- Keep the result display hidden while a battle is in progress.

## Visual direction

- Keep the UI coherent with the game's existing graphics, with an **Into the Breach**-inspired tactical feel: compact panels, clear borders, readable labels, and restrained animation.
- Reuse the game's existing palette, typography, tiles, and button styles. Extend the current design rather than redesigning the game or introducing unrelated artwork.
- Keep the result label and button readable on desktop and narrow screens.
- Respect `prefers-reduced-motion` and make the button keyboard accessible, with visible focus.

## Combat impact animations

- Add two distinct, short visual effects on targets actually hit: a **projectile impact** for shots and a **melee impact** for close-range blows.
- Projectile impacts should use a compact flash or sparks; melee impacts should use a brief directional strike or contact effect. Keep both consistent with the existing graphics and the Into the Breach-inspired direction.
- Anchor each effect to the struck unit or building and synchronize it with the existing hit/contact animation phase and its corresponding impact sound. Show it at the impact position before any push or removal of the target.
- Apply the feedback to both friendly and enemy attacks, using existing attack types and combat outcomes. Do not introduce a new weapon or combat mechanic to support an effect.
- Play each effect once per resolved hit. Previews, invalid attacks, empty targets, and ordinary UI updates must not produce target-hit effects. Keep the board readable and clean up effects after playback or a battle reset.
- Respect `prefers-reduced-motion`, using brief low-motion feedback instead of moving or shaking the target.

## Action sound effects

Add eight distinct, short SFX with a restrained retro/mechanical character that matches the game's visual style:

| Action | Playback moment |
| --- | --- |
| Unit movement | When a committed unit move starts. |
| Shot | When a projectile is fired. |
| Melee blow | When a close-range strike starts. |
| Drowning | When a unit actually falls into water and is destroyed. |
| Projectile impact | When a shot hits its target, synchronized with the visual impact. |
| Melee impact | When a blow contacts its target, synchronized with the visual impact. |
| Confirmation click | When an existing UI confirmation action is accepted. |
| Back/cancel click | When an existing UI back, cancel, or close action is performed. |

- Use the same combat cues for both teams. Keep launch/strike sounds distinct from impact sounds, and drowning distinct from ordinary impacts.
- Trigger sounds from committed actions and resolved combat events, not hover, selection previews, or rendering. Play each cue once at its intended moment; avoid accidental duplicate playback or excessive overlap during chained actions.
- Support keyboard activation of UI actions as well as pointer clicks. Do not create new back or confirmation flows just to use these sounds.
- Keep sounds quiet, brief, and consistent in volume. Respect any existing sound setting and browser audio restrictions: unlock audio through a user gesture and keep gameplay working if playback is unavailable.
- Use native browser audio capabilities or small local audio assets without adding a dependency. Keep the project's agent-status melodies separate; do not use its task-completion or user-interaction sounds as game SFX.
- Clear pending sound cues when resetting a battle so sounds from the previous scenario do not play in the new one.

## Randomized combat scenarios

- Generate a new tactical layout on initial load and whenever a battle starts or restarts: **New battle**, **Restart match**, and applying map-size changes.
- Vary the terrain layout, protected-building positions, and starting positions of friendly and enemy units. Changes must produce different combat situations, not just cosmetic differences.
- Generate coherent geography as whole features rather than independently randomizing each tile: a continuous, naturally meandering river with usable bridge crossings, connected forest patches, and connected mountain ranges. Randomize their shape, extent, and location while preserving accessible combat routes.
- Place the protected buildings close to the player's starting squad, with varied random positions. Default design choice: each protected building must be within 3 orthogonal steps (Manhattan distance) of at least one friendly starting unit. Buildings may be inside or just beside the player's deployment zone, on valid free cells with accessible approaches.
- Keep the current friendly squad's size and unit types. The player's squad starts on the **left**, with randomized positions inside a dedicated deployment zone along the left edge. Default design choice: use the leftmost quarter of the board's columns, rounded up, spanning the board's height.
- Place friendly units on distinct, valid cells within that deployment zone. Generate enough usable terrain there to accommodate the entire squad.
- At each battle start, choose a random enemy count from **2 to 5 inclusive**. Choose each enemy's type independently from the existing supported unit types, allowing duplicates: several enemies, or even the entire enemy group, may share the same type.
- Place enemies randomly on distinct, valid cells **outside the player's deployment zone**, anywhere in the remaining central and right-hand area. This creates a left-to-right encounter without restricting enemies to the far-right edge. No enemy may start inside the player's deployment zone.
- The deployment-zone restriction applies only to starting positions; movement and attacks during the battle follow the existing rules.
- Use only the unit, terrain, and building types already supported by the game.
- Generate valid, playable starting states: both teams must be present, protected buildings must exist, placements must obey existing terrain and occupancy rules, and the player must have a legal opening action. Provide usable routes from the player's deployment zone toward enemies and objectives rather than trapping units behind impassable terrain.
- Avoid repeating the immediately previous layout within the same session. Generate the layout once when the battle starts; normal rendering and turns must not regenerate it.
- Preserve current map-size behavior: initial load, **New battle**, and **Restart match** use the default dimensions; applying map-size settings generates a scenario at the requested dimensions. Update related help text to explain the new behavior accurately.
- Reuse the existing reset lifecycle to clear selections, previews, combat animations, timers, and result UI before starting the new scenario.

## Implementation scope

- Reuse existing UI, map, and reset logic where appropriate. Keep changes focused and add no dependencies.
- Keep combat rules, unit statistics, and victory/defeat conditions unchanged.
- Keep fixed map fixtures available for existing tests; test randomized generation separately.
- Do not add a scenario editor, seed-selection UI, difficulty settings, or new unit/terrain types.

## Validation

- Run the existing relevant tests and `pnpm build` from `nano-tactic-game-board-front/`.
- Add focused tests for scenario generation: valid placements, required teams and buildings, legal opening actions, dimension handling, and different consecutive layouts. Use controlled randomness so these checks are repeatable.
- Verify that enemy counts always stay between 2 and 5, including explicit checks for both limits, that enemy types are supported and may repeat, and that the friendly squad's size and unit types stay unchanged.
- Verify that all friendly units start inside the left deployment zone, all enemies start outside it, and no starting positions overlap. Check these constraints at default and custom map sizes, with repeatable cases showing varied starting positions across battles.
- Verify connected river flow and complete bridge crossings, grouped forests and mountains without isolated random terrain tiles, and protected buildings within the specified distance of the starting squad. Check varied seeds and large maps while retaining playable routes.
- Check in Google Chrome that victory and both defeat conditions (all buildings destroyed or all friendly units lost) show the correct centered label and button.
- Verify that the entrance animation runs once, ordinary UI updates do not replay it, and reduced-motion settings are respected.
- Verify that every start/restart entry point creates a new scenario and restores normal gameplay, including after consecutive battles and map-size changes.
- Check several generated layouts in Google Chrome for tactical variety, readable graphics, and usable movement routes.
- Verify all eight SFX in Google Chrome, including both teams' actions and keyboard-operated UI confirmations/cancellations. Check that previews and UI updates do not trigger action sounds and that blocked audio playback does not break gameplay.
- Verify distinct projectile and melee impacts on actual targets, synchronized sound and visuals, reduced-motion behavior, and cleanup after consecutive attacks or a restart during combat playback.
- Cover any new event-to-feedback logic with focused tests using the existing test approach, including cue/effect selection, duplicate prevention, and reset cleanup where applicable.
- Summarize the changes, checks performed, and any remaining limitations.
