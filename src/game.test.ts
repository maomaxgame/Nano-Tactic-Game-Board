import { attack, createGame, endTurn, enemyTurnActions, moveUnit, movementPath, previewUnit, reachableCells, runEnemyTurn } from './game.js'
import * as gameExports from './game.js'
import type { Game, GameUnit, Position } from './game.js'
import { createExampleMap } from './map.js'
import type { Cell, UnitID } from './map.js'

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function test(name: string, run: () => void) {
  try {
    run()
    console.log(`✓ ${name}`)
  } catch (error) {
    console.error(`✗ ${name}`)
    throw error
  }
}

function field(rows: number, columns: number): Cell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })),
  )
}

type Forecast = { damage: number, remainingHealth: number, defeated: boolean }
const forecast = (gameExports as unknown as { attackForecast?: (game: Game, from: Position, to: Position) => Forecast | null }).attackForecast

test('attack forecasts show real damage and clamped HP without mutating either team', () => {
  assert(typeof forecast === 'function', 'attackForecast must expose legal combat consequences')
  for (const [unitID, range, damage, remaining] of [[0, 1, 4, 8], [1, 3, 3, 9], [2, 5, 2, 10]] as const) {
    const map = field(2, 8)
    map[0][0].unit = { unitID, teamID: 0 }
    map[0][range].unit = { unitID: 0, teamID: 1 }
    const game = createGame(map)
    const before = JSON.stringify(game)
    const result = forecast(game, { row: 0, column: 0 }, { row: 0, column: range })
    assert(result?.damage === damage && result.remainingHealth === remaining && !result.defeated, 'forecast must match hand-calculated damage at maximum range')
    assert(JSON.stringify(game) === before, 'valid forecast must not mutate state')
    game.map[0][range].unit!.health = damage - 1
    const lethal = forecast(game, { row: 0, column: 0 }, { row: 0, column: range })
    assert(lethal?.damage === damage - 1 && lethal.remainingHealth === 0 && lethal.defeated, 'overkill must clamp resulting health and reported damage')
    assert(attack(game, { row: 0, column: 0 }, { row: 0, column: range }) && game.map[0][range].unit === null, 'committed damage must agree with lethal forecast')
  }
  const map = field(1, 4)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][3].unit = { unitID: 1, teamID: 1 }
  const game = createGame(map)
  game.map[0][0].unit!.health = 2
  assert(endTurn(game), 'enemy turn must start')
  assert(forecast(game, { row: 0, column: 3 }, { row: 0, column: 0 })?.damage === 2, 'enemy forecast must clamp to player health')
  const action = enemyTurnActions(game).next().value
  assert(action?.kind === 'attack' && action.damage === 2 && action.defeated, 'enemy action feedback must agree with its forecast')
})

test('invalid and unavailable forecasts never promise an attack or change state', () => {
  assert(typeof forecast === 'function', 'attackForecast must expose legal combat consequences')
  const map = field(2, 7)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  map[0][6].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  const from = { row: 0, column: 0 }
  const before = JSON.stringify(game)
  for (const to of [from, { row: 1, column: 0 }, { row: 0, column: 6 }, { row: -1, column: 0 }, { row: 0, column: 7 }]) {
    assert(forecast(game, from, to) === null, 'friendly, empty, distant and out-of-bounds targets must have no forecast')
  }
  assert(forecast(game, { row: 1, column: 0 }, from) === null && JSON.stringify(game) === before, 'empty attacker or invalid targets must not change the game')
  game.map[0][0].unit!.attacked = true
  assert(forecast(game, from, { row: 0, column: 1 }) === null, 'used attacks must clear their forecast')
  game.map[0][0].unit!.attacked = false
  game.turn = 1
  assert(forecast(game, from, { row: 0, column: 1 }) === null, 'out-of-turn unit must have no forecast')
  game.turn = 0
  game.winner = 0
  assert(forecast(game, from, { row: 0, column: 1 }) === null, 'completed mission must have no forecast')
})

