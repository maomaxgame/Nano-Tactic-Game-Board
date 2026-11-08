# Tactical match rules

## Mission types

A new battle generates a 12-column × 10-row scenario with four friendly units, three protected buildings, a river and two crossings. Mission type comes from its starting buildings and stays fixed: a fortress means **survival**, three houses mean **elimination**. Random generation chooses each type with equal probability. All friendly units lost, or all initially protected buildings destroyed, causes defeat in either mode. Buildings have 4 HP. A building-free custom map can be an elimination battle. Moving onto a fortress never captures it.

**Survival** chooses an inclusive 10–25-turn limit once at startup. Survive through every phase of the final turn, including enemy attacks, damage, defeat checks and repositioning. Destroying every currently present enemy grants immediate victory, even if a future wave was scheduled or announced; all pending waves are then cancelled. Initial armies contain 2–5 existing enemy types.

**Elimination** has no turn limit. Its 4–7 enemies are all deployed at startup, with no reinforcement schedules, markers or announcements. Destroy every enemy to win, subject to defeat conditions. Existing enemy types provide the larger initial force; no mini-boss mechanic was added.

After the opening enemy phase, the current turn advances once after each complete player/enemy round. The board fills the screen. A compact translucent mission HUD at the upper-left edge shows only type, objective and current turn. A friendly roster below the mission HUD lists each surviving unit with its portrait, current/max HP and separate text/icon movement and action states. Selecting a roster entry selects its board unit. A selected friendly has a flat detail card at the lower-left edge with its movement budget and an aim control (labelled “Viser” in the interface). Deselecting or losing it clears that card; the roster remains visible. Movement, undo, attacks, turns, damage and restart update both panels from the displayed game state. No top banner, logo, duplicated army counters, rules text or scrolling threat list remains. End turn and settings sit at the lower-right edge; threats and health stay on the board. A compact enemy initiative strip sits at the bottom edge. Numbered portraits follow the actual enemy attack order; hover or keyboard-focus a portrait to highlight its corresponding unit without selecting it or using an action. The portrait follows a pushed enemy and disappears when it dies. During playback, positions follow the displayed board and the acting enemy is emphasized. Survival also shows remaining turns (including the current playable turn) and time until the next wave. At turn 4 of 10 with a wave on turn 7, those counters read “Fin de partie : 7 tours restants” and “Prochaine vague : dans 3 tours”. Text and an icon emphasize an imminent wave or the final three turns without blinking. Elimination reads “Élimination — Sans limite de tours” and has neither survival countdown. Terminal results prevent further actions and clear wave warnings and markers.

## Secondary objectives

Both mission types choose exactly **one** random secondary objective at startup, unchanged until a new match. A single compact line shows pending, failed or achieved status; the final result repeats it. Secondary failure never causes primary defeat, and primary defeat cannot earn a secondary bonus.

| Objective | Condition |
| --- | --- |
| Aucune unité perdue | No friendly unit is destroyed; taking damage is allowed. |
| Aucun bâtiment détruit | No protected building is destroyed; taking damage is allowed. |
| Perfect unités | No friendly unit takes any damage. |
| Perfect bâtiments | No protected building takes any damage. |
| Masterpiece | Neither friendly units nor protected buildings take damage. |

Only actual damage and destruction count, including collisions, drowning and spawn blocking. Enemy damage and previews never invalidate a bonus. Failure remains permanent for that match. Feedback appears after the associated action, without revealing future damage during attack preparation. Restart resets the bonus.

## Survival reinforcements

The first wave is scheduled at turn 1 plus a random interval of **3, 5 or 7 turns**. After each scheduled arrival, the next interval is independently chosen from the same values, measured from that arrival turn. Dates never reroll during the countdown. No wave is scheduled past the last playable turn.

At the **start of turn N**, a wave arriving at the start of N+1 reveals **1–3 enemies**, their types and distinct spawn cells. The player has all of turn N to react; the existing enemy phase finishes before arrival. Double-bordered **⇣ +1** markers distinguish spawn cells from attack targets and units. Counts, types and cells stay fixed after announcement. Candidates are empty traversable cells, including bridges and walkable ruins, excluding live buildings, mountains and open water. A shortage reduces the warning/marker count; zero candidates produces no announcement or markers. Its scheduled slot still passes and the next wave is scheduled normally.

