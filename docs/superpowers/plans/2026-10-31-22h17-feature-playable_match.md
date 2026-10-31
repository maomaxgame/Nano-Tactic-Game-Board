# Playable Tactical Match Implementation Plan

> Execute the tasks in order, using focused failing tests before implementing game rules.

**Goal:** Turn the existing example map into a playable single-player match against the computer.

**Branch:** `maxime_a/2026_10_31/22h17_feature_playable_match`

**Base commit:** `f293374ddda661e5d56e19446634b20c3a6a55c1`

**Original request:** `../../../../documents/my_request/request_model.md`

> # Make the tactical board playable
>
> Extend the existing application in `nano-tactic-game-board-front/` so one player can try a turn-based match against the computer. Use the existing map, units, buildings, and visual style as the starting point.
>
> Reference: [current in-game screenshot](<./Capture d’écran 2026-10-31 à 22.03.18.png>).
>
> ## 1. Improve piece visibility
>
> - Make units and buildings easier to distinguish from the terrain beneath them, including visually busy terrain such as grass and forest.
> - When a unit and a building occupy the same cell, keep both recognizable. Keep player and enemy units distinguishable from each other.
> - Preserve the existing pixel-art style and make sure the terrain remains identifiable.
>
> ## 2. Connect the bridge across the river
>
> - On the example map, make the bridge form a continuous route across the full width of the river, connected to traversable ground on both banks. The current screenshot shows a bridge isolated in the middle of the water.
> - Units must be able to enter the bridge, move across it through connected cells, and leave it on the opposite bank in either direction. Apply the same movement rules to the player and the AI.
>
> ## 3. Add a playable turn-based match
>
> - Alternate turns between the player and the enemy AI. Show whose turn it is and provide a way for the player to end their turn.
> - Let the player select a friendly unit and move it up to 3 cells per turn. A unit can both move and attack in the same turn. Give clear feedback about selection, available actions, and invalid actions.
> - Forest is traversable; mountains are impassable. Water is traversable via a bridge, as described above.
> - Use these maximum attack ranges: close combat against an adjacent cell, medium range up to 3 cells, and long range up to 5 cells. Balance and document each unit type's health and damage.
> - Have the AI take its turn automatically using the same rules: attack when possible, otherwise move toward an opponent when a legal route is available, and attack after moving if an enemy comes within range. End its turn when it has no action to take. A simple AI is sufficient.
> - Show when the match has ended and which side won, and provide a way to start another match.
>
> ## Working assumptions
>
> Unless clarified, assume each unit can attack at most once per turn. Choose and document how distance and diagonal adjacency are measured for movement and attacks. Treat water without a bridge as impassable, and end the match when one side has no units left. Avoid adding unrelated systems.
>
> Keep existing map resizing, scrolling, and accessible cell descriptions working. If resizing affects an ongoing match, handle that state clearly and consistently.
>
> ## Acceptance and verification
>
> - Units and buildings are visibly distinct from their backgrounds; both remain recognizable when they share a cell.
> - On the example map, a unit can travel from either riverbank to the other over a continuous bridge. The same terrain restrictions apply to both sides.
> - A player can complete a match against the AI: select units, move up to 3 cells and attack in the same turn, end turns, see the AI respond, and reach a visible result.
> - Forest is traversable, mountains and unbridged water are impassable, and each unit type respects its attack range.
> - Add focused tests for the new nontrivial game rules, including movement limits, terrain, attack ranges, bridge movement, and turn/AI behavior. Run `pnpm test` and `pnpm build` from `nano-tactic-game-board-front/`.
> - Manually check the board, bridge crossing, match flow, and map resizing in the browser.

**Architecture:** Keep the existing map data and pixel artwork. Add a separate game module that copies the starting map into match state, owns movement, combat and AI, and exposes the same rules to both sides. Connect the existing board to that module with accessible cell buttons, action feedback and visible match controls.

**Tech stack:** TypeScript, Vite, existing Node test command and pixel-art atlases. No new dependencies.

## Scope and decisions

