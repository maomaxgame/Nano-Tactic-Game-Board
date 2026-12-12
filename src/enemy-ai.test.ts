import { attack, attackForecast, createGame as createBalancedGame, endTurn, enemyAttackPreviews, enemyTurnActions, moveUnit, UNIT_STATS } from './game.js'
import type { Game, GameUnit } from './game.js'
import type { Cell, TeamID, UnitID } from './map.js'

// These combat scenarios use authored health to isolate their original damage assertions.
function createGame(...args: Parameters<typeof createBalancedGame>): ReturnType<typeof createBalancedGame> {
  const game = createBalancedGame(...args)
  for (const row of game.map) for (const cell of row) {
    if (cell.unit) cell.unit.health = [12, 10, 8, 12, 4][cell.unit.unitID]
  }
  return game
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

let failures = 0
function test(name: string, run: () => void) {
  try {
    run()
    console.log(`✓ ${name}`)
  } catch (error) {
    failures++
    console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function field(rows = 7, columns = 9): Cell[][] {
  const map: Cell[][] = Array.from({ length: rows }, () => Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][columns - 1].buildingID = 2
  return map
}

function unit(map: Cell[][], row: number, column: number, unitID: UnitID, teamID: TeamID) {
  map[row][column].unit = { unitID, teamID }
}

// Publish a fresh plan after arranging health, without consuming attacks or movement in the fixture.
function replan(game: Game) {
  for (const intent of game.enemyIntents) intent.offset = null
  endTurn(game)
  for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 1) cell.unit.moved = true
  Array.from(enemyTurnActions(game, () => 0))
}

function target(game: Game, row: number, column: number) {
  return enemyAttackPreviews(game).find(({ from }) => from.row === row && from.column === column)
}

test('both melee roles choose drowning ahead of ordinary damage and non-winning building damage', () => {
  for (const id of [0, 3] as const) {
    const map = field()
    unit(map, 3, 3, id, 1)
    unit(map, 2, 3, 0, 0)
    unit(map, 3, 4, 0, 0)
    map[3][5].groundTypeID = 1
    map[3][2].buildingID = 1
    const game = createGame(map, () => 0)
    const plan = target(game, 3, 3)
    assert(plan?.to?.row === 3 && plan.to.column === 4, `${id}: choose the river-side player`)
    assert(plan.outcome?.effects.some(({ cause, team }) => cause === 'water' && team === 0), 'chosen outcome must actually drown a player')
  }
})

test('immediate building victory outranks drowning', () => {
  const map = field()
  map[0][8].buildingID = 0
  map[3][2].buildingID = 1
  unit(map, 3, 3, 0, 1)
  unit(map, 3, 4, 0, 0)
  unit(map, 6, 8, 0, 0)
  map[3][5].groundTypeID = 1
  const game = createGame(map, () => 0)
  assert(target(game, 3, 3)?.to?.column === 2, 'last building must take priority over a non-winning drowning')
  endTurn(game)
  Array.from(enemyTurnActions(game, () => 0))
  assert(game.winner === 1 && game.resultReason === 'buildings', 'winning plan must produce actual enemy victory')
})

test('Pusher can prefer immediate victory through indirect building collision', () => {
  const map = field()
  map[0][8].buildingID = 0
  map[3][5].buildingID = 1
  map[1][3].groundTypeID = 1
  unit(map, 3, 3, 3, 1)
  unit(map, 2, 3, 0, 0)
  unit(map, 3, 4, 0, 0)
  const game = createGame(map, () => 0)
  game.map[3][5].buildingHealth = 1
  replan(game)
  assert(target(game, 3, 3)?.to?.column === 4, 'collision victory must outrank drowning another player')
  endTurn(game)
  Array.from(enemyTurnActions(game, () => 0))
  assert(game.winner === 1 && game.map[3][5].buildingHealth === 0, 'indirect collision must win without directly targeting a building')
})

test('bridges and occupied water destinations are not scored as drowning', () => {
  for (const obstacle of ['bridge', 'unit'] as const) {
    const map = field()
    unit(map, 3, 3, 3, 1)
    unit(map, 2, 3, 0, 0)
    unit(map, 3, 4, 0, 0)
    map[1][3].groundTypeID = 1
    if (obstacle === 'bridge') map[1][3].buildingID = 3
    else unit(map, 1, 3, 0, 1)
    map[3][5].groundTypeID = 1
    const game = createGame(map, () => 0)
    assert(target(game, 3, 3)?.to?.column === 4, `${obstacle}: only open unoccupied water is a drowning opportunity`)
  }
})

test('Pusher values collision damage against obstacles, buildings and other player units', () => {
  for (const obstacle of ['mountain', 'building', 'unit'] as const) {
    const map = field()
    unit(map, 3, 3, 3, 1)
    unit(map, 2, 3, 0, 0)
    unit(map, 3, 4, 0, 0)
    if (obstacle === 'mountain') map[3][5].groundTypeID = 4
    if (obstacle === 'building') map[3][5].buildingID = 1
    if (obstacle === 'unit') unit(map, 3, 5, 0, 0)
    const game = createGame(map, () => 0)
    const plan = target(game, 3, 3)
    assert(plan?.to?.column === 4 && plan.outcome?.push?.blocked, `${obstacle}: prefer damaging collision over a harmless push`)
    assert(plan.outcome.effects.length === (obstacle === 'mountain' ? 1 : 2), 'all actual collision victims contribute to the forecast')
  }
})

test('Pusher never announces a building-only attack', () => {
  const map = field()
  map[3][2].buildingID = 1
  unit(map, 3, 3, 3, 1)
  unit(map, 6, 8, 0, 0)
  const game = createGame(map, () => 0)
  assert(target(game, 3, 3)?.status === 'wait', 'a nearby building is not a Pusher target')
})

test('Rifle chooses the real useful hit instead of shooting its allied blocker', () => {
  const map = field()
  unit(map, 3, 3, 1, 1)
  unit(map, 2, 3, 3, 1)
  unit(map, 1, 3, 0, 0)
  unit(map, 3, 6, 0, 0)
  const game = createGame(map, () => 0)
  assert(target(game, 3, 3)?.to?.column === 6, 'intercepted shot must not be scored as damage to the player behind it')
})

test('Grenade selects a mixed cluster using an empty center and full blast damage', () => {
  const map = field()
  unit(map, 5, 2, 2, 1)
  unit(map, 2, 2, 0, 0)
  unit(map, 2, 4, 0, 0)
  map[1][3].buildingID = 1
  unit(map, 5, 5, 0, 0)
  const game = createGame(map, () => 0)
  const plan = target(game, 5, 2)
  assert(plan?.to?.row === 2 && plan.to.column === 3, 'three adjacent blast victims must beat an isolated direct hit')
  assert(plan.outcome?.effects.reduce((sum, { damage }) => sum + damage, 0) === 3, 'empty-center splash must sum three actual health points')
})

test('Grenade maximizes actual health removed rather than victim count or overkill', () => {
  const map = field()
  unit(map, 5, 2, 2, 1)
  unit(map, 2, 2, 0, 0)
  unit(map, 2, 4, 0, 0)
  map[1][3].buildingID = 1
  unit(map, 5, 5, 0, 0)
  map[5][5].buildingID = 1
  const game = createGame(map, () => 0)
  game.map[2][2].unit!.health = 1
  game.map[2][4].unit!.health = 1
  game.map[1][3].buildingHealth = 1
  replan(game)
  const plan = target(game, 5, 2)
  assert(plan?.to?.row === 5 && plan.to.column === 5, 'a stacked unit and building losing four HP must beat three weak victims losing three HP')
})

test('Grenade penalizes friendly fire but accepts it for immediate enemy victory', () => {
  const map = field()
  unit(map, 0, 2, 2, 1)
  unit(map, 2, 2, 0, 0)
  unit(map, 2, 3, 0, 0)
  unit(map, 3, 2, 0, 1)
  unit(map, 3, 3, 0, 1)
  unit(map, 0, 5, 0, 0)
  const game = createGame(map, () => 0)
  assert(target(game, 0, 2)?.to?.column === 5, 'safe damage must beat a similarly useful blast harming an ally')
  const win = field()
  win[0][8].buildingID = 0
  win[3][4].buildingID = 1
  unit(win, 3, 3, 2, 1)
  unit(win, 6, 8, 0, 0)
  const terminal = createGame(win, () => 0)
  terminal.map[3][3].unit!.health = 1
  terminal.map[3][4].buildingHealth = 2
  replan(terminal)
  assert(target(terminal, 3, 3)?.to?.column === 4, 'winning blast must be selected even when it kills the attacker')
  endTurn(terminal)
  Array.from(enemyTurnActions(terminal, () => 0))
  assert(terminal.winner === 1 && terminal.resultReason === 'buildings', 'use actual mission priority when both last enemy and building die')
})

test('later attackers coordinate with an earlier push without changing initiative or live state', () => {
  const map = field()
  unit(map, 2, 2, 0, 1)
  unit(map, 2, 3, 0, 0)
  unit(map, 3, 4, 1, 1)
  unit(map, 6, 8, 0, 0)
  const source = JSON.stringify(map)
  const game = createGame(map, () => 0)
  assert(JSON.stringify(map) === source, 'candidate planning must not mutate the supplied map')
  assert(game.map[2][3].unit?.health === 12 && game.map[2][4].unit === null && !game.secondaryObjective.failed, 'planning must not apply projected effects to live units or objectives')
  const before = JSON.stringify(game)
  const plans = enemyAttackPreviews(game)
  assert(plans[1]?.from.row === 3 && plans[1].to?.row === 2 && plans[1].to.column === 4 && plans[1].outcome?.damage === 3, 'Rifle must aim at the projected pushed position')
  assert(plans.map(({ order }) => order).join(',') === '1,2', 'coordination must keep original initiative')
  assert(JSON.stringify(game) === before, 'ordered forecasts must leave live state unchanged')
  assert(JSON.stringify(enemyAttackPreviews(createGame(map, () => 0))) === JSON.stringify(plans), 'equal inputs must produce identical plans')
  endTurn(game)
  const outcomes = Array.from(enemyTurnActions(game, () => 0)).flatMap((action) => action.kind === 'attack' ? [action.outcome] : [])
  assert(JSON.stringify(outcomes) === JSON.stringify(plans.map(({ outcome }) => outcome)), 'ordered real strikes must match projected effects exactly')
})

test('later attackers avoid a target already eliminated by an earlier shot', () => {
  const map = field()
  unit(map, 1, 2, 1, 1)
  unit(map, 2, 2, 0, 0)
  unit(map, 3, 2, 1, 1)
  unit(map, 3, 4, 0, 0)
  const game = createGame(map, () => 0)
  game.map[2][2].unit!.health = 3
  replan(game)
  assert(target(game, 1, 2)?.to?.row === 2, 'first attacker must secure the weak target')
  assert(target(game, 3, 2)?.to?.column === 4, 'follow-up must not waste a shot on the eliminated player')
})

test('renamed roles retain IDs, stats and accessible descriptions through real game construction', () => {
  const map = field()
  for (const id of [0, 1, 2, 3, 4] as const) unit(map, 6, id, id, 0)
  unit(map, 0, 0, 3, 1)
  const game = createBalancedGame(map, () => 0)
  assert(UNIT_STATS.slice(0, 5).map(({ name }) => name).join(',') === 'Cutter,Rifle,Grenade,Pusher,Medic', 'UI names must map to the original IDs')
  assert([0, 1, 2, 3, 4].map((column) => game.map[6][column].unit?.health).join(',') === '5,7,6,10,4', 'each role must construct with its shared health')
})

function prepareMovement(game: Game, stationary: GameUnit[] = []) {
  for (const intent of game.enemyIntents) intent.offset = null
  endTurn(game)
  for (const unit of stationary) unit.moved = true
  return Array.from(enemyTurnActions(game, () => 0)).filter((action) => action.kind === 'move')
}

test('Pusher pursues player units even with an adjacent intact building', () => {
  const map = field()
  map[3][2].buildingID = 1
  unit(map, 3, 3, 3, 1)
  unit(map, 3, 7, 0, 0)
  const game = createGame(map, () => 0)
  const moves = prepareMovement(game)
  assert(moves[0]?.to.row === 3 && moves[0].to.column === 6, 'Pusher must approach the player rather than stop beside a useless building')
  assert(target(game, 3, 6)?.to?.column === 7, 'new announced target must be the reachable player')
})

test('melee movement sets up drowning and collision attacks instead of a weaker approach', () => {
  for (const id of [0, 3] as const) for (const obstacle of [1, 4] as const) {
    const map = field()
    unit(map, 4, 1, id, 1)
    unit(map, 3, 4, 0, 0)
    unit(map, 6, 8, 0, 0)
    map[3][5].groundTypeID = obstacle
    const game = createGame(map, () => 0)
    const moves = prepareMovement(game)
    assert(moves[0]?.to.row === 3 && moves[0].to.column === 3 && moves[0].path.length === 3, `${id}/${obstacle}: approach from the side that creates the useful push`)
    const outcome = target(game, 3, 3)?.outcome
    assert(outcome?.effects.some(({ cause }) => cause === (obstacle === 1 ? 'water' : 'collision')), 'next announced attack must expose the intended benefit')
  }
})

test('Rifle and Grenade retreat while keeping useful damage in range', () => {
  for (const [id, expectedDistance] of [[1, 4], [2, 3]] as const) {
    const map = field()
    map[0][8].buildingID = 0
    unit(map, 3, 3, id, 1)
    unit(map, 3, 4, 0, 0)
    const game = createGame(map, () => 0)
    const moves = prepareMovement(game)
    const to = moves[0]?.to
    assert(to && Math.abs(to.row - 3) + Math.abs(to.column - 4) === expectedDistance, `${id}: retreat to a useful distant firing position`)
    const plan = target(game, to.row, to.column)
    assert(plan?.outcome?.effects.some(({ team, damage }) => team === 0 && damage === (id === 1 ? 3 : 2)), 'retreat must retain full useful weapon damage')
    assert(moves[0].path.length <= (id === 1 ? 3 : 2), 'retreat must respect role movement')
  }
})

test('out-of-range ranged units advance rather than camping for support', () => {
  for (const id of [1, 2] as const) {
    const map = field()
    unit(map, 6, 0, id, 1)
    unit(map, 0, 8, 0, 0)
    const game = createGame(map, () => 0)
    const moves = prepareMovement(game)
    const to = moves[0]?.to
    assert(to && moves[0].path.length === (id === 1 ? 3 : 2) && to.row + 8 - to.column === (id === 1 ? 11 : 12), 'advance by the role budget along a shortest useful route')
  }
})

test('Cutter uses its longer movement to prepare a stronger melee collision around an obstacle', () => {
  const map = field()
  unit(map, 3, 1, 0, 1)
  unit(map, 3, 3, 0, 0)
  map[3][2].groundTypeID = 4
  const game = createGame(map, () => 0)
  const moves = prepareMovement(game)
  const move = moves[0]
  assert(move && Math.abs(move.to.row - 3) + Math.abs(move.to.column - 3) === 1 && move.path.length === 5 && move.to.row === 3 && move.to.column === 4, 'five steps around mountain prepare a stronger blocked push')
  assert(!move.path.some(({ row, column }) => row === 3 && column === 2), 'approach must not cross the obstacle')
})

test('equivalent melee positions prefer allied Rifle support without blocking its shot', () => {
  const map = field()
  unit(map, 3, 2, 0, 1)
  unit(map, 1, 4, 1, 1)
  unit(map, 3, 4, 0, 0)
  map[3][3].groundTypeID = 4
  map[3][5].groundTypeID = 4
  const game = createGame(map, () => 0)
  const moves = prepareMovement(game, [game.map[1][4].unit!])
  const move = moves[0]
  assert(move?.to.row === 4 && move.to.column === 4, 'lower approach leaves the supporting Rifle line clear; upper approach intercepts it')
  assert(target(game, 1, 4)?.outcome?.effects.some(({ team }) => team === 0), 'supporting Rifle must retain a real useful shot')
})

test('isolated enemies wait deterministically without illegal movement', () => {
  const map = field()
  for (const row of map) for (const cell of row) cell.groundTypeID = 4
  map[3][3].groundTypeID = 2
  map[6][8].groundTypeID = 2
  unit(map, 3, 3, 3, 1)
  unit(map, 6, 8, 0, 0)
  const game = createGame(map, () => 0)
  assert(prepareMovement(game).length === 0 && target(game, 3, 3)?.status === 'wait', 'disconnected units must wait without inventing paths or attacks')
})

test('ranged positioning gives immediate victory priority over a safer non-winning shot', () => {
  for (const [id, row, column, health] of [[1, 1, 7, 3], [2, 2, 8, 2]] as const) {
    const map = field(7, 11)
    map[0][10].buildingID = 0
    map[row][column].buildingID = 1
    unit(map, 3, 3, id, 1)
    unit(map, 3, 4, 0, 0)
    const game = createGame(map, () => 0)
    game.map[row][column].buildingHealth = health
    const moves = prepareMovement(game)
    const to = moves[0]?.to
    assert(to && target(game, to.row, to.column)?.outcome?.effects.some((effect) => effect.target === 'building' && effect.defeated), 'advance toward a winning shot instead of retreating toward ordinary damage')
    endTurn(game)
    Array.from(enemyTurnActions(game, () => 0))
    assert(game.winner === 1 && game.resultReason === 'buildings', 'positioned winning intention must resolve to actual victory')
  }
})

test('ranged retreat respects obstacles while retaining a useful firing path', () => {
  for (const id of [1, 2] as const) {
    const map = field()
    map[0][8].buildingID = 0
    unit(map, 3, 3, id, 1)
    unit(map, 3, 4, 0, 0)
    map[2][3].groundTypeID = 4
    map[4][3].groundTypeID = 4
    const game = createGame(map, () => 0)
    const moves = prepareMovement(game)
    assert(moves[0] && !moves[0].path.some(({ row, column }) => game.map[row][column].groundTypeID === 4), 'retreat must route around blocked neighbors')
    const to = moves[0].to
    assert(target(game, to.row, to.column)?.outcome?.effects.some(({ team }) => team === 0), 'retreat must preserve a real damaging attack')
  }
})

test('planning and movement tolerate irregular map edges', () => {
  const map = field()
  map[1].length = 3
  map[2].length = 4
  unit(map, 4, 1, 2, 1)
  unit(map, 3, 4, 0, 0)
  const game = createGame(map, () => 0)
  for (const move of prepareMovement(game)) {
    assert(move.path.length <= 3 && move.path.every(({ row, column }) => game.map[row]?.[column]?.groundTypeID === 2), 'every step must exist on the irregular board and remain passable')
  }
})

test('Rifle movement supports the next attack sequence instead of a player already forecast to die', () => {
  const map = field(7, 10)
  map[0][9].buildingID = 0
  unit(map, 2, 2, 0, 1)
  unit(map, 2, 3, 0, 0)
  unit(map, 3, 2, 1, 1)
  unit(map, 3, 7, 0, 0)
  const game = createGame(map, () => 0)
  game.map[2][3].unit!.health = 4
  const moves = prepareMovement(game, [game.map[2][2].unit!])
  const to = moves[0]?.to
  assert(to && target(game, to.row, to.column)?.to?.row === 3 && target(game, to.row, to.column)?.to?.column === 7, 'move into range of the surviving player rather than retreat toward a doomed target and announce wait')
})

test('Pusher advances around allies when the shortest route offers no free three-step stopping cell', () => {
  const map = field(7, 10)
  for (const column of [0, 1, 2, 3]) unit(map, 3, column, 3, 1)
  unit(map, 3, 8, 0, 0)
  const game = createGame(map, () => 0)
  const stationary = [1, 2, 3].map((column) => game.map[3][column].unit!)
  const moves = prepareMovement(game, stationary)
  assert(moves[0] && Math.abs(moves[0].to.row - 3) + Math.abs(moves[0].to.column - 8) < 8, 'choose a free advancing stop around the allied line instead of waiting')
  assert(moves[0].path.length <= 4 && game.map[moves[0].to.row][moves[0].to.column].unit?.teamID === 1, 'advance must respect budget and retain unit identity')
})

test('all three enemies keep useful movement when the first prepares a winning next attack', () => {
  const map = field()
  map[0][8].buildingID = 0
  map[1][4].buildingID = 1
  for (const row of [1, 3, 5]) unit(map, row, 1, 0, 1)
  for (const row of [3, 5]) unit(map, row, 4, 0, 0)
  const game = createGame(map, () => 0)
  endTurn(game)
  const moves = Array.from(enemyTurnActions(game, () => 0)).filter(({ kind }) => kind === 'move')
  assert(game.winner === null, 'preparing a winning attack must leave the live match ongoing')
  assert(moves.length === 3, 'each enemy must use its available useful movement instead of relying on predicted victory')
  assert(game.enemyIntents.every(({ offset }) => offset !== null), 'every enemy must retain a useful next attack')
  assert(enemyAttackPreviews(game).length === 3, 'winning forecasts must not hide the other living enemies intentions')
})

function winningSquad() {
  const map = field()
  map[0][8].buildingID = 0
  map[1][2].buildingID = 1
  unit(map, 1, 1, 0, 1)
  for (const row of [3, 5]) {
    unit(map, row, 3, 0, 1)
    unit(map, row, 4, 0, 0)
  }
  return map
}

test('later enemies keep announced attacks after the predicted winning actor is drowned', () => {
  const map = winningSquad()
  unit(map, 0, 1, 0, 0)
  map[2][1].groundTypeID = 1
  const game = createGame(map, () => 0)
  assert(game.enemyIntents.every(({ offset }) => offset !== null), 'a potentially winning ally must not cancel later attack plans')
  assert(moveUnit(game, { row: 0, column: 1 }, { row: 0, column: 1 }), 'validate player movement before drowning')
  assert(attack(game, { row: 0, column: 1 }, { row: 1, column: 1 }), 'player must legally drown the predicted winning actor')
  assert(game.winner === null && game.map[1][1].unit === null, 'other enemies and the final building must keep the match ongoing')
  endTurn(game)
  const attacks = Array.from(enemyTurnActions(game, () => 0)).filter((action) => action.kind === 'attack')
  assert(attacks.length === 2 && attacks.every((action) => action.kind === 'attack' && action.damage === 4), 'both remaining announced strikes must execute useful damage')
})

test('remaining announced attacks continue when a player shields the predicted last-building strike', () => {
  const map = winningSquad()
  unit(map, 0, 2, 0, 0)
  const game = createGame(map, () => 0)
  assert(moveUnit(game, { row: 0, column: 2 }, { row: 1, column: 2 }), 'player must legally occupy and shield the building')
  endTurn(game)
  const attacks = Array.from(enemyTurnActions(game, () => 0)).filter((action) => action.kind === 'attack')
  assert(game.winner === null && game.map[1][2].buildingHealth === 4, 'shielded attack must leave the building and match alive')
  assert(attacks.length === 3 && attacks.every((action) => action.kind === 'attack' && action.damage === 4), 'all living enemies must execute their useful announced strikes')
})

test('actual victory stops the enemy generator before any later strike or movement', () => {
  const game = createGame(winningSquad(), () => 0)
  endTurn(game)
  const sequence = enemyTurnActions(game, () => 0)
  assert(sequence.next().value?.kind === 'attack' && game.winner === 1, 'first actual strike must destroy the final building')
  const ended = JSON.stringify(game)
  assert(sequence.next().done === true && sequence.next().done === true, 'no subsequent enemy action may execute')
  assert(JSON.stringify(game) === ended, 'resuming after actual victory must preserve terminal state exactly')
})

function protectionMap() {
  const map = field()
  unit(map, 3, 2, 3, 1)
  unit(map, 3, 3, 1, 1)
  unit(map, 2, 3, 0, 0)
  unit(map, 6, 8, 0, 0)
  unit(map, 3, 7, 0, 0)
  map[4][3].groundTypeID = 1
  return map
}

test('enemy Pusher saves an ally from a lethal player push and translates the allies later shot', () => {
  const map = protectionMap()
  const source = JSON.stringify(map)
  const game = createGame(map, () => 0)
  const before = JSON.stringify(game)
  const plans = enemyAttackPreviews(game)
  assert(plans[0]?.to?.row === 3 && plans[0].to.column === 3 && plans[0].outcome?.push?.to.column === 4, 'Pusher must announce a safe allied rescue rather than wait')
  assert(plans[0].outcome.damage === 0 && plans[1]?.from.column === 4 && plans[1].to?.row === 3 && plans[1].to.column === 7, 'rescued Rifle must keep a useful shot from its projected displaced position')
  assert(JSON.stringify(game) === before && JSON.stringify(map) === source, 'defensive planning and forecasts must remain pure')
  const ally = game.map[3][3].unit!
  endTurn(game)
  const sequence = enemyTurnActions(game, () => 0)
  const push = sequence.next().value
  assert(push?.kind === 'attack' && JSON.stringify(push.outcome) === JSON.stringify(plans[0].outcome), 'actual rescue must match its forecast')
  assert(game.map[3][4].unit === ally && ally.health === 10 && !ally.moved && !ally.attacked, 'rescue must leave the ally alive with its own actions available')
  const shot = sequence.next().value
  assert(shot?.kind === 'attack' && shot.from.column === 4 && shot.damage === 3, 'Rifle must execute its announced shot after being pushed')
})

test('enemy protective push recognizes safe bridges and refuses water, blockers and lethal fire', () => {
  for (const landing of ['water', 'bridge', 'mountain', 'building', 'unit', 'edge', 'fire']) {
    const game = createGame(protectionMap(), () => 0)
    if (landing === 'water' || landing === 'bridge') game.map[3][4].groundTypeID = 1
    if (landing === 'bridge') game.map[3][4].buildingID = 3
    if (landing === 'mountain') game.map[3][4].groundTypeID = 4
    if (landing === 'building') {
      game.map[3][4].buildingID = 1
      game.map[3][4].buildingHealth = 4
    }
    if (landing === 'unit') game.map[3][4].unit = { unitID: 0, teamID: 1, health: 12, moved: false, attacked: false }
    if (landing === 'edge') game.map[3].length = 4
    if (['mountain', 'building', 'unit', 'edge'].includes(landing)) game.map[3][3].unit!.health = 1
    if (landing === 'fire') {
      game.map[3][4].groundTypeID = 3
      game.map[3][4].fireUntilRound = 4
      game.map[3][3].unit!.health = 2
    }
    replan(game)
    const plan = target(game, 3, 2)
    assert(landing === 'bridge' ? plan?.to?.column === 3 : plan?.status === 'wait', `${landing}: rescue must reject drowning, blocked displacement or lethal burn rather than replace one death with another`)
  }
})

test('enemy Pusher does not shuffle an unthreatened ally and reconsiders when the danger disappears', () => {
  const game = createGame(protectionMap(), () => 0)
  game.map[2][3].unit = null
  replan(game)
  assert(target(game, 3, 2)?.status === 'wait', 'safe ally with no exposure reduction must not be pushed just to spend an action')
})

test('protective scoring respects Rifle interception instead of inventing danger behind a blocker', () => {
  const map = protectionMap()
  map[2][3].unit = null
  unit(map, 3, 6, 1, 0)
  unit(map, 3, 5, 0, 1)
  const game = createGame(map, () => 0)
  assert(target(game, 3, 2)?.status === 'wait', 'a Rifle shot intercepted by another unit must not count as harm to this ally')
})

test('moving outside direct Grenade range is not protection when adjacent splash remains lethal', () => {
  const map = field(7, 11)
  unit(map, 2, 3, 3, 1)
  unit(map, 3, 3, 1, 1)
  unit(map, 4, 4, 3, 1)
  unit(map, 3, 8, 2, 0)
  const game = createGame(map, () => 0)
  game.map[3][3].unit!.health = 1
  replan(game)
  assert(target(game, 2, 3)?.status === 'wait', 'a legal shot at the neighboring enemy still kills the pushed ally through splash')
})

function shieldCorridor(building = false) {
  const map = field()
  for (const cells of map) for (const cell of cells) cell.groundTypeID = 4
  for (let column = 0; column < 8; column++) map[3][column].groundTypeID = 2
  map[2][4].groundTypeID = 2
  unit(map, 2, 4, 3, 1)
  unit(map, 3, 0, 1, 0)
  if (building) map[3][6].buildingID = 1
  else unit(map, 3, 6, 0, 1)
  const game = createGame(map, () => 0)
  if (building) {
    game.mission.objective = 'destroy-building'
    game.mission.targetBuilding = { row: 3, column: 6 }
    game.mission.targetBuildingMaxHealth = 4
  }
  return game
}

function defensiveTurn(game: Game) {
  assert(endTurn(game), 'fixture must enter the enemy turn')
  const ally = game.map[3][6].unit
  if (ally) ally.moved = true
  return Array.from(enemyTurnActions(game, () => 0))
}

test('enemy Pusher moves and plants to intercept a real Rifle threat to its own ally', () => {
  const game = shieldCorridor()
  const pusher = game.map[2][4].unit!
  const actions = defensiveTurn(game)
  const move = actions.find(action => action.kind === 'move' && action.from.row === 2 && action.from.column === 4)
  assert(move?.kind === 'move' && move.to.row === 3 && move.to.column > 0 && move.to.column < 6, 'Pusher must enter the threatened line before planting')
  assert(actions.some(action => action.kind === 'shield'), 'interception must plant the shield instead of merely offering an unprotected blocker')
  assert(pusher.attacked, 'planting must spend the available action')
  assert(moveUnit(game, { row: 3, column: 0 }, { row: 3, column: 0 }), 'Rifle may stay and shoot')
  assert(attack(game, { row: 3, column: 0 }, { row: 3, column: 6 }), 'Rifle keeps its legal shot along the corridor')
  assert(game.map[3][6].unit?.health === 12 && pusher.health === 12, 'shield must protect the ally and absorb the intercepted damage')
})

test('enemy Pusher protects its objective building using the same real interception', () => {
  const game = shieldCorridor(true)
  assert(defensiveTurn(game).some(action => action.kind === 'shield'), 'enemy objective building deserves interception')
  assert(moveUnit(game, { row: 3, column: 0 }, { row: 3, column: 0 }), 'Rifle may stay')
  assert(attack(game, { row: 3, column: 0 }, { row: 3, column: 6 }), 'shot remains legal')
  assert(game.map[3][6].buildingHealth === 4 && game.winner === null, 'enemy objective must survive the intercepted shot')
})

test('enemy Pusher saves its action for more valuable protection than an announced ordinary push', () => {
  const game = shieldCorridor()
  game.map[2][3].groundTypeID = 2
  game.map[2][3].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  // Keep a stale ordinary intent to verify that live previews reserve the defensive action too.
  const pusher = game.map[2][4].unit!
  game.enemyIntents[0].offset = { row: 0, column: -1 }
  assert(attackForecast({ ...game, turn: 1 }, { row: 2, column: 4 }, { row: 2, column: 3 })?.damage === 1, 'fixture must offer a real ordinary collision attack')
  const before = JSON.stringify(game)
  assert(target(game, 2, 4)?.status === 'wait', 'preview must reserve the action rather than promise a push the AI will defer')
  assert(JSON.stringify(game) === before, 'defensive preview must not spend stock or change live turn state')
  const actions = defensiveTurn(game)
  assert(actions.some(action => action.kind === 'shield'), 'more valuable protection must reserve the action before announced strikes execute')
  assert(game.map[2][3].unit?.health === 12 && pusher.attacked, 'Pusher must spend its action once on protection, leaving the ordinary target unharmed')
})

test('ordinary announced push returns when its defensive subject disappears', () => {
  const game = shieldCorridor()
  game.map[2][3].groundTypeID = 2
  game.map[2][3].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  game.enemyIntents[0].offset = { row: 0, column: -1 }
  assert(target(game, 2, 4)?.status === 'wait', 'threatened ally initially reserves the defensive action')
  game.map[3][6].unit = null
  assert(target(game, 2, 4)?.outcome?.damage === 1, 'removing the defensive benefit must restore the ordinary collision forecast')
  assert(defensiveTurn(game).some(action => action.kind === 'attack' && action.from.row === 2 && action.from.column === 4 && action.damage === 1), 'restored ordinary forecast must execute instead of planting')
})

test('enemy Pusher uses ordinary movement when player movement can bypass the proposed shield', () => {
  const game = shieldCorridor()
  for (const cells of game.map) for (const cell of cells) cell.groundTypeID = 2
  game.map[3][4].unit = game.map[3][0].unit
  game.map[3][0].unit = null
  assert(!defensiveTurn(game).some(action => action.kind === 'shield'), 'an open flank leaves the ally threatened and does not justify spending a shield')
})

test('enemy Pusher does not spend a shield on an unthreatened ally or player-owned building', () => {
  for (const playerBuilding of [false, true]) {
    const game = shieldCorridor(playerBuilding)
    if (playerBuilding) delete game.mission.objective
    else {
      game.map[3][2].groundTypeID = 4
      game.map[3][1].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
    }
    assert(!defensiveTurn(game).some(action => action.kind === 'shield'), 'only real reduced exposure for the enemy side justifies planting')
  }
})

test('enemy Pusher keeps a legal drowning strike ahead of defensive planting', () => {
  const game = shieldCorridor()
  game.map[1][4].groundTypeID = 2
  game.map[1][4].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  game.map[0][4].groundTypeID = 1
  replan(game)
  const actions = defensiveTurn(game)
  assert(actions.some(action => action.kind === 'attack' && action.outcome.effects.some(effect => effect.team === 0 && effect.cause === 'water')), 'announced drowning must execute before defensive movement')
  assert(!actions.some(action => action.kind === 'shield'), 'drowning spends the action and prevents planting')
})

test('enemy Pusher takes immediate victory before protecting a threatened ally', () => {
  const game = shieldCorridor()
  game.map[2][0].groundTypeID = 2
  game.map[2][0].unit = game.map[2][4].unit
  game.map[2][4].unit = null
  game.map[3][0].unit!.health = 1
  replan(game)
  const actions = defensiveTurn(game)
  assert(game.winner === 1 && game.resultReason === 'elimination', 'winning collision must finish the mission immediately')
  assert(actions.length === 1 && actions[0]?.kind === 'attack', 'actual victory must stop movement and defensive planting')
})

test('enemy Pusher waits a full enemy turn between shields and falls back when exhausted', () => {
  for (const unavailable of ['cooldown', 'exhausted'] as const) {
    const game = shieldCorridor()
    const pusher = game.map[2][4].unit!
    game.playerTurn = 2
    game.completedRounds = 1
    if (unavailable === 'cooldown') pusher.lastShieldRound = 1
    else pusher.shieldCharges = 0
    const actions = defensiveTurn(game)
    assert(!actions.some(action => action.kind === 'shield'), `${unavailable}: shield must remain down`)
    assert(actions.some(action => action.kind === 'move'), `${unavailable}: ordinary movement remains available`)
  }
  const ready = shieldCorridor()
  ready.playerTurn = 3
  ready.completedRounds = 2
  ready.map[2][4].unit!.lastShieldRound = 1
  assert(defensiveTurn(ready).some(action => action.kind === 'shield'), 'shield may reactivate after one complete enemy turn without planting')
})

if (failures) throw new Error(`${failures} enemy AI test(s) failed`)