test('player turns start at one and advance once after a blocked enemy completes', () => {
  const map = field(1, 5)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][2].groundTypeID = 4
  map[0][4].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  assert(game.playerTurn === 1 && game.resultReason === null, 'new mission must start on player turn one without a result')
  assert(endTurn(game) && game.playerTurn === 1, 'starting enemy turn must not increment the player counter')
  const actions = enemyTurnActions(game)
  assert(actions.next().done === true && Number(game.playerTurn) === 2 && game.turn === 0, 'blocked enemy must finish and advance exactly one player turn')
  actions.next()
  assert(Number(game.playerTurn) === 2, 'resuming a finished iterator must not advance again')
})

test('a legal player destination captures the fortress and freezes further actions', () => {
  const map = field(2, 5)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][2].buildingID = 2
  map[1][4].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'legal capture move must succeed')
  assert(game.winner === 0 && game.resultReason === 'capture' && game.map[1][4].unit !== null, 'capture must win without eliminating the opponent')
  const before = JSON.stringify(game)
  assert(!moveUnit(game, { row: 0, column: 2 }, { row: 0, column: 3 }) && !endTurn(game), 'captured mission must reject further commands')
  assert(!attack(game, { row: 0, column: 2 }, { row: 1, column: 4 }) && Array.from(enemyTurnActions(game)).length === 0, 'terminal mission must not run combat or enemy actions')
  assert(JSON.stringify(game) === before, 'terminal actions must leave the result unchanged')
})

test('crossing the fortress in transit or occupying it as an enemy does not capture', () => {
  const map = field(1, 6)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].buildingID = 2
  map[0][5].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 2 }) && game.winner === null, 'passing through a fortress must not capture it')
  const enemy = createGame(map)
  enemy.map[0][1].buildingID = 0
  enemy.map[0][4].buildingID = 2
  assert(endTurn(enemy) && moveUnit(enemy, { row: 0, column: 5 }, { row: 0, column: 4 }), 'enemy may move onto the fortress')
  assert(enemy.winner === null && enemy.resultReason === null, 'enemy occupation must not finish the mission')
  const tooFar = createGame(map)
  tooFar.map[0][4].buildingID = 2
  assert(!moveUnit(tooFar, { row: 0, column: 0 }, { row: 0, column: 4 }) && tooFar.winner === null, 'invalid fortress destination must not grant victory')
})

test('ending player turn eight loses before any enemy action is scheduled', () => {
  const map = field(1, 3)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  game.playerTurn = 8
  const before = JSON.stringify(game.map)
  assert(endTurn(game), 'End turn must accept the final player command')
  assert(game.winner === 1 && game.resultReason === 'deadline' && game.turn === 0 && game.playerTurn === 8, 'deadline must resolve immediately before switching teams')
  assert(Array.from(enemyTurnActions(game)).length === 0 && JSON.stringify(game.map) === before, 'deadline must prevent enemy damage or movement')
})

test('capture and elimination still win during the eighth player turn', () => {
  const map = field(1, 5)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][2].buildingID = 2
  map[0][4].unit = { unitID: 0, teamID: 1 }
  const capture = createGame(map)
  capture.playerTurn = 8
  assert(moveUnit(capture, { row: 0, column: 0 }, { row: 0, column: 2 }), 'capture must remain available on turn eight')
  assert(capture.winner === 0 && capture.resultReason === 'capture' && !endTurn(capture), 'deadline must not override capture')
  const fight = field(1, 2)
  fight[0][0].unit = { unitID: 0, teamID: 0 }
  fight[0][1].unit = { unitID: 0, teamID: 1 }
  const eliminate = createGame(fight)
  eliminate.playerTurn = 8
  eliminate.map[0][1].unit!.health = 4
  assert(attack(eliminate, { row: 0, column: 0 }, { row: 0, column: 1 }), 'final-turn lethal attack must succeed')
  assert(eliminate.winner === 0 && eliminate.resultReason === 'elimination' && !endTurn(eliminate), 'deadline must not override elimination')
})