- Movement uses four orthogonal neighbors and shortest traversable paths; each unit may move once up to three cells and attack once per turn, in either order. Other units block movement.
- Attack distance is Manhattan distance (no diagonal adjacency); attacks ignore intervening terrain. Close, medium and long ranges are 1, 3 and 5 respectively.
- Close units have 12 health and deal 4 damage; medium units have 10 health and deal 3; long units have 8 health and deal 2. These values and rules are shown in the interface and documented.
- Empty ground, land, forest and bridge cells are traversable; mountains and water without a bridge are not. Buildings do not block movement. A unit and building may share a cell.
- AI attacks if able; otherwise it follows a shortest legal path to a cell in range of an enemy, moves up to three cells, and attacks if able. AI uses the same movement and combat functions as the player.
- Resizing restarts the match using the resized starting setup; removed cells remain removed when re-expanded. A setup with no units on one or both sides ends immediately with an explicit result. New match restores the complete original 20 × 20 example and full health. No persistence, production, line of sight, multiplayer or additional systems.
- Assumptions above resolve the request's open choices. No unresolved decisions block implementation.

## Files and interfaces

- Modify `src/map.ts`: place bridge on all water cells in row 10. Preserve map and resize APIs and cell descriptions.
- Modify `src/map.test.ts`: verify both banks and every bridge cell.
- Create `src/game.ts`: `createGame`, `reachableCells`, `moveUnit`, `attack`, `endTurn`, and `runEnemyTurn` operate on the shared game map and validate turn, movement, range and match completion.
- Create `src/game.test.ts`: exercise legal and illegal movement, terrain, occupation, bridge travel in both directions, range boundaries, damage, turn state, victory, and AI behavior using small maps and the example map.
- Create `src/navigation.ts` and `src/navigation.test.ts`: keep one board cell in the Tab order and navigate between cells with arrow keys.
- Modify `src/main.ts` and `src/style.css`: render keyboard-accessible actionable cells and layered sprites; show turn, selected unit, actions, feedback, end-turn and restart controls; restart consistently on resize.
- Modify `package.json` to run both existing and new tests; update `index.html` metadata and create `docs/game-rules.md` for rules and unit statistics. Existing map tests remain callers of the map API.

## Review focus

- Movement cannot cross an occupied cell or exceed three steps, including when a shorter geometric route is blocked.
- Range boundaries and diagonal positions are evaluated consistently for both sides; an action cannot be repeated or taken after victory.
- AI does not cross blocked terrain, moves around obstacles and ends its turn even if no route exists.
- Resizing during a pending AI turn cannot mutate the replacement match; removed units produce an explicit result.
- Cell labels remain accurate after movement, damage, death, selection and resizing; keyboard users can operate the board.

## Tasks

### 1. Bridge and terrain

- [x] Add a failing map test for all river water cells on row 10 being bridged and both adjacent banks traversable.
- [x] Run `pnpm test` and confirm that test fails for the isolated bridge.
- [x] Place bridge tiles across the entire river without changing surrounding terrain.
- [x] Run `pnpm test` and confirm the map tests pass.

### 2. Match rules

- [x] Add focused tests for three-step orthogonal pathfinding, occupied cells, forest, mountains, water and bridge crossing in both directions.
- [x] Add tests for each attack range, action limits, movement plus attack, damage, kills and results.
- [x] Add tests for turn transitions and AI attacking, moving around obstacles, attacking after moving and handling unreachable opponents.
- [x] Implement match state and shared legal actions in `src/game.ts`, plus the minimal test-script change in `package.json`.
- [x] Run `pnpm test` until the existing and new tests pass, then run `pnpm build`.

### 3. Playable board

- [x] Connect selection, legal move and attack highlighting, invalid-action messages, health and remaining actions to the game module.
- [x] Give keyboard users one board Tab stop and arrow-key cell navigation, with a focused navigation test.
- [x] Add turn, end-turn, restart, win and resize feedback; guard pending enemy turns when a match is replaced.
- [x] Keep structures and units recognizable on busy terrain and when stacked; preserve team colors and terrain visibility.
- [x] Document rules, statistics, controls and restart/resize behavior in `docs/game-rules.md` and the interface.
- [x] Run `pnpm test` and `pnpm build`; manually exercise keyboard and mouse selection, movement, combat, AI, bridge crossing, outcome/restart, scrolling and resize in the browser.

## Acceptance and integration

All requested behavior and focused tests must pass. No lint command exists. Commit the implementation on this branch, integrate the latest local `main`, repeat `pnpm test`, `pnpm build` and affected browser checks, then squash merge to local `main` and rerun the required checks there. Keep this branch.
