# Tactical match rules

## Mission types

A new battle generates a 12-column × 10-row scenario with four friendly units, three protected buildings, a river and two crossings. Mission type comes from its starting buildings and stays fixed: a fortress means **survival**, three houses mean **elimination**. Random generation chooses each type with equal probability. All friendly units lost, or all initially protected buildings destroyed, causes defeat in either mode. Buildings have 4 HP. A building-free custom map can be an elimination battle. Moving onto a fortress never captures it.

**Survival** chooses an inclusive 10–25-turn limit once at startup. Survive through every phase of the final turn, including enemy attacks, damage, defeat checks and repositioning. Destroying every enemy never wins early. Initial armies contain 2–5 existing enemy types.

**Elimination** has no turn limit. Its 4–7 enemies are all deployed at startup, with no reinforcement schedules, markers or announcements. Destroy every enemy to win, subject to defeat conditions. Existing enemy types provide the larger initial force; no mini-boss mechanic was added.

The current turn advances once after enemy attacks and repositioning. The board fills the screen. A compact translucent mission HUD at the upper-left edge shows only type, objective and current turn. No top banner, logo, portrait, duplicated army counters, rules text or scrolling threat list remains. End turn and settings sit at the lower-right edge; threats and health stay on the board. Survival also shows remaining turns (including the current playable turn) and time until the next wave. At turn 4 of 10 with a wave on turn 7, those counters read “Fin de partie : 7 tours restants” and “Prochaine vague : dans 3 tours”. Text and an icon emphasize an imminent wave or the final three turns without blinking. Elimination reads “Élimination — Sans limite de tours” and has neither survival countdown. Terminal results prevent further actions and clear wave warnings and markers.

## Survival reinforcements

The first wave is scheduled at turn 1 plus a random interval of **3, 5 or 7 turns**. After each scheduled arrival, the next interval is independently chosen from the same values, measured from that arrival turn. Dates never reroll during the countdown. No wave is scheduled past the last playable turn.

At the **start of turn N**, a wave arriving at the start of N+1 reveals **1–3 enemies**, their types and distinct spawn cells. The player has all of turn N to react; the existing enemy phase finishes before arrival. Double-bordered **⇣ +1** markers distinguish spawn cells from attack targets and units. Counts, types and cells stay fixed after announcement. Candidates are empty traversable cells, including bridges and walkable ruins, excluding live buildings, mountains and open water. A shortage reduces the warning/marker count; zero candidates produces no announcement or markers. Its scheduled slot still passes and the next wave is scheduled normally.

Occupy a marked cell with a friendly unit **at arrival** to cancel that enemy and take **2 HP** damage once, using normal unit destruction. Even lethal damage still cancels the enemy. Leaving the cell before arrival allows it to spawn. Other members of the wave are independent. An enemy, live building or incompatible terrain cancels that cell's arrival without damage, relocation or postponement. The on-demand “Rapport des renforts” at the lower-left edge lists arrivals, cancellations, damage and deaths. If blocking destroys the last friendly, defeat stops all remaining arrivals. Newly arrived enemies publish intentions before player control; they first attack after that new player's turn.

## Selection and combat previews

Select a blue unit to see dashed movement cells and its blue attack range. A cross marks an enemy it can attack immediately: select that enemy once to attack. Selecting any other red enemy inspects its movement, red attack range, and the player units it could target at the start of a fresh turn; inspection never changes the match. Select a friendly unit again to deselect it.

With a friendly unit selected, hover over or keyboard-focus a legal enemy target to see **Damage only**, **Damage + push**, or **Push only**, direct and total damage, resulting HP, and **Defeat** for a lethal action. Board labels show damage, a solid arrow shows displacement, and **LAND** marks a surviving destination. **BLOCK**, **SINK**, **KO**, and **RUIN** distinguish collisions and destruction; no blocked or lethal destination is presented as a surviving landing. Press P to read the preview and Escape to return to its target. The preview spends no actions and uses the same damage calculation as combat. Overkill shows zero remaining HP and only the health actually removed. Invalid targets show no forecast. Changing selection, committing an action, ending a turn, or restarting clears or recalculates it; keyboard focus can retain a valid forecast after the pointer leaves.

Drag the map with the left mouse button or use the scrollbars or mouse wheel to change the view. A drag never selects or commands a unit. Click an empty unreachable cell or an empty part of the interface to deselect a friendly unit. Right-click closes the open map settings dialog or menu first; otherwise it deselects the selected unit. Right-clicking does not undo a move, attack, or turn already committed.

To play with a keyboard, tab to the board, use the arrow keys to navigate cells, and press Enter or Space to choose a cell. Shift-click a cell, or focus it and press A, to explicitly attempt an attack. Invalid attempts explain why they failed without dealing damage or using the attack. Each unit can move once, attack once, or do both in either order each turn. Cell descriptions expose **Ready**, **Walked**, **Attack used** and **Used** action status for accessibility.

End turn is available throughout the player's turn. The turn never ends automatically; the edge control remains available when actions are exhausted. Both teams' movements follow an animated path, and red computer units move and attack in sequence. Damage and defeats are shown on the map and in the status text. Reduced-motion settings disable movement and impact animations while keeping the outcomes visible. Restarting or reaching a result cancels pending enemy actions and old animations.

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

The map settings menu offers resizing and restarting. Dimensions must be whole numbers: 10–100 rows and 12–100 columns. Invalid dimensions leave the match unchanged. Applying a valid size generates a fresh scenario at that size. **New battle** and **Restart match** generate a fresh default 12-column × 10-row scenario, full health, unused actions, player turn 1 and a newly configured mission. Restart is available during the enemy turn and cancels all prior actions and waves.


## Board view and selection preview

`EXAMPLE_MAP_SIZE` in `src/map.ts` defines the authored mission dimensions and resize minima. The layout is built specifically for this mission, rather than cropped from the old example. Forest remains ordinary traversable terrain with no cover bonus. The danger toggle, forest cover, AI improvements, and on-unit action indicators are deferred follow-up work.

Drag or use scrollbars to pan through a bounded background area around the board. The mouse wheel smoothly zooms from 50% to 200% around the cursor. The scroll stage reserves at least two tile widths per edge, with additional centered space when the board is smaller than the viewport. Camera travel remains bounded; background margins contain no playable cells. Tiles fit the available viewport between 28 and 72 CSS pixels, with scrolling for boards that cannot fit at the minimum. Resizing the viewport or restarting centers the view. Browser zoom remains available; there are no separate game zoom controls.

Contextual attack forecasts appear near the lower-left edge only while targeting. Invalid actions show a short contextual message; routine action feedback remains available to screen readers and on-board effects. Mission information uses text and icons alongside restrained color, without continuous blinking.


## Verification

Run `pnpm test` for engine, terrain, interaction, animation and sound checks; `src/mission.test.ts` covers unlimited elimination beyond turn 25, survival limits 10/25, final-turn phases/defeats, all intervals/counts, stable warnings, capacity limits, blocking, departures, obstruction and terminal cleanup. `src/interaction.test.ts` covers mission and countdown wording. Run `pnpm build` for TypeScript and production build checks. No separate lint command exists.

Run `pnpm test:browser`, then open `/tests/missions.html`, `/tests/map-combat.html`, `/tests/combat-preview.html` and `/tests/battle-feedback.html` in Google Chrome. Mission checks drive real UI turns, movement, partial blocking, restarts, 10/25-turn survival and elimination past the old five-turn limit, with desktop and 360px countdown visibility assertions. Browser fixtures and deterministic random streams live only in `tests/`; production has no debug controls.