test('elimination reasons and turn counters survive enemy defeats and empty setups', () => {
  const map = field(1, 2)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  game.map[0][0].unit!.health = 4
  assert(endTurn(game), 'enemy turn must start')
  runEnemyTurn(game)
  assert(game.winner === 1 && game.resultReason === 'elimination' && game.playerTurn === 1, 'enemy victory must not refresh a new player turn')
  for (const teamID of [0, 1] as const) {
    const alone = field(1, 1)
    alone[0][0].unit = { unitID: 0, teamID }
    const result = createGame(alone)
    assert(result.winner === teamID && result.resultReason === 'elimination', 'initial elimination must retain an explicit reason')
  }
})

test('attack range covers every in-bounds cell until the attack is used', () => {
  const range = (gameExports as unknown as { attackRange?: (game: Game, from: Position) => Position[] }).attackRange
  assert(typeof range === 'function', 'attackRange must expose attack coverage')
  const map = field(3, 5)
  map[1][1].unit = { unitID: 1, teamID: 0 }
  map[1][4].unit = { unitID: 0, teamID: 1 }
  map[0][1].groundTypeID = 4
  const game = createGame(map)
  const positions = range(game, { row: 1, column: 1 }).map(({ row, column }) => `${row},${column}`)
  assert(positions.includes('0,1') && positions.includes('2,3') && positions.includes('1,4'), 'range must include terrain, empty cells and enemies')
  assert(!positions.includes('0,4') && !positions.includes('1,1'), 'range must exclude cells beyond range and the attacker')
  assert(attack(game, { row: 1, column: 1 }, { row: 1, column: 4 }), 'attack at maximum range should succeed')
  assert(range(game, { row: 1, column: 1 }).length === 0, 'spent attack must have no available range')
})

test('enemy inspection previews a fresh turn without changing the game', () => {
  const preview = (gameExports as unknown as { previewUnit?: (game: Game, from: Position) => { moves: Position[], range: Position[], targets: Position[] } }).previewUnit
  assert(typeof preview === 'function', 'previewUnit must expose inspection possibilities')
  const map = field(3, 5)
  map[1][1].unit = { unitID: 1, teamID: 1 }
  map[1][4].unit = { unitID: 0, teamID: 0 }
  map[0][1].groundTypeID = 4
  const game = createGame(map)
  game.map[1][1].unit!.moved = true
  game.map[1][1].unit!.attacked = true
  const before = JSON.stringify(game)
  const result = preview(game, { row: 1, column: 1 })
  assert(result.moves.some(({ row, column }) => row === 2 && column === 1), 'enemy should preview movement even after moving')
  assert(!result.moves.some(({ row, column }) => row === 0 && column === 1), 'inspection must still respect terrain')
  assert(result.range.some(({ row, column }) => row === 2 && column === 3), 'enemy should preview attack range')
  assert(result.targets.some(({ row, column }) => row === 1 && column === 4), 'enemy should preview targetable players')
  assert(JSON.stringify(game) === before, 'inspection must not mutate game state')
  const player = preview(game, { row: 1, column: 4 })
  game.map[1][4].unit!.attacked = true
  assert(player.range.length > 0 && preview(game, { row: 1, column: 4 }).range.length === 0, 'friendly previews must respect spent attacks')
})

test('action status distinguishes all four combinations of used actions', () => {
  const status = (gameExports as unknown as { unitStatus?: (unit: GameUnit) => string }).unitStatus
  assert(typeof status === 'function', 'unitStatus must describe each action state')
  const unit: GameUnit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  assert(status(unit) === 'Ready', 'unused actions should be Ready')
  unit.moved = true
  assert(status(unit) === 'Walked', 'movement alone should be Walked')
  unit.moved = false
  unit.attacked = true
  assert(status(unit) === 'Attack used', 'attack alone should be Attack used')
  unit.moved = true
  assert(status(unit) === 'Used', 'both actions should be Used')
})

test('remaining actions depend on legal moves or attacks, not only action flags', () => {
  const available = (gameExports as unknown as { hasAvailableActions?: (game: Game) => boolean }).hasAvailableActions
  assert(typeof available === 'function', 'hasAvailableActions must check the board')
  const map = field(1, 4)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][1].groundTypeID = 4
  map[0][3].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  assert(available(game), 'blocked unit can still attack across terrain')
  game.map[0][0].unit!.attacked = true
  assert(!available(game), 'blocked unit with a spent attack has no legal action')
  game.map[0][1].groundTypeID = 2
  assert(available(game), 'unit can still move after attacking')
  game.map[0][0].unit!.moved = true
  assert(!available(game), 'both actions spent leaves no legal action')
  assert(endTurn(game) && !available(game), 'enemy turn must not offer player actions')
})

