import * as engine from './game.js'
import type { Game, GameUnit, Position } from './game.js'
import { createExampleMap, type Cell } from './map.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) }
  catch (error) { failures++; console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`) }
}
type DeploymentGame = Game & { pendingDeployment: GameUnit[] }
const deployment = engine as unknown as {
  createGame: (map: Cell[][], random: () => number, deployment: boolean) => DeploymentGame
  deployUnit: (game: Game, from: Position | null, to: Position) => boolean
  canStartBattle?: (game: Game) => boolean
}
const p = (row: number, column: number): Position => ({ row, column })
function field(): Cell[][] {
  const map: Cell[][] = Array.from({ length: 6 }, () => Array.from({ length: 12 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][2].unit = { unitID: 3, teamID: 0 }
  map[1][0].unit = { unitID: 1, teamID: 0 }
  map[2][0].unit = { unitID: 0, teamID: 0 }
  map[2][1].unit = { unitID: 1, teamID: 0 }
  map[4][11].unit = { unitID: 1, teamID: 1 }
  map[5][2].buildingID = 2
  return map
}
function setup(map = field()) {
  const game = deployment.createGame(map, () => 0, true)
  assert(Array.isArray(game.pendingDeployment), 'deployment must expose the army waiting to be placed')
  return game
}

test('deployment reserves the whole army in roster order without mutating source or declaring defeat', () => {
  const map = field(), before = JSON.stringify(map)
  const game = setup(map)
  assert(JSON.stringify(map) === before, 'source map stays unchanged')
  assert(!game.map.flat().some(cell => cell.unit?.teamID === 0), 'no ally is placed automatically')
  assert(game.pendingDeployment.map(unit => unit.unitID).join(',') === '0,1,1,3', 'roster order and duplicate types are preserved')
  assert(game.pendingDeployment.map(unit => unit.health).join(',') === '5,7,7,10', 'reserve retains full health')
  assert(game.winner === null && game.phase === 'deployment' && game.turn === 0, 'pending allies are alive and combat has not begun')
  const ordinary = engine.createGame(map, () => 0)
  assert(ordinary.phase === 'battle' && ordinary.map[2][0].unit?.health === 5, 'ordinary combat fixtures remain compatible')
})

test('example deployment includes Medic after all four original roles and places the complete five-unit squad', () => {
  const game = setup(createExampleMap())
  const units = game.pendingDeployment.slice()
  assert(units.map(unit => unit.unitID).join(',') === '0,1,2,3,4', 'full roster retains original roles and includes Medic')
  assert(units[4].health === 4 && units[4].darts === 3, 'reserved Medic retains full health and ammunition')
  for (let row = 2; row < 7; row++) {
    assert(!engine.startBattle(game), 'all five units must be placed before confirmation')
    assert(deployment.deployUnit(game, null, p(row, 0)), 'each roster member deploys on traversable ground')
  }
  assert(game.pendingDeployment.length === 0 && game.map.flat().filter(cell => cell.unit?.teamID === 0).length === 5, 'complete five-unit roster leaves reserve exactly once')
  assert(game.map[6][0].unit === units[4] && units[4].darts === 3 && !units[4].moved && !units[4].attacked, 'Medic placement preserves identity, ammunition and actions')
  assert(engine.startBattle(game), 'complete five-unit squad can confirm deployment')
})

test('each free placement consumes one pending unit and completion still waits for explicit confirmation', () => {
  const game = setup(), units = game.pendingDeployment.slice()
  assert(deployment.canStartBattle, 'confirmation readiness is shared by engine and interface')
  for (let index = 0; index < 4; index++) {
    assert(!engine.startBattle(game) && !deployment.canStartBattle(game), 'incomplete placement cannot start')
    assert(deployment.deployUnit(game, null, p(index, 0)), 'next pending unit places on free valid cell')
    assert(game.map[index][0].unit === units[index] && game.pendingDeployment.length === 3 - index, 'correct unit leaves reserve exactly once')
  }
  assert(game.phase === 'deployment' && game.turn === 0 && game.playerTurn === 1 && !game.completedRounds, 'last placement does not start or spend a turn')
  assert(deployment.canStartBattle(game), 'complete placement is ready')
  assert(deployment.deployUnit(game, p(0, 0), p(0, 1)), 'complete army stays editable')
  assert(engine.startBattle(game) && !engine.startBattle(game), 'confirmation starts exactly once')
  assert(game.map[0][1].unit === units[0] && Number(game.turn) === 1 && String(game.phase) === 'opening', 'opening uses confirmed layout and existing enemy-first rules')
})

test('pending exchanges put the displaced ally next without changing count or unit identity', () => {
  const game = setup(), [cutter, rifle] = game.pendingDeployment
  assert(deployment.deployUnit(game, null, p(0, 0)), 'deploy first ally')
  const count = game.pendingDeployment.length
  for (let index = 0; index < 4; index++) assert(deployment.deployUnit(game, null, p(0, 0)), 'exchange pending and deployed ally repeatedly')
  assert(game.pendingDeployment.length === count && game.map[0][0].unit === cutter && game.pendingDeployment[0] === rifle, 'even exchanges restore identities and retain pending count')
  assert(deployment.deployUnit(game, null, p(0, 0)), 'odd exchange')
  assert(game.map[0][0].unit === rifle && game.pendingDeployment[0] === cutter, 'displaced ally is next to place')
  const all = [...game.pendingDeployment, ...game.map.flatMap(row => row.flatMap(cell => cell.unit?.teamID === 0 ? [cell.unit] : []))]
  assert(all.length === 4 && new Set(all).size === 4 && all.filter(unit => unit.unitID === 1).length === 2, 'all identities including duplicate types survive')
})

test('deployed allies can swap and reposition repeatedly without spending health or combat actions', () => {
  const game = setup(), units = game.pendingDeployment.slice()
  for (let row = 0; row < 4; row++) assert(deployment.deployUnit(game, null, p(row, 0)), 'complete army')
  assert(deployment.deployUnit(game, p(0, 0), p(1, 0)), 'swap deployed allies')
  assert(game.map[0][0].unit === units[1] && game.map[1][0].unit === units[0], 'both swap destinations contain correct original objects')
  game.map[0][1].fireUntilRound = 3
  assert(deployment.deployUnit(game, p(1, 0), p(0, 1)), 'reposition on burning ground without combat contact')
  assert(units.every(unit => !unit.moved && !unit.attacked && unit.burnUntilRound === undefined), 'all actions and burn state remain unspent')
  assert(units.map(unit => unit.health).join(',') === '5,7,7,10' && !game.movementHistory.length && !game.completedRounds, 'no health, undo history or round cost')
  assert(!engine.moveUnit(game, p(0, 1), p(1, 1)) && !engine.attack(game, p(0, 1), p(1, 0)) && !engine.endTurn(game), 'combat APIs stay locked')
  assert(!engine.canUndoMovement(game) && engine.undoLastMovement(game) === null && !Array.from(engine.enemyTurnActions(game)).length, 'undo and enemy actions stay locked')
})

test('invalid placement is atomic while bridges and existing protected building rules remain valid', () => {
  const map = field()
  map[0][0].groundTypeID = 4
  map[0][1].groundTypeID = 1
  map[1][1].groundTypeID = 1
  map[1][1].buildingID = 3
  map[1][2].unit = { unitID: 0, teamID: 1 }
  const game = setup(map)
  for (const destination of [p(0, 0), p(0, 1), p(1, 2), p(0, 3), p(-1, 0), p(99, 0)]) {
    const before = JSON.stringify(game)
    assert(!deployment.deployUnit(game, null, destination), 'reject invalid destination')
    assert(JSON.stringify(game) === before, 'rejection preserves reserve, positions and forecasts')
  }
  assert(deployment.deployUnit(game, null, p(1, 1)), 'bridge allows placement')
  assert(deployment.deployUnit(game, null, p(5, 2)), 'existing allied building occupation remains allowed')
  const before = JSON.stringify(game)
  assert(!deployment.deployUnit(game, p(1, 2), p(2, 2)) && !deployment.deployUnit(game, p(-1, 0), p(2, 2)), 'enemies and invalid sources cannot deploy')
  assert(JSON.stringify(game) === before, 'invalid sources preserve game')
})

test('swap rejects an invalid reverse destination and confirmation rejects an out-of-zone ally', () => {
  const game = setup()
  for (let row = 0; row < 4; row++) assert(deployment.deployUnit(game, null, p(row, 0)), 'complete army')
  game.map[0][3].unit = game.map[0][0].unit
  game.map[0][0].unit = null
  const before = JSON.stringify(game)
  assert(!deployment.deployUnit(game, p(0, 3), p(1, 0)), 'swapping must not send target outside deployment zone')
  assert(!engine.startBattle(game) && JSON.stringify(game) === before, 'invalid swap and confirmation are atomic')
})

test('terrain islands reject placement until a bridge reconnects them', () => {
  for (const terrain of [1, 4] as const) {
    const map = field()
    map[0][1].groundTypeID = terrain
    map[1][0].groundTypeID = terrain
    const game = setup(map), before = JSON.stringify(game)
    assert(!engine.deploymentCells(game).some(({ row, column }) => row === 0 && column === 0), 'isolated ground must not be offered')
    assert(!deployment.deployUnit(game, null, p(0, 0)) && JSON.stringify(game) === before, 'isolated placement is rejected atomically')
    game.map[0][1].groundTypeID = 1
    game.map[0][1].buildingID = 3
    assert(deployment.deployUnit(game, null, p(0, 0)), 'a real bridge reconnects the island')
  }
})

test('a pocket extending beyond deployment is still isolated from the main combat area', () => {
  const map = field()
  map[0][1].groundTypeID = 1
  for (const [row, column] of [[1, 2], [1, 3], [0, 4]]) map[row][column].groundTypeID = 4
  const game = setup(map)
  assert(!engine.deploymentCells(game).some(({ row, column }) => row === 0 && column === 2), 'crossing the deployment boundary is not enough to make a pocket valid')
  assert(deployment.deployUnit(game, null, p(1, 1)), 'connected ground remains available')
  const before = JSON.stringify(game)
  assert(!deployment.deployUnit(game, p(1, 1), p(0, 2)) && JSON.stringify(game) === before, 'repositioning cannot enter an isolated pocket')
})

test('forest and bridge deployment ignores temporary occupation along the terrain route', () => {
  const map = field()
  for (const cells of map) cells[2].groundTypeID = 4
  map[3][2].groundTypeID = 1
  map[3][2].buildingID = 3
  map[1][1].groundTypeID = 3
  map[3][3].unit = { unitID: 0, teamID: 1 }
  map[4][1].unit = { unitID: 0, teamID: 1 }
  const game = setup(map)
  assert(deployment.deployUnit(game, null, p(1, 1)), 'forest remains valid even when an enemy temporarily occupies the sole bridge exit')
  assert(deployment.deployUnit(game, p(1, 1), p(3, 2)), 'connected bridge supports free repositioning')
  assert(!deployment.deployUnit(game, null, p(4, 1)), 'enemy-occupied destinations remain forbidden')
  assert(!deployment.deployUnit(game, null, p(0, 2)), 'mountains remain forbidden')
})

test('confirmation rejects an isolated deployed ally without changing state', () => {
  const game = setup()
  for (const row of [0, 2, 3, 4]) assert(deployment.deployUnit(game, null, p(row, 0)), 'complete army')
  game.map[0][1].groundTypeID = 1
  game.map[1][0].groundTypeID = 4
  const before = JSON.stringify(game)
  assert(!engine.canStartBattle(game) && !engine.startBattle(game), 'all deployed allies need terrain routes to combat')
  assert(JSON.stringify(game) === before, 'invalid confirmation must be read-only')
})

test('new games reset the reserve and do not share unit objects or placement state', () => {
  const map = field(), first = setup(map), original = first.pendingDeployment[0]
  deployment.deployUnit(first, null, p(0, 0))
  original.health = 1
  const fresh = setup(map)
  assert(fresh.pendingDeployment.length === 4 && fresh.pendingDeployment[0].health === 5, 'fresh full roster')
  assert(fresh.pendingDeployment[0] !== original && !fresh.map[0][0].unit && !engine.startBattle(fresh), 'fresh unit objects, empty board and blocked confirmation')
})

if (failures) throw new Error(`${failures} deployment checks failed`)