Occupy a marked cell with a friendly unit **at arrival** to cancel that enemy and take **2 HP** damage once, using normal unit destruction. Even lethal damage still cancels the enemy. Leaving the cell before arrival allows it to spawn. Other members of the wave are independent. An enemy, live building or incompatible terrain cancels that cell's arrival without damage, relocation or postponement. The on-demand “Rapport des renforts” at the lower-left edge lists arrivals, cancellations, damage and deaths. Blocking shows an impact and damage badge directly on the player unit, with its health updated at impact and a destruction stage for lethal damage. A result waits until that feedback finishes. Reduced motion keeps static impact/death feedback. Restart cancels the pending animation and any stale result. If blocking destroys the last friendly, defeat stops all remaining arrivals. Newly arrived enemies publish intentions before player control; they first attack after that new player's turn.

## Initial deployment and opening

New battle, restart and map resizing first introduce the enemy units, then friendly units, using the existing arrival playback. Combat, undo and confirmation stay locked during arrivals. Reduced motion shows the same final positions immediately; changing that preference or restarting cancels pending arrival work.

Before battle, freely reposition each friendly unit within the existing leftmost ceil(columns / 4) columns (three columns on the default 12-column map). Select the unit on the board or roster and choose an empty traversable deployment cell. Water without a bridge, mountains, occupied cells and cells outside the zone are rejected. Placement spends no movement, action or health and adds no combat undo record. All units begin at valid generated positions and may be repositioned repeatedly until **Commencer**.

Commencer validates positions and replans enemy attacks from the chosen formation. The enemies then perform their complete attack and repositioning phase before player control. This opening does not advance the survival round counter, reinforcement schedule or fire clock: the first playable turn is still player turn 1 with all surviving friendly actions available. Victory/defeat still stops actual combat immediately. Restart during opening discards all old actions and returns to fresh deployment.

## Selection and combat previews

Select a blue unit to see dashed movement cells and its blue attack range. A cross marks an enemy it can attack immediately: select that enemy once to attack. Selecting any other red enemy inspects its movement, red attack range, and the player units it could target at the start of a fresh turn; inspection never changes the match. Select a friendly unit again to deselect it.

With a friendly unit selected, hover over or keyboard-focus a legal enemy target to see **Damage only**, **Damage + push**, or **Push only**, direct and total damage, resulting HP, and **Defeat** for a lethal action. Board labels show damage, a solid arrow shows displacement, and **LAND** marks a surviving destination. **BLOCK**, **SINK**, **KO**, and **RUIN** distinguish collisions and destruction; no blocked or lethal destination is presented as a surviving landing. Press P to read the preview and Escape to return to its target. The preview spends no actions and uses the same damage calculation as combat. Overkill shows zero remaining HP and only the health actually removed. Invalid targets show no forecast. Changing selection, committing an action, ending a turn, or restarting clears or recalculates it; keyboard focus can retain a valid forecast after the pointer leaves.

Drag the map with the left mouse button or use the scrollbars or mouse wheel to change the view. A drag never selects or commands a unit. Click an empty unreachable cell or an empty part of the interface to deselect a friendly unit. Right-click closes the open map settings dialog or menu first; otherwise it deselects the selected unit. Right-clicking does not undo a move, attack, or turn already committed.

To play with a keyboard, tab to the board, use the arrow keys to navigate cells, and press Enter or Space to choose a cell. Shift-click a cell, or focus it and press A, to explicitly attempt an attack. Invalid attempts explain why they failed without dealing damage or using the attack. Each player unit can move once before attacking. A successful attack consumes both its attack and any unused movement, including a Pusher attack. Failed attacks consume neither action. Enemy attacks and subsequent repositioning keep their existing sequence. Cell descriptions expose **Ready**, **Walked**, **Attack used** and **Used** action status for accessibility. The roster exposes separate French movement/action labels and availability icons; those states do not depend on color alone.