test('enemy actions advance one move or attack at a time in original unit order', () => {
  type Step = { kind: 'move' | 'attack', from: Position, to: Position, damage?: number }
  const actions = (gameExports as unknown as { enemyTurnActions?: (game: Game) => Generator<Step, void> }).enemyTurnActions
  assert(typeof actions === 'function', 'enemyTurnActions must allow turns to advance one action at a time')
  const map = field(1, 7)
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][4].unit = { unitID: 0, teamID: 0 }
  map[0][6].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn must start')
  const steps = actions(game)
  const move = steps.next().value
  assert(move?.kind === 'move' && move.from.column === 0 && move.to.column === 3, 'first enemy should move toward target')
  assert(game.map[0][4].unit?.health === 12 && game.turn === 1, 'move must not also attack or end the turn')
  const hit = steps.next().value
  assert(hit?.kind === 'attack' && hit.from.column === 3 && hit.to.column === 4 && hit.damage === 4, 'first enemy should then attack')
  assert(Number(game.map[0][4].unit?.health) === 8, 'attack damage should be applied in its own step')
  const secondMove = steps.next().value
  assert(secondMove?.kind === 'move' && secondMove.from.column === 6 && secondMove.to.column === 5, 'second enemy should then move')
  const secondHit = steps.next().value
  assert(secondHit?.kind === 'attack' && secondHit.from.column === 5 && Number(game.map[0][4].unit?.health) === 4, 'second enemy should attack after moving')
  assert(steps.next().done === true && Number(game.turn) === 0, 'turn must finish only after all actions')
})

test('enemy action sequence stops after defeating the last player', () => {
  type Step = { kind: 'move' | 'attack', defeated?: boolean }
  const actions = (gameExports as unknown as { enemyTurnActions?: (game: Game) => Generator<Step, void> }).enemyTurnActions
  assert(typeof actions === 'function', 'enemyTurnActions must expose a sequence')
  const map = field(1, 4)
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][1].unit = { unitID: 0, teamID: 0 }
  map[0][3].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  game.map[0][1].unit!.health = 4
  assert(endTurn(game), 'enemy turn must start')
  const steps = actions(game)
  const hit = steps.next().value
  assert(hit?.kind === 'attack' && hit.defeated === true && game.winner === 1, 'lethal attack must report defeat and end match')
  assert(steps.next().done === true && game.map[0][3].unit?.moved === false, 'remaining enemies must not act after victory')
})

test('enemy move steps retain the actual route around blocked terrain', () => {
  type Step = { kind: 'move' | 'attack', path?: Position[] }
  const actions = (gameExports as unknown as { enemyTurnActions?: (game: Game) => Generator<Step, void> }).enemyTurnActions
  assert(typeof actions === 'function', 'enemyTurnActions must expose the route')
  const map = field(3, 5)
  map[1][0].unit = { unitID: 0, teamID: 1 }
  map[1][1].groundTypeID = 4
  map[1][4].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn must start')
  const move = actions(game).next().value
  assert(move?.kind === 'move' && JSON.stringify(move.path) === JSON.stringify([{ row: 0, column: 0 }, { row: 0, column: 1 }, { row: 0, column: 2 }]), 'animation must follow the legal detour instead of crossing the mountain')
})

test('a unit moves at most three orthogonal cells once per turn', () => {
  const map = field(1, 8)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][7].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  const reachable = reachableCells(game, { row: 0, column: 0 })
  assert(reachable.some((cell) => cell.row === 0 && cell.column === 3), 'three steps should be reachable')
  assert(!reachable.some((cell) => cell.column === 4), 'four steps should not be reachable')
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'three-step move should succeed')
  assert(!moveUnit(game, { row: 0, column: 3 }, { row: 0, column: 4 }), 'second move should fail')
})

