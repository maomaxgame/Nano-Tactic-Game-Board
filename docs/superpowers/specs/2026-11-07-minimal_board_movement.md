# Simplify the isometric board and improve tactical readability

## Goal

Update the existing game in `nano-tactic-game-board-front/` to use a clean, minimalist 2D isometric board inspired by the supplied references. Players should immediately recognize terrain, available interactions, movement options, and cells threatened by an enemy's announced attack. Show the selected unit at its proposed destination before the player confirms a move, and allow eligible moves to be undone in reverse order.

## Visual references

Paths are relative to the workspace root:

- Reference folder: `documents/my_request/graphical_reference/isometric_board/`
- Primary board reference: `documents/my_request/graphical_reference/isometric_board/Capture d’écran 2026-11-06 à 21.38.51.png`
- Movement preview reference: `documents/my_request/graphical_reference/isometric_board/Capture d’écran 2026-11-07 à 13.45.22.png`

Open both named images and inspect the other references before editing. Use their simple tile shapes, restrained terrain detail, clear silhouettes, and readable tactical overlays as guidance. Adapt these qualities to the existing game.

## Board and terrain

- Keep the playable map in 2D isometric view at every supported screen size.
- Use four terrain types: grass, mountain, water, and forest. Each must be recognizable without relying only on color.
- Keep ground tiles visually quiet. Reduce decorative clutter and strong textures so units and tactical indicators remain prominent.
- Place buildings only on grass cells. Treat buildings as objects on those cells, separate from the underlying terrain.
- Keep units, buildings, and terrain visually distinct. Units and tactical indicators must remain readable when a building occupies the same cell or overlaps them in the isometric view.

## Movement and tactical feedback

- Player units must be able to enter, stop on, and move through cells containing buildings. A building alone must not block movement. Preserve other movement limits and unit occupancy rules.
- Clearly distinguish the selected cell or unit, reachable movement cells, valid interaction or attack targets, and cells threatened by announced enemy attacks.
- Keep these indicators aligned with the isometric grid and accurate to the game's rules. Preserve existing information about enemy attack direction and affected cells.
- Ensure overlapping indicators remain understandable and preserve existing accessibility cues.

## Player movement preview

Reproduce the movement preview shown by the humanoid robot in the movement preview reference:

- When the player previews a valid reachable destination, show the selected unit in two places: a semi-transparent ghost on its actual cell and a full-opacity preview on the proposed destination cell.
- Use the selected unit's own appearance for both representations. Keep the destination preview recognizable as the selected unit with the existing selection cues.
- Update the destination preview as the player changes the candidate cell, using the game's existing input controls. An unreachable cell must not display a valid movement preview.
- Keep the unit's actual game position, movement allowance, and other gameplay state unchanged until the player confirms the move. The destination unit is a temporary visual preview.
- When the preview is cancelled or no valid destination is being previewed, remove the destination preview and restore normal opacity at the actual position.
- On confirmation, apply the move once and remove the origin ghost and temporary preview, leaving one unit at the destination. Preserve existing movement costs and apply the undo rules below.
- Apply this behavior to every player unit type, including valid destinations on building cells. Keep both representations and tactical overlays readable around buildings and terrain.

## Undo last movement

- Add or adapt a flat HUD button labelled “annuler dernier deplacement”. Enable it only during the player's turn when at least one confirmed player movement from that turn can currently be undone.
- Each click undoes exactly one movement: the most recent movement that can currently be undone across all player units, regardless of which unit is selected. Restore that unit's previous cell and the movement availability spent on that move, allowing it to choose a new destination under the existing movement rules.
- A movement is eligible only while its unit has not fired or performed another non-movement gameplay action. Once a unit performs such an action, invalidate all its remaining undo records and prevent that unit from moving again for the rest of the turn.
- An action locks only the unit that performed it. Skip its invalidated records and keep the relative movement order of all other eligible units.
- If an eligible movement's origin cell is occupied, temporarily skip that movement and undo the most recent earlier movement that can currently be undone. Keep the skipped record in its original chronological position. Re-evaluate availability on each click: if the origin becomes available and the unit has still not acted, its movement can be undone again under the same reverse-order rule. Never overlap units or move the occupant to force an undo.
- Selecting a unit, hovering, and previewing a movement or action do not lock the unit or create movement history. Record only confirmed movements; invalidate undo eligibility only when a non-movement action is actually performed.
- Disable the button when no movements can currently be undone, including when all remaining eligible movements have occupied origin cells. Re-enable it if an undo becomes possible again during the same turn. Clear movement history when the turn ends; never undo enemy movements or movements from previous turns.
- Reuse any existing undo controls and logic, applying these same rules to every supported way of invoking movement undo. Preserve terrain and unit occupancy rules when restoring a position.

Required examples:

| Events in chronological order | Successive clicks on the undo button |
| --- | --- |
| A moves; A has not acted | Undo A's move; button becomes disabled |
| A moves; A fires or performs another action | A's move cannot be undone; A cannot move again this turn |
| A moves; B moves; neither acts | Undo B, then A |
| A moves; B moves; C moves; B performs an action | Undo C, then A; B stays in place and cannot move again this turn |
| D moves; A leaves cell X; B moves onto X and fires | Skip B because it acted; temporarily skip A because X is occupied; undo D if its origin is available |
| A's undo was temporarily skipped; its origin later becomes available; A still has not acted | A's movement can be undone again, using its original position in the movement history |

## Scope and constraints

- Focus on board presentation, the terrain/building rules, the movement preview, and movement undo above. Preserve all other existing gameplay, controls, settings, feedback, information, and accessibility.
- Keep the HUD, menus, and interface panels flat and screen-aligned, as required by `AGENTS.md`.
- Reuse existing rendering, assets, and tactical overlay logic where possible. Choose the smallest maintainable change.
- Follow `readme_flow_artwork.md` for any new visible map artwork.
- If limiting terrain to four types would remove an existing gameplay effect, flag that conflict before removing the effect.

## Acceptance and validation

- Grass, mountain, water, and forest are easy to distinguish at normal play zoom.
- Buildings appear only on grass; a player unit can stop on a building cell and reach a valid destination through it.
- Movement, interaction, and announced enemy danger zones are visible and accurate, including around buildings and where indicators overlap.
- Before a move is confirmed, the selected unit appears semi-transparent at its actual position and at full opacity on the valid preview destination, with gameplay state unchanged.
- Changing the destination updates the preview; cancellation restores the actual unit; confirmation leaves exactly one unit at the destination. Invalid destinations do not show a valid preview. Verify these behaviors on ordinary grass and building cells.
- Cover every undo example above with focused behavior tests. Also verify button availability when all remaining origins are occupied, temporary skipping without deleting or reordering records, restored eligibility when an origin becomes available, restored movement availability, preview cancellation, and history clearing at turn end. Undo must preserve actions already performed by other units.
- The board remains isometric and usable at supported desktop and mobile sizes.
- Establish the existing test baseline, add focused coverage for changed behavior, and rerun `pnpm test`, `pnpm lint`, and `pnpm build` from `nano-tactic-game-board-front/`.
- Run relevant browser scenarios and inspect the visual result in Google Chrome, following `AGENTS.md`.
- Finish with a concise summary of changes, validation results, and any unresolved limitations. Include screenshots of the updated board.