End turn is available throughout the player's turn. The turn never ends automatically; the edge control remains available when actions are exhausted. Both teams' movements follow an animated path, and red computer units move and attack in sequence. Damage and defeats are shown on the map and in the status text. Reduced-motion settings disable movement and impact animations while keeping the outcomes visible. Restarting or reaching a result cancels pending enemy actions and old animations.

Movement follows the shortest available path of orthogonal steps: up, down, left or right. Each type has its own per-turn budget, shared by both teams: Cutter 5, Rifle 3, Grenadier 2 and Pusher 4 cells. Both teams can cross allied units, counting each crossed cell as one step, but must finish on a cell without another unit. Crossed allies stay in place and keep their health and action status. Enemy units block passage and destinations. Empty ground, land, forest and bridges are traversable; mountains and water without a bridge remain impassable even when occupied by an ally. Player units can enter, stop on, and pass through intact houses and fortresses; enemy navigation still avoids intact buildings. Destroyed buildings leave walkable ruins. Generated houses and fortresses stand only on grass; bridges retain their crossing function over water.

### Movement planning and undo

Hover or keyboard-focus a reachable destination to preview the selected player unit there at full opacity, with a translucent ghost at its actual position. The preview uses the same unit artwork and spends no movement or action. Click, Enter or Space confirms the move. On touch, tap a reachable destination once to preview and tap the same destination again to confirm. Right-click or Escape cancels the selection and preview. Invalid destinations, dragging, playback, restart and turn changes clear the preview. Building destinations retain both unit and building information.

The flat HUD button **annuler dernier deplacement** undoes the latest currently possible player movement across all units, regardless of selection. It restores that actor's previous position and movement availability without rolling back health, attacks, objectives or other units. Each click undoes one move. A confirmed shot or other non-movement action locks only its actor for the rest of the turn; previews and failed attempts do not lock it. For A → B → C followed by B firing, successive clicks restore C then A; B stays in place and cannot move again that turn.

If a return cell is occupied, its record is skipped temporarily and the previous possible movement is undone. The skipped record keeps its original chronological priority and becomes available again if the cell is freed while the actor has not acted. Occupants are never displaced to force an undo. The button is disabled during playback, enemy turns, terminal results, or when no movement can currently be undone, including when all origins are occupied. Ending the turn clears the history.

Grass uses a quiet flat surface and water uses sparse lines. Forest artwork covers the full footprint of every forest cell; trees become lighter around an occupant so units, paths and selections remain readable. Mountains retain their existing upright silhouettes. Movement borders are dashed, selection is solid, and announced danger cells use diagonal hatching alongside existing attack direction, damage and health cues. The board always remains isometric; HUD and menus stay screen-aligned.

### Forest fires and unit burns

A grenade ignites every forest cell in its existing center-plus-orthogonal-neighbors blast, after applying its normal damage. Empty forest cells ignite too. Fire never spreads or ignites other terrain. If ignition happens in round N, the forest burns immediately and throughout N+1; at the start of N+2 it becomes ordinary grass. Repeated explosions do not extend an active fire. Burning forest retains its existing traversal rules and has no cover bonus. Buildings retain normal grenade damage and do not take additional fire damage.

One round is a complete player/enemy cycle. A unit occupying a newly ignited cell, entering or crossing fire, being pushed into fire, or arriving there as a reinforcement loses **1 HP immediately**, then **1 HP at the start of the next round**. The second tick follows the unit even after it leaves the cell or the terrain becomes grass. An active burn does not stack or refresh from further contact; there is at most one fire-damage tick per unit per round. Existing death, victory/defeat and secondary-objective rules apply. Undo restores movement without healing damage or clearing a burn. A new battle clears all temporary fire state.

Four small drawn flame poses follow the foreground edge of each burning tile, keeping the center, unit/building silhouettes and health information clear. A smaller attached flame effect follows a burning unit and briefly brightens with each actual 1 HP tick; animation does not apply damage. The last tick remains visible before the attached effect disappears. Reduced-motion settings show static fire with readable damage feedback. Fire and unit burn status are also included in accessible cell descriptions.