test('both teams cross allies within three steps without using occupied destinations', () => {
  for (const teamID of [0, 1] as const) {
    for (const allies of [[1], [1, 2]]) {
      const map = field(1, 7)
      map[0][0].unit = { unitID: 0, teamID }
      for (const column of allies) map[0][column].unit = { unitID: 1, teamID }
      map[0][6].unit = { unitID: 0, teamID: teamID === 0 ? 1 : 0 }
      const game = createGame(map)
      if (teamID === 1) assert(endTurn(game), 'enemy turn must start')
      const from = { row: 0, column: 0 }
      const crossed = allies.map((column) => game.map[0][column].unit!)
      crossed[0].health = 5
      crossed[0].moved = true
      crossed[0].attacked = true
      const before = JSON.stringify(game)
      const destinations = reachableCells(game, from).map(({ column }) => column)
      assert(JSON.stringify(destinations) === JSON.stringify(allies.length === 1 ? [2, 3] : [3]), 'only empty cells within three steps should be destinations')
      for (const column of [...allies, 4]) {
        const to = { row: 0, column }
        assert(movementPath(game, from, to).length === 0, 'occupied or distant destination must have no legal path')
        assert(!moveUnit(game, from, to), 'occupied or distant move must fail')
      }
      assert(JSON.stringify(game) === before, 'queries and rejected moves must not mutate the game')
      const destination = allies.length + 1
      assert(JSON.stringify(movementPath(game, from, { row: 0, column: destination })) === JSON.stringify(
        destination === 2 ? [{ row: 0, column: 1 }, { row: 0, column: 2 }]
          : [{ row: 0, column: 1 }, { row: 0, column: 2 }, { row: 0, column: 3 }],
      ), 'path must include each crossed ally and count every step')
      assert(moveUnit(game, from, { row: 0, column: destination }), 'move beyond allies should succeed')
      assert(game.map[0][0].unit === null && game.map[0][destination].unit?.moved === true, 'only moving unit should change location and spend movement')
      assert(allies.every((column, index) => game.map[0][column].unit === crossed[index]), 'crossed units must keep their identity and position')
      assert(crossed[0].health === 5 && crossed[0].moved && crossed[0].attacked, 'crossing must preserve ally health and spent actions')
    }
    const map = field(1, 3)
    map[0][0].unit = { unitID: 0, teamID }
    map[0][1].unit = { unitID: 0, teamID: teamID === 0 ? 1 : 0 }
    const game = createGame(map)
    if (teamID === 1) assert(endTurn(game), 'enemy turn must start')
    assert(reachableCells(game, { row: 0, column: 0 }).length === 0, 'enemy must block passage and destinations')
    assert(!moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'unit must not cross an enemy')
  }
})

test('allied passage preserves terrain restrictions and shortest routes', () => {
  for (const [groundTypeID, buildingID, traversable] of [[4, 0, false], [1, 0, false], [1, 3, true], [3, 0, true]] as const) {
    const map = field(1, 5)
    map[0][0].unit = { unitID: 0, teamID: 0 }
    map[0][1] = { groundTypeID, buildingID, unit: { unitID: 0, teamID: 0 } }
    map[0][4].unit = { unitID: 0, teamID: 1 }
    assert(moveUnit(createGame(map), { row: 0, column: 0 }, { row: 0, column: 2 }) === traversable, 'an ally must not override terrain restrictions')
  }
  const map = field(3, 5)
  map[1][0].unit = { unitID: 0, teamID: 0 }
  map[1][1].unit = { unitID: 0, teamID: 0 }
  map[1][4].unit = { unitID: 0, teamID: 1 }
  assert(JSON.stringify(movementPath(createGame(map), { row: 1, column: 0 }, { row: 1, column: 2 })) === JSON.stringify([{ row: 1, column: 1 }, { row: 1, column: 2 }]), 'shortest route should cross an ally instead of taking a longer detour')
})

