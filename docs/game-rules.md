# Tactical match rules

Select a blue unit to see dashed movement cells and its blue attack range. A cross marks an enemy it can attack immediately: select that enemy once to attack. Selecting any other red enemy inspects its movement, red attack range, and the player units it could target at the start of a fresh turn; inspection never changes the match. Select a friendly unit again to deselect it.

Drag the map with the left mouse button or use the scrollbars or mouse wheel to change the view. A drag never selects or commands a unit. Click an empty unreachable cell or an empty part of the interface to deselect a friendly unit. Right-click closes the open map settings dialog or menu first; otherwise it deselects the selected unit. Right-clicking does not undo a move, attack, or turn already committed.

To play with a keyboard, tab to the board, use the arrow keys to navigate cells, and press Enter or Space to choose a cell. Shift-click a cell, or focus it and press A, to explicitly attempt an attack. Invalid attempts explain why they failed without dealing damage or using the attack. Each unit can move once, attack once, or do both in either order each turn. The HUD shows **Ready** when neither action is used, **Walked** when only movement is used, **Attack used** when only the attack is used, and **Used** when both are used.

End turn is available throughout the player's turn. When no friendly unit has a legal move or attack, a second End turn button appears in the center; the turn never ends automatically. Both teams' movements follow an animated path, and red computer units move and attack in sequence. Damage and defeats are shown on the map and in the status text. Reduced-motion settings disable movement and impact animations while keeping the outcomes visible. The match ends when either team has no units left.

Movement follows the shortest available path of up to three orthogonal steps: up, down, left or right. Both teams can cross allied units, counting each crossed cell as one step, but must finish on an empty cell. Crossed allies stay in place and keep their health and action status. Enemy units block passage and destinations. Empty ground, land, forest and bridges are traversable; mountains and water without a bridge remain impassable even when occupied by an ally. Buildings do not block movement.

Attack range uses Manhattan distance: count horizontal and vertical steps, so diagonal cells are two steps apart. Attacks can cross terrain and other units; there is no line-of-sight rule.

| Unit | Health | Damage | Maximum range |
| --- | ---: | ---: | ---: |
| Close combat | 12 | 4 | 1 |
| Medium range | 10 | 3 | 3 |
| Long range | 8 | 2 | 5 |

The computer attacks if an enemy is in range; otherwise it follows a shortest legal path toward an attack position, moves up to three cells, and attacks if possible. It ends its turn even if blocked.

The map settings menu offers resizing and restarting. Resizing restarts the match from the resized starting setup. Shrinking removes cells outside the new dimensions, and expanding again adds empty cells. If either team has no units after resizing, the result appears immediately; if neither has units, the match ends without a winner. **New match** restores the default 20-column × 15-row example and resets every unit.


## Board view and selection preview

The default board is 20 columns by 15 rows. `EXAMPLE_MAP_SIZE` in `src/map.ts` defines both dimensions; changing its column count to 30 expands the generated board without changing rendering or camera code. Existing map settings still resize the current setup, adding empty cells when expanded.

Drag or scroll to pan through a bounded background area around the board. The scroll stage reserves at least two tile widths per edge, with additional centered space when the board is smaller than the viewport. Camera travel remains bounded; background margins contain no playable cells. Tiles fit the available viewport between 28 and 72 CSS pixels, with scrolling for boards that cannot fit at the minimum. Resizing the viewport or restarting centers the view. Browser zoom remains available; there are no separate game zoom controls.

The top bar retains turn, selection, action status and controls. Its framed preview follows the selected unit and team, and returns to a neutral marker on deselection, restart or the enemy turn. Existing sprites provide selection images; dedicated face portraits are not included in the current assets. Red sprites use a preview-only vertical adjustment because they sit higher in the source atlas.
