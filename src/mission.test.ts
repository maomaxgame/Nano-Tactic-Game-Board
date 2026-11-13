import * as engine from './game.js'
import { createGame as createBalancedGame } from './game.js'
import type { Game } from './game.js'
import type { Cell } from './map.js'

// These combat scenarios use authored health to isolate their original damage assertions.
function createGame(...args: Parameters<typeof createBalancedGame>): ReturnType<typeof createBalancedGame> {
  const game = createBalancedGame(...args)
  for (const row of game.map) for (const cell of row) {
    if (cell.unit) cell.unit.health = [12, 10, 8, 12, 4][cell.unit.unitID]
  }
  return game
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) } catch (error) { failures++; console.error(`✗ ${name}: ${String(error)}`) }
}
type MissionGame = Game
const create = createGame
const run = engine.runEnemyTurn
const actions = engine.enemyTurnActions
const p = (row: number, column: number) => ({ row, column })
function field(survival = true): Cell[][] {
  const map: Cell[][] = Array.from({ length: 6 }, () => Array.from({ length: 9 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][8].buildingID = survival ? 2 : 1
  map[5][0].unit = { unitID: 0, teamID: 0 }
  map[5][8].unit = { unitID: 3, teamID: 1 }
  map[4][8].groundTypeID = 4
  map[5][7].groundTypeID = 4
  return map
}
function tick(game: MissionGame, random = () => 0) {
  assert(engine.endTurn(game), 'active player must be able to end turn')
  run(game, random)
}
function until(game: MissionGame, turn: number, random = () => 0) {
  while (game.playerTurn < turn && game.winner === null) tick(game, random)
  assert(game.playerTurn === turn && game.winner === null, `must reach playable turn ${turn}`)
}
const enemyCount = (game: Game) => game.map.flat().filter((cell) => cell.unit?.teamID === 1).length

test('mission type comes from fortress and survival limit is fixed at inclusive 10 and 25', () => {
  for (const [roll, limit] of [[0, 10], [.999999, 25]]) {
    const game = create(field(), () => roll)
    assert(game.mission?.kind === 'survival' && game.mission.turnLimit === limit, 'fortress must configure bounded survival')
    tick(game, () => 1 - roll)
    assert(game.mission.turnLimit === limit, 'duration cannot reroll on turn changes')
  }
  assert(create(field(false)).mission?.kind === 'elimination', 'house-only map must configure elimination')
})

test('elimination remains playable past turn 25 without waves, then wins on final enemy', () => {
  const game = create(field(false), () => 0)
  until(game, 30)
  assert(game.completedRounds === 29 && enemyCount(game) === 1, 'unlimited match must neither end nor add enemies')
  assert(game.mission.nextWaveTurn === null && game.mission.spawns.length === 0 && game.waveReport.length === 0, 'elimination must never schedule or announce reinforcements')
  game.map[5][8].unit = null
  game.map[5][1].unit = { unitID: 0, teamID: 1, health: 4, moved: false, attacked: false }
  assert(engine.moveUnit(game, p(5, 0), p(5, 0)), 'validate movement before final shot')
  assert(engine.attack(game, p(5, 0), p(5, 1)) && game.winner === 0, 'last enemy destruction must grant elimination victory')
})

test('survival wins on final enemy kill and cancels an already announced wave', () => {
  const game = create(field(), () => 0)
  until(game, 3, () => .999999)
  assert(Number(game.mission.spawns.length) === 3, 'wave must already be announced before final kill')
  game.map[5][8].unit = null
  game.map[5][1].unit = { unitID: 0, teamID: 1, health: 4, moved: false, attacked: false }
  assert(engine.moveUnit(game, p(5, 0), p(5, 0)), 'validate movement before final shot')
  assert(engine.attack(game, p(5, 0), p(5, 1)) && game.winner === 0 && game.resultReason === 'elimination', 'destroying currently present enemies wins survival immediately')
  assert(game.mission.spawns.length === 0 && game.mission.nextWaveTurn === null, 'victory must cancel all scheduled/announced reinforcements')
  assert(!engine.endTurn(game), 'terminal victory cannot allow a reinforcement turn')
})

test('building-free elimination remains playable and preserves squad-loss defeat', () => {
  const map = field(false)
  map[0][8].buildingID = 0
  map[5][8].unit = null
  map[5][1].unit = { unitID: 0, teamID: 1 }
  const game = create(map)
  assert(game.winner === null, 'elimination needs no artificial building objective')
  game.map[5][0].unit!.health = 4
  tick(game)
  assert(game.winner === 1 && game.resultReason === 'elimination', 'last friendly death must defeat building-free elimination')
})

test('survival with enemies remaining wins only after complete final turn at 10 and 25', () => {
  for (const [roll, limit] of [[0, 10], [.999999, 25]]) {
    const map = field()
    for (const row of map) for (const cell of row) if (!cell.unit && cell.buildingID === 0) cell.groundTypeID = 4
    const game = create(map, () => roll)
    until(game, limit)
    assert(game.completedRounds === limit - 1 && game.winner === null, 'living enemies must preserve timed survival')
    engine.endTurn(game)
    assert(game.winner === null, 'end-turn click alone cannot grant victory')
    run(game)
    assert(game.winner === 0 && game.completedRounds === limit && game.playerTurn === limit, 'victory must follow final complete enemy phase')
    assert(game.mission.spawns.length === 0 && game.mission.nextWaveTurn === null, 'terminal mission must clear schedule')
    const before = JSON.stringify(game)
    run(game)
    assert(!engine.endTurn(game) && JSON.stringify(game) === before, 'terminal calls cannot spawn or advance')
  }
})

test('final-turn enemy repositioning resolves before victory and final damage defeats first', () => {
  const map = field()
  map[5][8].unit = null
  map[4][5].unit = { unitID: 0, teamID: 1 }
  const moving = create(map, () => 0)
  moving.playerTurn = 10
  moving.completedRounds = 9
  engine.endTurn(moving)
  const sequence = actions(moving)
  assert(sequence.next().value?.kind === 'move' && moving.winner === null, 'final reposition must be observable before victory')
  Array.from(sequence)
  assert(moving.winner === 0, 'survival wins after movement completes')
  const doomed = field()
  doomed[5][8].unit = null
  doomed[0][7].unit = { unitID: 0, teamID: 1 }
  const loss = create(doomed, () => 0)
  loss.playerTurn = 10
  loss.completedRounds = 9
  tick(loss)
  assert(loss.winner === 1 && loss.resultReason === 'buildings', 'last-turn building destruction must beat victory')
  const squadMap = field()
  squadMap[5][8].unit = null
  squadMap[5][1].unit = { unitID: 0, teamID: 1 }
  const squadLoss = create(squadMap, () => 0)
  squadLoss.map[5][0].unit!.health = 4
  squadLoss.playerTurn = 10
  squadLoss.completedRounds = 9
  tick(squadLoss)
  assert(squadLoss.winner === 1 && squadLoss.resultReason === 'elimination', 'last-turn squad destruction must also beat survival victory')
})

test('all 3/5/7 intervals stay fixed and warning precedes arrival by a whole player turn', () => {
  for (const [roll, arrival] of [[0, 4], [.5, 6], [.999999, 8]]) {
    let first = true
    const game = create(field(), () => { if (first) { first = false; return .999999 }; return roll })
    assert(game.mission?.nextWaveTurn === arrival, 'first interval measured from initial turn')
    until(game, arrival - 1, () => roll)
    const warning = JSON.stringify(game.mission.spawns)
    const warningCount = game.mission.spawns.length
    const beforeCount = enemyCount(game)
    assert(game.mission.spawns.length >= 1 && game.mission.spawns.length <= 3, 'preceding playable turn must expose warning')
    assert(engine.endTurn(game) && JSON.stringify(game.mission.spawns) === warning, 'ending player turn must retain same announced cells/types')
    run(game, () => roll)
    assert(game.playerTurn === arrival && enemyCount(game) === beforeCount + warningCount, 'arrival only at next player turn')
    assert(game.mission.spawns.length === 0 && game.mission.nextWaveTurn === arrival * 2 - 1, 'schedule next interval from appearance turn')
  }
})

test('wave sizes 1/2/3 use distinct legal cells and immutable announced types', () => {
  for (const [roll, count] of [[0, 1], [.5, 2], [.999999, 3]]) {
    const game = create(field(), () => 0)
    until(game, 3, () => roll)
    assert(game.mission.spawns.length === count, 'roll must allow each inclusive wave size')
    const announced = structuredClone(game.mission.spawns)
    assert(new Set(announced.map(({ position }) => JSON.stringify(position))).size === count, 'no duplicate spawn cells')
    for (const { position: { row, column } } of announced) {
      const cell = game.map[row][column]
      assert(cell.unit === null && cell.buildingHealth === null && cell.groundTypeID !== 4 && (cell.groundTypeID !== 1 || cell.buildingID === 3), 'spawns must be empty and compatible')
    }
    tick(game, () => 1 - roll)
    for (const { position, unitID } of announced) assert(game.map[position.row][position.column].unit?.unitID === unitID, 'arrival may not reroll type/location')
  }
})

test('reinforcement selection preserves every old role and deploys Medic with fresh darts', () => {
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    const game = create(field(), () => 0)
    until(game, 3, () => (unitID + .1) / 5)
    const announced = structuredClone(game.mission.spawns)
    assert(announced.length > 0 && announced.every(spawn => spawn.unitID === unitID), `role ${unitID}: available in announced reinforcements`)
    tick(game, () => 0)
    for (const { position: { row, column } } of announced) {
      const unit = game.map[row][column].unit
      assert(unit?.unitID === unitID, `role ${unitID}: announced reinforcement arrives unchanged`)
      if (unitID === 4) assert(unit.health === 4 && unit.darts === 3, 'reinforced Medic starts with full HP and three darts')
    }
  }
})

test('announcement reduces to available cells and skips empty waves without losing schedule', () => {
  for (const capacity of [0, 1]) {
    const map = field()
    for (const row of map) for (const cell of row) if (!cell.unit && cell.buildingID === 0) cell.groundTypeID = 4
    if (capacity) map[2][3].groundTypeID = 3
    const game = create(map, () => 0)
    until(game, 3, () => .999999)
    assert(game.mission.spawns.length === capacity, 'warning must match actual capacity including no valid cells')
    tick(game, () => 0)
    assert(game.mission.nextWaveTurn === 7 && game.mission.spawns.length === 0, 'even empty wave must advance to next fixed date')
  }
})

test('blocking cancels only occupied spawn, applies damage once, and departure allows arrival', () => {
  for (const scenario of ['block', 'lethal', 'depart', 'enemy', 'terrain']) {
    const game = create(field(), () => 0)
    until(game, 3, () => .999999)
    if (scenario === 'block') game.secondaryObjective.id = 'perfect-units'
    const [first, ...rest] = structuredClone(game.mission.spawns)
    const target = game.map[first.position.row][first.position.column]
    const blocker = game.map[5][0].unit!
    if (scenario === 'terrain') target.groundTypeID = 4
    else if (scenario === 'enemy') target.unit = { ...blocker, teamID: 1 }
    else {
      game.map[5][0].unit = null
      target.unit = blocker
      if (scenario === 'lethal') { blocker.health = 1; game.map[4][0].unit = { ...blocker, health: 12 } }
      if (scenario === 'depart') {
        game.map[5][0].unit = blocker
        target.unit = null
      }
    }
    const health = blocker.health
    engine.endTurn(game)
    assert(blocker.health === health, 'ending the player turn must not apply spawn damage before the reinforcement action')
    const events = Array.from(actions(game, () => 0))
    const blocks = events.filter((event) => (event.kind as string) === 'spawn-block')
    assert(blocks.length === (scenario === 'block' || scenario === 'lethal' ? 1 : 0), 'only a player-blocked spawn must yield one damage animation action')
    assert(game.winner === null && game.mission.spawns.length === 0, 'wave resolved and markers removed')
    for (const { position } of rest) assert(game.map[position.row][position.column].unit?.teamID === 1, 'other members must still arrive')
    assert(scenario === 'depart' ? target.unit?.teamID === 1 : scenario === 'lethal' || scenario === 'terrain' ? target.unit === null : target.unit?.teamID === (scenario === 'enemy' ? 1 : 0), 'blocked enemy must never move, postpone or replace occupant')
    if (scenario === 'block') {
      assert(blocker.health === 11, 'blocking costs exactly 1 HP')
      assert(game.waveReport.some(message => message.includes('1 dégâts') && message.includes('11 PV restants')), 'reinforcement history must preserve actual damage and remaining health in French PV')
    }
    if (scenario === 'depart') assert(blocker.health === 12, 'departed blocker must take no damage')
    if (scenario === 'enemy') assert(target.unit?.health === 12, 'enemy obstruction takes no blocking damage')
    assert(game.secondaryObjective.failed === (scenario === 'block' || scenario === 'lethal'), 'blocking injury must fail Perfect units, lethal blocking must fail no-unit-loss')
    assert(game.waveReport.length === 3, 'each arrival or cancellation needs report')
    const snapshot = JSON.stringify(game)
    run(game)
    assert(JSON.stringify(game) === snapshot, 'retry must not repeat blocking damage')
  }
})

test('lethal last-unit blocking clears announcements and prevents later arrivals', () => {
  const game = create(field(), () => 0)
  until(game, 3, () => .999999)
  const first = game.mission.spawns[0].position
  const blocker = game.map[5][0].unit!
  game.map[5][0].unit = null
  game.map[first.row][first.column].unit = blocker
  blocker.health = 1
  const count = enemyCount(game)
  tick(game)
  assert(game.winner === 1 && game.mission.spawns.length === 0 && game.mission.nextWaveTurn === null, 'defeat clears all pending reinforcement state')
  assert(enemyCount(game) === count, 'no remaining wave member may appear after defeat')
})

test('combat defeat cancels pending wave before any arrival even when final enemy dies', () => {
  const game = create(field(), () => 0)
  until(game, 3, () => .999999)
  game.map[5][0].unit = null
  game.map[5][8].unit = null
  game.map[0][6].unit = { unitID: 0, teamID: 0, health: 12, moved: false, attacked: false }
  game.map[0][7].unit = { unitID: 0, teamID: 1, health: 5, moved: false, attacked: false }
  game.map[0][8].buildingHealth = 1
  const count = enemyCount(game)
  assert(engine.moveUnit(game, p(0, 6), p(0, 6)), 'validate movement before collateral shot')
  engine.attack(game, p(0, 6), p(0, 7))
  assert(game.winner === 1 && game.resultReason === 'buildings', 'collateral destruction of final protected building must lose')
  assert(game.mission.spawns.length === 0 && game.mission.nextWaveTurn === null, 'combat result clears announcement')
  run(game)
  assert(count === 1 && enemyCount(game) === 0, 'killing final enemy cannot override building defeat or spawn reinforcements')
})

test('last possible wave occurs on final playable turn and never schedules a later one', () => {
  const game = create(field(), () => 0)
  for (const turn of [3, 6, 9]) {
    until(game, turn)
    assert(game.mission.spawns.length === 1, 'every last-turn-minus-one warning must remain playable')
    // Isolate scheduling from combat: block the planned cell with impassable terrain.
    const { row, column } = game.mission.spawns[0].position
    game.map[row][column].groundTypeID = 4
    tick(game)
  }
  assert(game.playerTurn === 10 && game.winner === null && game.mission.nextWaveTurn === null, 'final-turn arrival cannot plan beyond limit')
  tick(game)
  assert(game.winner === 0 && game.mission.spawns.length === 0, 'last full turn grants survival victory without late spawns')
})

if (failures) throw new Error(`${failures} mission checks failed`)