test('both teams preview empty destinations beyond allies without mutating state', () => {
  for (const teamID of [0, 1] as const) {
    const map = field(1, 7)
    map[0][0].unit = { unitID: 0, teamID }
    map[0][1].unit = { unitID: 0, teamID }
    map[0][6].unit = { unitID: 0, teamID: teamID === 0 ? 1 : 0 }
    const game = createGame(map)
    game.map[0][0].unit!.moved = teamID === 1
    const before = JSON.stringify(game)
    assert(JSON.stringify(previewUnit(game, { row: 0, column: 0 }).moves) === JSON.stringify([{ row: 0, column: 2 }, { row: 0, column: 3 }]), 'preview should show empty destinations beyond same-team units')
    assert(JSON.stringify(game) === before, 'preview must preserve live turn and action flags')
  }
})

test('forest and bridges are traversable; mountains and water block paths; occupied destinations are excluded', () => {
  const map = field(3, 5)
  map[1][1].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 0 }
  map[1][4].unit = { unitID: 0, teamID: 1 }
  map[1][2].groundTypeID = 3
  map[0][2].groundTypeID = 1
  map[2][1].groundTypeID = 4
  map[2][2].groundTypeID = 1
  map[2][2].buildingID = 3
  const game = createGame(map)
  const reachable = reachableCells(game, { row: 1, column: 1 })
  const includes = (row: number, column: number) => reachable.some((cell) => cell.row === row && cell.column === column)
  assert(includes(1, 2), 'forest should be reachable')
  assert(includes(2, 2), 'bridge over water should be reachable')
  assert(!includes(0, 2), 'unbridged water must block movement')
  assert(!includes(2, 1), 'mountains must block movement')
  assert(!includes(0, 1) && !includes(1, 4), 'occupied cells must not be destinations')

  const detour = field(3, 5)
  detour[1][0].unit = { unitID: 0, teamID: 0 }
  detour[1][4].unit = { unitID: 0, teamID: 1 }
  detour[0][1].groundTypeID = 4
  detour[1][1].groundTypeID = 4
  assert(!moveUnit(createGame(detour), { row: 1, column: 0 }, { row: 1, column: 2 }), 'a four-step detour cannot be treated as two steps')
})

test('each unit type attacks at its maximum Manhattan range, but not beyond it', () => {
  for (const [unitID, range, damage] of [[0, 1, 4], [1, 3, 3], [2, 5, 2]] as [UnitID, number, number][]) {
    const far = field(1, 7)
    far[0][0].unit = { unitID, teamID: 0 }
    far[0][range + 1].unit = { unitID: 0, teamID: 1 }
    assert(!attack(createGame(far), { row: 0, column: 0 }, { row: 0, column: range + 1 }), `type ${unitID} attacked beyond range`)

    const atRange = field(1, 7)
    atRange[0][0].unit = { unitID, teamID: 0 }
    atRange[0][range].unit = { unitID: 0, teamID: 1 }
    const game = createGame(atRange)
    assert(attack(game, { row: 0, column: 0 }, { row: 0, column: range }), `type ${unitID} could not attack at range`)
    assert(game.map[0][range].unit?.health === 12 - damage, `type ${unitID} dealt incorrect damage`)
  }

  const diagonal = field(2, 2)
  diagonal[0][0].unit = { unitID: 0, teamID: 0 }
  diagonal[1][1].unit = { unitID: 0, teamID: 1 }
  assert(!attack(createGame(diagonal), { row: 0, column: 0 }, { row: 1, column: 1 }), 'diagonal cells are not adjacent')
})

test('attacks ignore intervening terrain and reject friendly or out-of-turn actions', () => {
  const map = field(1, 4)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][1].groundTypeID = 4
  map[0][2].unit = { unitID: 0, teamID: 1 }
  map[0][3].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(!attack(game, { row: 0, column: 2 }, { row: 0, column: 0 }), 'enemy cannot attack during player turn')
  assert(!attack(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'friendly fire must fail')
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'mountain should not block an attack')
})

