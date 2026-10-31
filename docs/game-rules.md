# Tactical match rules

Select a blue unit, then select a highlighted cell to move or a highlighted enemy to attack. Select the same unit again to deselect it. To play with a keyboard, tab to the board, use the arrow keys to navigate cells, and press Enter or Space to choose a cell. Each unit can move once, attack once, or do both in either order each turn. End your turn to let the red computer units act. The match ends when either team has no units left.

Movement follows the shortest available path of up to three orthogonal steps: up, down, left or right. Occupied cells cannot be entered or crossed. Empty ground, land, forest and bridges are traversable; mountains and water without a bridge are impassable. Buildings do not block movement.

Attack range uses Manhattan distance: count horizontal and vertical steps, so diagonal cells are two steps apart. Attacks can cross terrain and other units; there is no line-of-sight rule.

| Unit | Health | Damage | Maximum range |
| --- | ---: | ---: | ---: |
| Close combat | 12 | 4 | 1 |
| Medium range | 10 | 3 | 3 |
| Long range | 8 | 2 | 5 |

The computer attacks if an enemy is in range; otherwise it follows a shortest legal path toward an attack position, moves up to three cells, and attacks if possible. It ends its turn even if blocked.

Resizing restarts the match from the resized starting setup. Shrinking removes cells outside the new dimensions, and expanding again adds empty cells. If either team has no units after resizing, the result appears immediately; if neither has units, the match ends without a winner. **New match** restores the original 20 × 20 example and resets every unit.
