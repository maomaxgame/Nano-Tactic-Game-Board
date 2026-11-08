# Fix enemy AI and terrain edges, and add allied Pusher support

Implement the three requests below in `nano-tactic-game-board-front/`.

## 1. Enemy AI idling before the match ends

### Observed behavior

I saw three enemy units remaining. One appeared to be preparing an attack on the last building needed to win, while the other two waited instead of attacking that building or the player's units.

Both idle units still had movement and actions available, and targets were accessible.

This suggests that planning a winning attack may prevent other units from acting. Treat this as a hypothesis and confirm the actual cause in the code.

### Expected behavior

- Enemy units must keep pursuing victory until the match has actually ended. A planned or predicted winning action must not make other units stop acting prematurely.
- During an ongoing match, each enemy unit with actions remaining should evaluate the current board and take a useful legal action when one exists: attack a valid building or player unit, move toward a reachable target, improve its fighting position, or reposition to avoid an attack.
- Reconsider remaining units' decisions after actions change the board. If the expected winning action cannot happen or does not end the match, other units must continue pursuing useful actions.
- Waiting is acceptable when no useful legal action is available. Do not force pointless movement or illegal attacks just to make every unit act.
- Preserve existing movement, combat, turn, and victory rules, except for the allied Pusher targeting explicitly requested in section 3. Tactical repositioning is allowed; abandoning the fight or waiting solely because another unit is expected to win is not.
- Once the match actually ends, stop enemy actions normally.

### Acceptance checks

1. Reproduce the reported three-enemy scenario, or build a deterministic equivalent: one unit plans a potentially winning attack, while the other two still have movement and actions available and accessible targets. Verify that those two units do not idle solely because of the planned winning attack while the match is ongoing.
2. Verify that remaining units adapt if that planned attack cannot execute or does not end the match.
3. Verify that a unit can wait when it has no useful legal action, and can still reposition for tactical reasons.
4. Verify that no further enemy actions execute after the match ends.

## 2. Forest and mountain textures overflowing map edges

### Observed behavior

Forest and mountain tile textures extend beyond the intended map boundary. Along the outer edges, their bases visibly spill onto or past the board's side faces instead of following the isometric tile edges.

Reference screenshot, relative to the workspace root: `documents/my_request/Capture d’écran 2026-11-08 à 10.35.59.png`.

### Expected behavior

- Align forest and mountain terrain bases with their isometric tile footprints and the outer map boundary. No terrain base or ground texture should spill outside the playable board surface or cover its side faces.
- Preserve the normal vertical relief of trees and mountains. Do not flatten terrain or clip the entire scene in a way that cuts off legitimate elevated artwork, units, buildings, health bars, or tactical overlays.
- Keep terrain filling its intended cells without gaps, seams, or exposed background between neighboring tiles. Preserve interior forest and mountain rendering.
- Keep the playable map in 2D isometric view at every supported viewport size. Preserve terrain rules, movement, combat, controls, feedback, and accessibility.
- Identify the actual rendering cause and apply the smallest visual correction. Reuse existing artwork unless a necessary asset correction is confirmed; avoid unrelated restyling.

### Acceptance checks

1. Reproduce the visible overflow from the screenshot, or build a deterministic equivalent with forest and mountain tiles on the map boundary.
2. Verify both terrain types along all four outer edges and at corners, including adjacent forest/mountain tiles. Their bases must follow the board boundary without covering the side faces.
3. Verify that interior terrain remains continuous and that legitimate vertical relief, units, buildings, health bars, and tactical overlays remain visible.
4. Inspect the corrected rendering in Google Chrome at desktop and narrow viewport sizes, including supported zoom changes. Capture before/after screenshots of the affected edges.

## 3. Pushers can push allied units, including protective enemy tactics

### Requested behavior

