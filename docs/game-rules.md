# Tactical match rules

## Defense mission

The default mission is 12 columns by 10 rows, with four friendly units (including a Pusher), three enemies and two river crossings on rows 3 and 8. Defend at least one of the three buildings for five complete rounds. Buildings have 4 HP; losing every building or every friendly unit causes defeat. Eliminating all enemies does not end the defense early. Moving onto the fortress does not capture it.

The HUD shows the current round and each building's health. The round advances after the enemy's attacks and repositioning finish. A result prevents further actions and offers a new match.

## Selection and combat previews

Select a blue unit to see dashed movement cells and its blue attack range. A cross marks an enemy it can attack immediately: select that enemy once to attack. Selecting any other red enemy inspects its movement, red attack range, and the player units it could target at the start of a fresh turn; inspection never changes the match. Select a friendly unit again to deselect it.

With a friendly unit selected, hover over or keyboard-focus a legal enemy target to see **Damage only**, **Damage + push**, or **Push only**, direct and total damage, resulting HP, and **Defeat** for a lethal action. Board labels show damage, a solid arrow shows displacement, and **LAND** marks a surviving destination. **BLOCK**, **SINK**, **KO**, and **RUIN** distinguish collisions and destruction; no blocked or lethal destination is presented as a surviving landing. Press P to read the preview and Escape to return to its target. The preview spends no actions and uses the same damage calculation as combat. Overkill shows zero remaining HP and only the health actually removed. Invalid targets show no forecast. Changing selection, committing an action, ending a turn, or restarting clears or recalculates it; keyboard focus can retain a valid forecast after the pointer leaves.

Drag the map with the left mouse button or use the scrollbars or mouse wheel to change the view. A drag never selects or commands a unit. Click an empty unreachable cell or an empty part of the interface to deselect a friendly unit. Right-click closes the open map settings dialog or menu first; otherwise it deselects the selected unit. Right-clicking does not undo a move, attack, or turn already committed.

To play with a keyboard, tab to the board, use the arrow keys to navigate cells, and press Enter or Space to choose a cell. Shift-click a cell, or focus it and press A, to explicitly attempt an attack. Invalid attempts explain why they failed without dealing damage or using the attack. Each unit can move once, attack once, or do both in either order each turn. The HUD shows **Ready** when neither action is used, **Walked** when only movement is used, **Attack used** when only the attack is used, and **Used** when both are used.

End turn is available throughout the player's turn. When no friendly unit has a legal move or attack, a second End turn button appears in the center; the turn never ends automatically. Both teams' movements follow an animated path, and red computer units move and attack in sequence. Damage and defeats are shown on the map and in the status text. Reduced-motion settings disable movement and impact animations while keeping the outcomes visible. Restarting or reaching a result cancels pending enemy actions and old animations.

Movement follows the shortest available path of up to three orthogonal steps: up, down, left or right. Both teams can cross allied units, counting each crossed cell as one step, but must finish on an empty cell. Crossed allies stay in place and keep their health and action status. Enemy units block passage and destinations. Empty ground, land, forest and bridges are traversable; mountains and water without a bridge remain impassable even when occupied by an ally. Live buildings block movement; destroyed buildings leave walkable ruins.

Attack range uses Manhattan distance: count horizontal and vertical steps, so diagonal cells are two steps apart. Attacks can cross terrain and other units; there is no line-of-sight rule.

| Unit | Health | Direct damage | Maximum range | Pushes |
| --- | ---: | ---: | ---: | --- |
| Close combat | 12 | 4 | 1 | Surviving target |
| Medium range | 10 | 3 | 3 | Never, including adjacent targets |
| Long range | 8 | 2 | 5 | Never, including adjacent targets |
| Pusher | 12 | 0 | 1 | Target, without a direct hit |

The Pusher uses the existing attack controls and spends its normal once-per-turn attack action. It can also move up to three cells, before or after pushing. Its broad shield and braced stance distinguish it from blade- and rifle-equipped soldiers. Blue and red uniforms continue to identify the team.

A push moves the target one cell away along the dominant axis (horizontal on ties). Units, live buildings, mountains and map edges block displacement, causing 1 collision damage to the pushed unit and any blocking unit or live building. There are no chain pushes. Open water destroys a displaced unit; a bridge supports it safely. The Pusher can therefore cause indirect collision or water damage despite dealing zero direct damage. These capabilities apply to both teams.

Enemy intentions are visible before the player acts. Attacks resolve in their displayed order at locked offsets from their attackers, then enemies reposition up to three cells and publish their next intentions. Pushing an attacker shifts its locked target; empty targets miss, off-map attacks cancel, and dead attackers cannot fire. Enemy units use the same damage and push capabilities as friendly units.

The map settings menu offers resizing and restarting. Dimensions must be whole numbers: 10–100 rows and 12–100 columns. Invalid dimensions are rejected without changing the current match. Valid resizing restarts the mission from its starting setup; expanding adds empty cells. Expanded margins can shrink back to the authored 12-column × 10-row layout, but the fortress, armies, and crossings cannot be cropped. **New match** and **Restart match** restore the original 12-column × 10-row mission, full health, unused actions, player turn 1, and an unresolved objective. Restart is also available during the enemy turn.


## Board view and selection preview

`EXAMPLE_MAP_SIZE` in `src/map.ts` defines the authored mission dimensions and resize minima. The layout is built specifically for this mission, rather than cropped from the old example. Forest remains ordinary traversable terrain with no cover bonus. The danger toggle, forest cover, AI improvements, and on-unit action indicators are deferred follow-up work.

Drag or use scrollbars to pan through a bounded background area around the board. The mouse wheel smoothly zooms from 50% to 200% around the cursor. The scroll stage reserves at least two tile widths per edge, with additional centered space when the board is smaller than the viewport. Camera travel remains bounded; background margins contain no playable cells. Tiles fit the available viewport between 28 and 72 CSS pixels, with scrolling for boards that cannot fit at the minimum. Resizing the viewport or restarting centers the view. Browser zoom remains available; there are no separate game zoom controls.

The top bar retains turn, selection, action status and controls. Its framed preview follows the selected unit and team, and returns to a neutral marker on deselection, restart or the enemy turn. Existing sprites provide selection images; dedicated face portraits are not included in the current assets. Red sprites use a preview-only vertical adjustment because they sit higher in the source atlas.
