# Improve forest readability and add grenade-triggered forest burning

Inspect the current game in Google Chrome, then implement the two changes below in `nano-tactic-game-board-front/`. Follow `AGENTS.md` and reuse the existing terrain, grenade, turn, and rendering systems.

## 1. Make forest cells clearly traversable

Forest cells currently look too much like obstacles. Make it visually clear that eligible units can move onto them.

- Keep the forest recognizable while making its ground, tile footprint, and available movement highlights easier to see.
- Forest artwork must cover the entire footprint of each forest cell, including occupied, highlighted and burning cells; do not shrink it into a small patch.
- Keep units, selection indicators, and tactical overlays readable when they overlap trees.
- Preserve the existing movement costs, passability, cover, and combat rules. This part is a visual improvement.
- Keep the board 2D isometric and match the existing art direction.

## 2. Burn forest cells hit by a grenade

When a grenade explodes, use its existing blast footprint to identify affected forest cells. Apply the existing grenade damage, then show those forest cells burning.

Use this timing:

- One turn means one complete player/enemy round, using the existing round progression rather than animation time.
- Round N: the grenade explodes and affected forest cells immediately start burning.
- Round N+1: those cells remain burning for this full round.
- At the start of round N+2: remove the fire and forest, and replace those cells with grass.

### Fire damage to units

- Fire shows the destruction of the forest and also damages units.
- A unit that comes into contact with a burning cell takes **1 HP of fire damage per turn for two turns**, starting from that contact. Here too, one turn means one complete player/enemy round.
- Contact includes occupying a forest cell when it ignites or entering a cell that is already burning.
- Apply the first 1 HP damage immediately on contact and the second 1 HP damage in the following round. The burn ends after these two damage ticks.
- Track the unit's two-turn damage duration from its contact with fire, separately from the terrain's N/N+1/N+2 lifecycle. Keep existing grenade damage in addition to these fire effects.
- The burn persists until both 1 HP damage ticks have occurred, even if the unit leaves the burning cell or that cell becomes grass.
- Fire does not spread to other cells.

### Terrain behavior

Keep these preservation defaults unless I request otherwise:

- Burning cells retain their existing forest movement and cover rules until conversion.
- Converted cells use the existing grass appearance, movement, and cover rules.
- Non-forest cells keep their existing grenade behavior.

Keep terrain data and rendering synchronized. Handle each affected cell and unit independently, and clear temporary fire and unit burn state when starting or resetting a game.

### Fire animations and readability

#### Burning cells

- Add a fire animation over each burning cell, rendered in the foreground and aligned with its isometric footprint.
- Keep flames compact and their opacity and motion restrained so the player can always identify any unit or building on the burning cell. Preserve readable silhouettes, selection indicators, and health information.
- The foreground fire must remain clearly visible without dominating the occupant. Check this at actual game scale and across supported zoom levels and screen sizes.
- Start the animation when the cell ignites and stop it when the cell becomes grass.

#### Burning units

- Add a small, subtle, elegant animation attached to a unit while its two-tick burn effect is active. Keep the unit's identity and actions readable.
- Keep this effect attached to the unit if it moves away from the burning cell, including after the original cell becomes grass.
- Give a brief, restrained visual accent each time the unit actually loses 1 HP to fire, synchronized with the existing damage feedback. Animation playback must not trigger additional damage.
- Stop the effect when the burn ends or the unit is removed, and clear it on game reset.
- Keep the cell fire and unit burn effects visually coherent with the existing art direction. Respect reduced-motion settings while keeping burning status and damage feedback understandable.

## Constraints and verification

- Preserve existing controls, settings, feedback, accessibility, and unrelated gameplay.
- Follow `readme_flow_artwork.md` for any new map artwork or fire animation, including the limit of four drawn frames per animation and reduced-motion support.
- Establish the existing test baseline before changing game code. Add focused tests for grenade blast coverage, the N/N+1/N+2 lifecycle, grass conversion, contact with fire, 1 HP damage per round for two rounds, no fire spread, and game reset where coverage is missing.
- Cover immediate damage on contact, the second damage tick in the following round, and burn persistence after leaving the cell or its conversion to grass.
- Verify forest readability, visible burning, and grass replacement in Google Chrome. Run relevant browser fixtures and inspect their reported results.
- Inspect foreground fire with units and buildings on burning cells. Verify occupant readability, the unit effect following movement, feedback for both damage ticks, cleanup, and reduced-motion behavior.
- Run `pnpm test`, `pnpm lint`, and `pnpm build` from `nano-tactic-game-board-front/` after implementation.
- Summarize what changed, what was verified, and any remaining limitations. Report the agreed fire-damage timing and any preservation defaults used.