Cutter, Pusher and Grenadier attack range uses Manhattan distance: count horizontal and vertical steps, so diagonal cells are two steps apart. Grenadier shots cross terrain and other units. Select **Viser** in the selected unit card, Shift-click a cell, or focus it and press A to explicitly aim at any legal cell, including empty ground, terrain, buildings and allies for Grenadier/Rifle. A normal empty-cell click keeps its movement behavior; touch movement still uses preview then confirmation. Viser also makes empty-cell attacks available on touch. Escape cancels aim first, then selection. A preview or failed attempt consumes no action.

The Rifle fires only along the four grid directions, without a distance cap. The ray continues beyond the aimed empty cell to the first unit, intact building, mountain or map edge. The first unit or building receives the normal 3 damage, including an allied blocker, and stops the shot even when destroyed. Mountains stop the ray without gaining a new health/destruction mechanic; forests, water, bridges and ruins do not block it. Forecasts, actual shots, enemy intentions and AI use the same impact calculation. A target behind an intervening blocker cannot receive damage through it.

| Unit | Health | Movement | Direct damage | Maximum range | Pushes |
| --- | ---: | ---: | ---: | --- | --- |
| Cutter | 5 | 5 | 4 | 1 | Surviving target |
| Rifle | 7 | 3 | 3 | Map edge, four grid directions | Never |
| Grenadier (Grenade in UI) | 6 | 2 | 2 center / 1 adjacent | 5 | Never |
| Pusher | 10 | 4 | 0 | 1 | Target, without a direct hit |

Both teams, including new reinforcements, share these values. Other damage, grenade blast/fire and terrain rules remain unchanged.

The Pusher uses the existing attack controls and spends its normal once-per-turn attack action. It can move up to four cells before pushing; the push ends its remaining actions. Its broad shield and braced stance distinguish it from blade- and rifle-equipped soldiers. Blue and red uniforms continue to identify the team.

A push moves the target one cell away along the dominant axis (horizontal on ties). Units, live buildings, mountains and map edges block displacement, causing 1 collision damage to the pushed unit. A blocking unit allied to the pushing camp is protected when the pushed unit belongs to the opposing camp. When pushed and blocking units belong to the same camp, both lose 1 HP. Blocking live buildings retain their existing 1 collision damage. There are no chain pushes. Open water destroys a displaced unit; a bridge supports it safely. The Pusher can therefore cause indirect collision or water damage despite dealing zero direct damage. These capabilities apply to both teams.

Enemy intentions are visible before the player acts. Attacks resolve in their displayed order at locked offsets from their attackers, then enemies reposition within their type’s movement budget and publish their next intentions. Pushing an attacker shifts its locked target; empty targets miss, off-map attacks cancel, and dead attackers cannot fire. Enemy units use the same damage and push capabilities as friendly units.

The map settings menu offers resizing and restarting. Dimensions must be whole numbers: 10–100 rows and 12–100 columns. Invalid dimensions leave the match unchanged. Applying a valid size generates a fresh scenario at that size. **New battle** and **Restart match** generate a fresh default 12-column × 10-row scenario, full health, unused actions, initial deployment and a newly configured mission. Restart is available during the enemy turn and cancels all prior actions and waves.


## Board view and selection preview

`EXAMPLE_MAP_SIZE` in `src/map.ts` defines the authored mission dimensions and resize minima. The layout is built specifically for this mission, rather than cropped from the old example. Forest remains ordinary traversable terrain with no cover bonus. The danger toggle, forest cover, AI improvements, and on-unit action indicators are deferred follow-up work.

Drag or use scrollbars to pan through a bounded background area around the board. The initial view fits the complete default board; no additional CSS enlargement is applied. The mouse wheel smoothly zooms from 50% to 200% around the cursor. The scroll stage reserves at least two tile widths per edge, with additional centered space when the board is smaller than the viewport. Camera travel remains bounded; background margins contain no playable cells. Tiles fit the available viewport between 28 and 72 CSS pixels, with scrolling for boards that cannot fit at the minimum. Resizing the viewport or restarting centers the view. Browser zoom remains available; there are no separate game zoom controls.