test('units can move and attack in either order, but cannot attack twice', () => {
  const map = field(1, 5)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][3].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'first attack failed')
  assert(!attack(game, { row: 0, column: 0 }, { row: 0, column: 3 }), 'second attack must fail')
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'unit should still move after attacking')

  const game2 = createGame(map)
  assert(moveUnit(game2, { row: 0, column: 0 }, { row: 0, column: 1 }), 'move failed')
  assert(attack(game2, { row: 0, column: 1 }, { row: 0, column: 3 }), 'unit should still attack after moving')
})

test('invalid actions leave the unit free to make a legal move and attack', () => {
  const map = field(2, 5)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][4].unit = { unitID: 0, teamID: 1 }
  map[1][0].groundTypeID = 4
  const game = createGame(map)
  assert(!moveUnit(game, { row: 0, column: 4 }, { row: 1, column: 4 }), 'enemy cannot move during player turn')
  assert(!moveUnit(game, { row: 0, column: 0 }, { row: 1, column: 0 }), 'mountain move should fail')
  assert(!attack(game, { row: 0, column: 0 }, { row: 0, column: 4 }), 'out-of-range attack should fail')
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'invalid move consumed movement')
  assert(attack(game, { row: 0, column: 1 }, { row: 0, column: 4 }), 'invalid attack consumed attack')
})

test('defeating the last enemy ends the match and prevents further actions', () => {
  const map = field(1, 3)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  game.map[0][1].unit!.health = 4
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'lethal attack failed')
  assert(game.map[0][1].unit === null && game.winner === 0, 'player victory should remove the last enemy')
  assert(!moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 1 }), 'movement after victory must fail')
})

test('both teams can cross either mission bridge in both directions', () => {
  for (const row of [2, 7]) for (const teamID of [0, 1] as const) for (const [from, to] of [[4, 7], [7, 4]]) {
    const map = createExampleMap()
    for (const cell of map.flat()) cell.unit = null
    map[row][from].unit = { unitID: 0, teamID }
    map[9][11].unit = { unitID: 0, teamID: teamID === 0 ? 1 : 0 }
    const game = createGame(map)
    if (teamID === 1) assert(endTurn(game), 'enemy turn must start')
    assert(moveUnit(game, { row, column: from }, { row, column: to }), 'team must cross both water cells to the opposite bank')
  }
})

test('ending the player turn lets the enemy attack, then refreshes player actions', () => {
  const map = field(1, 4)
  map[0][0].unit = { unitID: 1, teamID: 0 }
  map[0][2].unit = { unitID: 1, teamID: 1 }
  const game = createGame(map)
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'player attack failed')
  assert(endTurn(game) && game.turn === 1, 'enemy turn did not start')
  assert(!endTurn(game), 'player cannot end the enemy turn')
  runEnemyTurn(game)
  assert(Number(game.turn) === 0, 'enemy turn did not end')
  assert(game.map[0][0].unit?.health === 7, 'enemy did not attack in range')
  assert(game.map[0][2].unit?.health === 7, 'enemy moved instead of attacking in range')
  assert(attack(game, { row: 0, column: 0 }, { row: 0, column: 2 }), 'player attack did not refresh')
})

test('computer crosses allies and attacks without changing crossed units', () => {
  const map = field(1, 5)
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  map[0][4].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn must start')
  const ally = game.map[0][1].unit!
  ally.moved = true
  ally.attacked = true
  const before = JSON.stringify(ally)
  const actions = enemyTurnActions(game)
  const move = actions.next().value
  assert(move?.kind === 'move' && move.to.column === 3, 'computer should cross its ally to reach an empty attack position')
  assert(JSON.stringify(move.path) === JSON.stringify([{ row: 0, column: 1 }, { row: 0, column: 2 }, { row: 0, column: 3 }]), 'computer animation must include crossed allies')
  const hit = actions.next().value
  assert(hit?.kind === 'attack' && game.map[0][4].unit?.health === 8, 'computer must attack after crossing ally')
  assert(game.map[0][1].unit === ally && JSON.stringify(ally) === before, 'crossed ally must remain unchanged')
  assert(actions.next().done === true && game.turn === 0, 'computer should finish its turn')
})