- Allow Pusher units (unit ID 3) to deliberately target and push units on their own team. This applies equally to player and enemy Pushers, and allies of any unit type, including another Pusher.
- Keep existing offensive pushes available. Other unit types do not gain deliberate allied targeting; preserve their existing indirect friendly-fire effects.
- Reuse the existing Pusher range, one-cell displacement away from the attacker, zero direct damage, collision damage, terrain interactions, and action costs. Pushing an ally does not spend or restore that ally's movement or attack actions. Already-spent actions remain spent.
- When the player's Pusher is selected, a normal click on an allied unit within push range must trigger the allied push instead of switching selection, subject to existing action availability and push rules. Do not require Shift-click or A for this action.
- To select an allied unit within the selected Pusher's push range, the player must first deselect the Pusher, then select that ally normally. Preserve existing deselection controls and keyboard access. Keep mouse and keyboard previews, target indicators, animations, feedback, and accessible descriptions consistent with allied pushing.
- Preview the actual destination, blocked displacement, collision damage, and any lethal terrain effect before a player commits. Water without a bridge still drowns a pushed unit, even an ally; a bridge retains its existing safe behavior. Do not silently make allied units immune or forbid a player from choosing a dangerous push that existing terrain rules permit.

### Enemy protective tactics

- Enemy Pushers should consider a safe allied push when it can protect that ally, for example by reducing its exposure to player attacks or moving it away from a position where it could be drowned. Evaluate the board before and after the push using existing combat and movement rules.
- Compare useful offensive and protective options. Choose an allied push only for a concrete tactical benefit; do not push allies pointlessly or force a protective action when waiting or another useful action is preferable.
- Reject protective pushes that drown the ally in water without a bridge. Account for blocked destinations, collisions, other units, buildings, mountains, map edges, burning terrain, and the ally's resulting exposure. A protective push must not replace the original danger with an avoidable lethal outcome.
- Base decisions on the current board and available legal actions, without assuming knowledge of the player's future choices. Reuse existing forecasts and bounded action evaluation rather than introducing a full AI rewrite or multi-turn search.
- Keep announced enemy intentions readable and consistent with actual displacement. Preserve the existing rules for locked attacks, initiative, and turn timing. Later evaluations must use the ally's updated position and state, and must continue while the match remains ongoing as required in section 1.

### Acceptance checks

1. Verify a player Pusher can push an adjacent ally onto safe land with no direct damage, the normal action cost, and unchanged action flags for the pushed ally. Include an allied Pusher and an ally that has already acted. Verify other unit types still cannot deliberately target allies.
2. Build a deterministic threatened-ally scenario in which an enemy Pusher chooses a safe allied push that reduces foreseeable incoming damage or prevents a lethal attack. Verify the announced forecast matches the executed result and later decisions use the new position.
3. Verify the enemy AI rejects an allied push into water without a bridge. Verify the player preview clearly exposes the same drowning risk and execution applies it if chosen. Verify pushing onto a bridge does not cause drowning.
4. Verify blocked pushes against units, buildings, mountains, and map edges retain existing collision behavior and cannot move units onto illegal cells. Include a case where collision damage would kill the ally and must not be selected as a protective action.
5. Verify an enemy Pusher does not choose a pointless or harmful allied push when no protective benefit exists. Preserve useful offensive pushes and legitimate waiting behavior.
6. In Google Chrome, verify that selecting a Pusher then normally clicking an ally within push range performs a push without a modifier key and does not switch selection. Verify that deselecting the Pusher first allows selecting that ally normally. Also verify keyboard access, safe and dangerous previews, enemy protective intent, and push/collision/death playback. Preserve existing controls and accessibility except for the explicitly requested normal-click behavior.

## Implementation and validation

- Trace target validation, player interactions, combat forecasts/execution, AI planning, and terrain rendering before editing. Address each request at the narrowest responsible layer; avoid unrelated changes or a full rewrite.
- Establish the existing test baseline. Add focused regression coverage for the affected gaps, confirm it fails for the expected reason, then apply the smallest maintainable fixes. Preserve existing behavior assertions.
- Run `pnpm test`, `pnpm lint`, and `pnpm build` from `nano-tactic-game-board-front/`.
- Run relevant browser scenarios in Google Chrome and inspect enemy-turn behavior, terrain at map edges, and allied Pusher interactions. Report any validation that could not be completed.
- Summarize the confirmed causes, all three changes, and the checks performed. Include before/after screenshots for the visual correction.