Contextual attack forecasts appear near the lower-left edge only while targeting. Invalid actions show a short contextual message; routine action feedback remains available to screen readers and on-board effects. Mission information uses text and icons alongside restrained color, without continuous blinking.


## Audio

Eight original MP3 assets in `src/assets/sfx/` provide movement, shot, melee, drowning, shot impact, melee impact, confirmation and back sounds. They are mono MPEG Layer III at 44.1 kHz / 96 kbps, 0.14–0.42 seconds long, generated locally for this project. The production build ships eight separate MP3 files; playback uses native browser audio, with no oscillator synthesis or new runtime dependency.

The first player input silently primes the clips for later enemy actions, volume is bounded and at most four cues overlap. Repeating a cue restarts it; restarting a match stops pending and playing sounds. Autoplay, unavailable audio and decode failures leave gameplay usable. Native MP3 decoding/playback is verified in Google Chrome; other physical devices and browsers have not been exercised.

## Verification

Run `pnpm lint` from the application directory to check TypeScript source and tests without rewriting files. Errors and warnings both fail the command. `.oxlintrc.json` uses Oxlint's maintained correctness category, with additional checks for explicit `any`, unsafe assignments/calls/arguments/member access/returns, and misused promises; floating promises are already checked by the correctness category. Production source uses browser globals and `*.test.ts` uses Node.js globals; `no-undef` enforces that separation. Dependencies and generated output (`node_modules/`, `dist/`, `.test-dist/`) are excluded.

Oxlint 1.91.0 and oxlint-tsgolint 7.0.2006 are pinned development dependencies. This engine [tracks TypeScript 7.0.2](https://oxc.rs/blog/2026-07-22-type-aware-linting-stable.html), matching the existing compiler; the preferred [typescript-eslint currently supports TypeScript below 6.1](https://typescript-eslint.io/users/dependency-versions/). Keep the tsgolint engine aligned when upgrading TypeScript. Linting complements compilation and tests; it does not guarantee bug-free code or enable TypeScript strict mode.

Run `pnpm test` for engine, terrain, interaction, animation and sound checks. `src/tactical-flow.test.ts` covers real balanced construction and movement for both teams, empty/terrain/allied/building aim, cardinal Rifle interception, collision protection, deployment validation and opening clocks. Historical combat fixtures author their own health so unrelated damage assertions retain coverage; new tactical checks use actual shared stats; `src/mission.test.ts` covers unlimited elimination beyond turn 25, survival elimination victory and limits 10/25 with enemies remaining, final-turn phases/defeats, all intervals/counts, stable warnings, capacity limits, blocking, departures, obstruction and terminal cleanup. `src/secondary.test.ts` covers all five secondary rules, previews, primary-outcome independence and reset. Initiative identity/order and block damage/death playback have focused tests. `src/interaction.test.ts` covers mission and countdown wording. Run `pnpm build` for TypeScript and production build checks.

Run `pnpm test:browser`, then open `/tests/missions.html`, `/tests/map-combat.html`, `/tests/combat-preview.html` and `/tests/battle-feedback.html` in Google Chrome. Mission checks drive real UI turns, initiative hover/focus, secondary feedback, nonlethal/lethal blocking, restart during destruction, early survival elimination victory, 10/25-turn timed survival and unlimited elimination. Desktop and 360px assertions cover the compact HUD, bottom initiative strip and default camera fit. Battle checks verify all eight native MP3 assets actually decode and play. Browser fixtures and deterministic random streams live only in `tests/`; production has no debug controls.


The Chrome `/tests/browser-checks.html` runner includes the tactical-flow scenario plus existing selection, arrivals, movement, projection, combat, fire, AI and mission checks. `/tests/tactical-flow.html` exercises production deployment through mouse/keyboard/touch-compatible controls, roster/selected-card state, move/undo, empty forest aim, 360px layout and restart during opening. Existing authored combat fixtures explicitly begin in battle so each presentation test retains its original focus; the dedicated tactical-flow fixture and production app exercise real startup.