test('computer stops before an occupied third step and animates only its actual move', () => {
  const map = field(1, 7)
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][3].unit = { unitID: 0, teamID: 1 }
  map[0][6].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn must start')
  const ally = game.map[0][3].unit
  const move = enemyTurnActions(game).next().value
  assert(move?.kind === 'move' && move.from.column === 0 && move.to.column === 2, 'computer must use a shorter legal move when its third step is occupied')
  assert(JSON.stringify(move.path) === JSON.stringify([{ row: 0, column: 1 }, { row: 0, column: 2 }]), 'animation must end at actual empty destination')
  assert(game.map[0][3].unit === ally && game.map[0][2].unit?.moved === true, 'computer must preserve ally instead of overwriting it')
})

test('computer routes to an empty attack position instead of stopping its search at an ally', () => {
  const map = field(2, 3)
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  map[0][2].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn must start')
  const actions = enemyTurnActions(game)
  const move = actions.next().value
  assert(move?.kind === 'move' && move.from.row === 0 && move.from.column === 0 && move.to.row === 1 && move.to.column === 2, 'occupied attack position must not hide an empty reachable attack position')
  assert(move.path.length === 3, 'computer must preserve the three-step movement budget')
  assert(actions.next().value?.kind === 'attack' && game.map[0][2].unit?.health === 8, 'computer should attack from the empty position')
})

test('computer waits without overwriting allies when all first three steps are occupied', () => {
  const map = field(1, 6)
  for (const column of [0, 1, 2, 3]) map[0][column].unit = { unitID: 0, teamID: 1 }
  map[0][5].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn must start')
  const units = game.map[0].slice(0, 4).map((cell) => cell.unit!)
  for (const unit of units.slice(1)) {
    unit.moved = true
    unit.attacked = true
  }
  const before = JSON.stringify(game.map)
  assert(Array.from(enemyTurnActions(game)).length === 0, 'blocked units must not generate invalid actions')
  assert(JSON.stringify(game.map) === before && game.turn === 0, 'computer must wait without changing units')
})

test('enemy moves up to three cells and attacks after moving into range', () => {
  const map = field(1, 5)
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][4].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn did not start')
  runEnemyTurn(game)
  assert(game.map[0][3].unit?.teamID === 1, 'enemy did not move three cells')
  assert(game.map[0][4].unit?.health === 8, 'enemy did not attack after moving')
  assert(game.turn === 0, 'enemy turn did not finish')
})

test('enemy routes around impassable terrain and waits when no path exists', () => {
  const map = field(3, 5)
  map[1][0].unit = { unitID: 0, teamID: 1 }
  map[1][4].unit = { unitID: 0, teamID: 0 }
  map[1][1].groundTypeID = 4
  const game = createGame(map)
  assert(endTurn(game), 'enemy turn did not start')
  runEnemyTurn(game)
  assert(game.map[1][1].unit === null, 'enemy entered a mountain')
  assert(game.map[0][2].unit?.teamID === 1 || game.map[2][2].unit?.teamID === 1, 'enemy did not take the detour')
  assert(endTurn(game), 'second enemy turn did not start')
  runEnemyTurn(game)
  assert(game.map[1][4].unit?.health === 8, 'enemy did not finish its detour and attack')

  const blocked = field(1, 3)
  blocked[0][0].unit = { unitID: 0, teamID: 1 }
  blocked[0][1].groundTypeID = 1
  blocked[0][2].unit = { unitID: 0, teamID: 0 }
  const blockedGame = createGame(blocked)
  assert(endTurn(blockedGame), 'enemy turn did not start')
  runEnemyTurn(blockedGame)
  assert(blockedGame.turn === 0 && blockedGame.map[0][0].unit?.teamID === 1, 'blocked enemy should wait and end turn')
})

test('match setup and enemy attacks produce explicit results', () => {
  const empty = createGame(field(1, 1))
  assert(empty.winner === 'draw' && !endTurn(empty), 'empty setup should end without a winner')
  const map = field(1, 2)
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[0][1].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  game.map[0][0].unit!.health = 4
  assert(endTurn(game), 'enemy turn did not start')
  runEnemyTurn(game)
  assert(game.winner === 1 && game.map[0][0].unit === null, 'last player death should produce enemy victory')
})
