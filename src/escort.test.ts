import { attackOutcome as awaitAttack, createGame, endTurn, enemyAttackPreviews, enemyTurnActions, escortMovementPreview, moveUnit, talkToEscort, unitMaxHealth, type Game, type GameUnit, type Position, UNIT_STATS } from './game.js'
import { createScenario, type Cell, type UnitID, type TeamID } from './map.js'
import type { Difficulty } from './objectives.js'
import { missionCountdowns, missionObjective } from './interaction.js'
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) } catch (error) { failures++; console.error(`✗ ${name}: ${String(error)}`) }
}
const assert = {
  ok(value: unknown, message = 'expected truthy') { if (!value) throw new Error(message) },
  equal(actual: unknown, expected: unknown, message = '') { if (actual !== expected) throw new Error(`${message} expected ${String(expected)}, got ${String(actual)}`) },
  deepEqual(actual: unknown, expected: unknown) { if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`) },
}

const p = (row: number, column: number) => ({ row, column })
function game(difficulty: Difficulty = 1, random = () => 0): Game {
  const map: Cell[][] = Array.from({ length: 8 }, () => Array.from({ length: 12 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[7][11].unit = { unitID: 1, teamID: 1 }
  return createGame(map, random, false, 'escort', difficulty)
}
function put(g: Game, at: Position, id: UnitID, team: TeamID): GameUnit {
  const unit = { unitID: id, teamID: team, health: UNIT_STATS[id].health, moved: false, attacked: false }
  g.map[at.row][at.column].unit = unit
  return unit
}
function setup(difficulty: Difficulty = 1) {
  const g = game(difficulty)
  const escort = g.map.flat().find(c => c.unit?.unitID === 6)!.unit!
  for (const row of g.map) for (const cell of row) cell.unit = null
  g.map[3][8].unit = escort
  const hero = put(g, p(4, 8), 0, 0)
  hero.moved = true
  g.mission.extraction = p(3, 2)
  Reflect.set(g.mission, 'escortRoute', Array.from({ length: 7 }, (_, i) => p(3, 8 - i)))
  assert.equal(talkToEscort(g, p(4, 8), p(3, 8)), true)
  return g
}
function tick(g: Game, random = () => 0) {
  assert.equal(endTurn(g), true, `endTurn phase=${g.phase} turn=${g.turn} winner=${g.winner} round=${g.playerTurn}`)
  return Array.from(enemyTurnActions(g, random))
}

test('escort starts in enemy quarter with a fixed terrain route to allied extraction', () => {
  const g = game()
  const route = Reflect.get(g.mission, 'escortRoute') as Position[]
  assert.ok(route?.length > 1)
  assert.ok(route[0].column >= 9)
  assert.ok(route.at(-1)!.column < 3)
  assert.deepEqual(route.at(-1), g.mission.extraction)
  assert.equal(g.map[route[0].row][route[0].column].unit?.unitID, 6)
  for (let i = 1; i < route.length; i++) assert.equal(Math.abs(route[i].row - route[i - 1].row) + Math.abs(route[i].column - route[i - 1].column), 1)
  assert.equal(escortMovementPreview(g), null)
})

test('escort route is valid on a single-column map with overlapping zones', () => {
  const map: Cell[][] = Array.from({ length: 4 }, () => [{ groundTypeID: 2, buildingID: 0, unit: null }])
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[3][0].unit = { unitID: 1, teamID: 1 }
  const g = createGame(map, () => 0, false, 'escort')
  assert.ok((g.mission.escortRoute?.length ?? 0) >= 2)
})

test('escort waits without pushing enemies until a player pushes or destroys the blocker', () => {
  for (const clear of ['push', 'destroy']) {
    const g = setup(), blocker = put(g, p(3, 7), 1, 1)
    if (clear === 'destroy') blocker.health = 1
    const health = blocker.health
    const route = JSON.stringify(g.mission.escortRoute)
    const before = JSON.stringify(g)
    assert.equal(escortMovementPreview(g), null)
    enemyAttackPreviews(g)
    assert.equal(JSON.stringify(g), before)
    tick(g)
    assert.equal(g.map[3][8].unit?.unitID, 6)
    assert.equal(g.map[3][7].unit, blocker)
    assert.equal(blocker.health, health)
    assert.equal(g.mission.nextWaveTurn, null)
    put(g, p(4, 7), clear === 'push' ? 3 : 0, 0)
    assert.equal(moveUnit(g, p(4, 7), p(4, 7)), true)
    assert.ok(awaitAttack(g, p(4, 7), p(3, 7)))
    assert.equal(g.map[3][7].unit, null)
    if (clear === 'push') assert.equal(g.map[2][7].unit, blocker)
    else assert.equal(blocker.health, 0)
    assert.deepEqual(escortMovementPreview(g)?.to, p(3, 7))
    tick(g)
    assert.equal(g.map[3][7].unit?.unitID, 6)
    assert.equal(JSON.stringify(g.mission.escortRoute), route)
  }
})

test('escort returns to its waypoint after allied or enemy displacement without changing its route', () => {
  for (const team of [0, 1] as const) {
    const g = setup()
    g.map[4][8].unit = null
    const pusher = put(g, p(4, 8), 3, team)
    put(g, p(7, 0), 0, 0)
    pusher.moved = true
    g.turn = team
    assert.ok(awaitAttack(g, p(4, 8), p(3, 8)), `team ${team} pushes escort`)
    assert.equal(g.map[2][8].unit?.unitID, 6)
    g.map[4][8].unit = null
    g.turn = 0
    const route = JSON.stringify(g.mission.escortRoute)
    // A second external displacement, then an ally blocks the return.
    g.map[1][8].unit = g.map[2][8].unit
    g.map[2][8].unit = null
    put(g, p(2, 8), 0, 0)
    assert.equal(escortMovementPreview(g), null)
    tick(g)
    assert.equal(g.mission.nextWaveTurn, null)
    g.map[2][8].unit = null
    assert.deepEqual(escortMovementPreview(g)?.to, p(2, 8))
    tick(g)
    assert.deepEqual(escortMovementPreview(g)?.to, p(3, 8))
    tick(g)
    assert.equal(g.mission.nextWaveTurn, null)
    assert.deepEqual(escortMovementPreview(g)?.to, p(3, 7))
    tick(g)
    assert.ok(g.mission.nextWaveTurn !== null, 'first route step starts wave')
    assert.equal(JSON.stringify(g.mission.escortRoute), route)
    while (g.winner === null) {
      for (const row of g.map) for (const cell of row) if (cell.unit?.teamID === 1) cell.unit = null
      tick(g)
    }
    assert.equal(g.winner, 0, `team ${team}: extraction after recovery`)
    assert.equal(JSON.stringify(g.mission.escortRoute), route)
  }
})

test('player-pushed enemy burns first then escort burns when the cleared tile is entered', () => {
  for (const lethal of [false, true]) {
    const g = setup()
    const blocker = put(g, p(3, 7), 1, 1)
    blocker.health = lethal ? 1 : 3
    g.map[2][7].fireUntilRound = 5
    g.map[3][7].fireUntilRound = 5
    const escort = g.map[3][8].unit!
    escort.health = lethal ? 1 : 3
    put(g, p(4, 7), 3, 0).moved = true
    const pushed = awaitAttack(g, p(4, 7), p(3, 7))
    assert.deepEqual(pushed?.effects.map(effect => [effect.unit?.unitID, effect.position, effect.remainingHealth]), [
      [1, p(2, 7), lethal ? 0 : 2],
    ])
    // Isolate the two fire entries from the surviving enemy's following attack.
    g.enemyIntents = []
    const movement = tick(g)[0]
    assert.ok(movement.kind === 'move')
    if (movement.kind !== 'move') throw new Error('expected move')
    assert.deepEqual(movement.effects?.map(effect => [effect.unit?.unitID, effect.position, effect.remainingHealth]), [
      [6, p(3, 7), lethal ? 0 : 2],
    ])
    assert.equal(g.map[2][7].unit, lethal ? null : blocker)
    assert.equal(g.map[3][7].unit, lethal ? null : escort)
    assert.equal(g.winner, lethal ? 1 : null)
  }
})

test('all allied and enemy blockers make escort wait regardless of the tile behind them', () => {
  for (const obstacle of ['ally', 'free', 'occupied', 'water', 'mountain', 'building', 'edge']) {
    const g = setup()
    if (obstacle === 'edge') {
      const e = g.map[3][8].unit; g.map[3][8].unit = null; g.map[3][1].unit = e
      Reflect.set(g.mission, 'escortRoute', [p(3, 1), p(3, 0)])
    }
    const next = obstacle === 'edge' ? p(3, 0) : p(3, 7)
    const behind = p(3, 6)
    const blocker = put(g, next, 1, obstacle === 'ally' ? 0 : 1)
    if (obstacle === 'occupied') put(g, behind, 0, 0)
    if (obstacle === 'water') g.map[3][6].groundTypeID = 1
    if (obstacle === 'mountain') g.map[3][6].groundTypeID = 4
    if (obstacle === 'building') { g.map[3][6].buildingID = 1; g.map[3][6].buildingHealth = 4 }
    const route = JSON.stringify(Reflect.get(g.mission, 'escortRoute'))
    assert.equal(escortMovementPreview(g), null, obstacle)
    assert.equal(g.map[next.row][next.column].unit, blocker)
    assert.equal(blocker.health, 7)
    g.map[next.row][next.column].unit = null
    assert.deepEqual(escortMovementPreview(g)?.to, next)
    assert.equal(JSON.stringify(Reflect.get(g.mission, 'escortRoute')), route)
  }
})

test('first effective step grants a full warning turn before arrival and five-turn waves while blocked', () => {
  const g = setup()
  put(g, p(3, 7), 0, 0)
  tick(g)
  assert.equal(g.mission.nextWaveTurn, null)
  assert.equal(g.waveReport.length, 0)
  g.map[3][7].unit = null
  const T = g.playerTurn
  tick(g, () => .99999)
  assert.equal(g.playerTurn, T + 1)
  assert.equal(g.waveReport.length, 0, 'first movement must leave a full playable warning turn')
  assert.equal(g.mission.nextWaveTurn, T + 2)
  assert.equal(g.mission.spawns.length, 3)
  const announced = structuredClone(g.mission.spawns)
  put(g, p(3, 6), 0, 0)
  tick(g, () => .99999)
  assert.equal(g.playerTurn, T + 2)
  assert.equal(g.waveReport.length, 3)
  assert.equal(g.mission.spawns.length, 0)
  assert.equal(g.mission.nextWaveTurn, T + 7)
  assert.ok(g.waveReport.every(s => s.includes('Medic')))
  for (const { position, unitID } of announced) assert.equal(g.map[position.row][position.column].unit?.unitID, unitID, 'arrivals match announced cells and types')
  for (let turn = T + 2; turn < T + 7; turn++) {
    for (const row of g.map) for (const cell of row) if (cell.unit?.teamID === 1) cell.unit = null
    const report = g.waveReport.slice()
    tick(g, () => .99999)
    assert.deepEqual(g.waveReport, report)
  }
  assert.equal(g.playerTurn, T + 7)
  assert.equal(g.waveReport.length, 3)
  assert.equal(g.mission.nextWaveTurn, T + 12)
  for (let turn = T + 7; turn < T + 12; turn++) {
    for (const row of g.map) for (const cell of row) if (cell.unit?.teamID === 1) cell.unit = null
    tick(g, () => 0)
  }
  assert.equal(g.playerTurn, T + 12)
  assert.equal(g.waveReport.length, 2)
  assert.ok(g.waveReport[0].includes('Cutter'))
  assert.equal(g.mission.nextWaveTurn, T + 17)
  assert.equal(Array.from(enemyTurnActions(g, () => { throw new Error('unexpected random') })).length, 0)
})

test('interrupting the first escort movement preserves its schedule and full warning turn', () => {
  const g = setup()
  assert.equal(endTurn(g), true)
  const sequence = enemyTurnActions(g, () => 0)
  assert.equal(sequence.next().value?.kind, 'move')
  sequence.return()
  assert.equal(g.mission.nextWaveTurn, 3, 'first effective step must commit its schedule before yielding')
  Array.from(enemyTurnActions(g, () => 0))
  assert.equal(g.playerTurn, 2)
  assert.equal(g.mission.escortRouteIndex, 1, 'resumption must not move the escort twice')
  assert.equal(g.mission.nextWaveTurn, 3)
  assert.equal(g.mission.spawns.length, 2, 'the ensuing player turn retains its warning markers')
  assert.equal(g.waveReport.length, 0)
})

test('escort defeat during the first warning cancels arrivals and their markers', () => {
  const g = setup()
  tick(g, () => .99999)
  assert.equal(g.mission.spawns.length, 3, 'first playable warning exists')
  g.map[3][7].unit = null
  tick(g)
  assert.equal(g.winner, 1)
  assert.equal(g.mission.nextWaveTurn, null)
  assert.equal(g.mission.spawns.length, 0)
  assert.equal(g.waveReport.length, 0, 'no reinforcement arrives after defeat')
})

test('blocked escort preview and live attack agree on its actual position', () => {
  const g = setup()
  put(g, p(3, 7), 0, 0)
  put(g, p(3, 11), 1, 1)
  // Dialogue replans real enemy intents after the fixture positions are set.
  g.mission.escortActive = false
  g.map[4][8].unit!.attacked = false
  assert.equal(talkToEscort(g, p(4, 8), p(3, 8)), true)
  const before = JSON.stringify(g)
  const forecast = enemyAttackPreviews(g).find(a => a.from.row === 3 && a.from.column === 11)
  assert.ok(forecast?.outcome?.effects.some(e => e.unit?.unitID === 6 && e.position.column === 8), 'forecast hits stationary escort')
  assert.equal(JSON.stringify(g), before)
  const attacks = tick(g).filter(a => a.kind === 'attack')
  assert.ok(attacks.some(a => a.kind === 'attack' && a.outcome.effects.some(e => e.unit?.unitID === 6 && e.position.column === 8)), 'actual attack hits same position')
})

test('enemy movement prefers the planned next escort tile when attacks are equally effective', () => {
  const g = setup()
  for (const row of g.map) while (row.length < 20) row.push({ groundTypeID: 2, buildingID: 0, buildingHealth: null, unit: null })
  const escort = g.map[3][8].unit!; g.map[3][8].unit = null; g.map[4][11].unit = escort
  const hero = g.map[4][8].unit!; g.map[4][8].unit = null; g.map[0][0].unit = hero
  put(g, p(4, 12), 1, 0)
  const enemy = put(g, p(6, 17), 1, 1)
  g.mission.escortRoute = [p(4, 11), p(4, 12), p(4, 13)]
  g.mission.extraction = p(4, 13)
  // Replan after arranging a blocked next step.
  g.mission.escortActive = false
  g.map[0][0].unit = null; g.map[5][11].unit = hero; hero.attacked = false
  assert.equal(talkToEscort(g, p(5, 11), p(4, 11)), true)
  g.map[5][11].unit = null; g.map[0][0].unit = hero
  for (const intent of g.enemyIntents) intent.offset = null
  tick(g)
  const position = g.map.flatMap((row, r) => row.flatMap((c, column) => c.unit === enemy ? [p(r, column)] : []))[0]
  assert.ok(position.column <= 16, `approach planned next tile: ${JSON.stringify(position)}`)
})

test('distant enemy pursues the planned next tile instead of a nearer soldier', () => {
  const g = setup()
  const escort = g.map[3][8].unit!; g.map[3][8].unit = null; g.map[0][10].unit = escort
  const hero = g.map[4][8].unit!; g.map[4][8].unit = null; g.map[1][10].unit = hero
  g.mission.escortActive = false
  g.mission.escortRoute = [p(0, 10), p(0, 9), p(1, 9)]
  g.mission.escortRouteIndex = 0
  g.mission.extraction = p(1, 9)
  hero.attacked = false
  const enemy = put(g, p(7, 11), 0, 1)
  assert.equal(talkToEscort(g, p(1, 10), p(0, 10)), true)
  g.map[1][10].unit = null; g.map[7][4].unit = hero
  g.map[0][9].groundTypeID = 4
  for (const intent of g.enemyIntents) intent.offset = null
  tick(g)
  const position = g.map.flatMap((row, r) => row.flatMap((c, column) => c.unit === enemy ? [p(r, column)] : []))[0]
  assert.ok(position.row < 7 && position.column <= 10, `pursue next waypoint: ${JSON.stringify(position)}`)
})

test('inactive escort is immune to enemy direct and area attacks', () => {
  const g = game()
  const escort = g.map.flatMap((row, r) => row.flatMap((cell, c) => cell.unit?.unitID === 6 ? [p(r, c)] : []))[0]
  const original = g.map[escort.row][escort.column].unit!
  for (const row of g.map) for (const cell of row) cell.unit = null
  g.map[3][4].unit = original
  put(g, p(3, 3), 2, 1)
  put(g, p(3, 5), 0, 0)
  g.turn = 1
  const before = original.health
  const previews = enemyAttackPreviews(g)
  assert.ok(previews.every(a => !a.outcome?.effects.some(e => e.unit?.unitID === 6)))
  const result = (awaitAttack(g, p(3, 3), p(3, 5)))
  assert.ok(result)
  assert.equal(original.health, before)
})

test('inactive escort is protected from collision damage caused by an enemy', () => {
  const g = game()
  const old = g.map.flat().find(c => c.unit?.unitID === 6)!
  const escort = old.unit!; old.unit = null
  g.map[3][4].unit = escort
  put(g, p(3, 3), 1, 0)
  put(g, p(3, 2), 3, 1)
  g.turn = 1
  assert.ok(awaitAttack(g, p(3, 2), p(3, 3)))
  assert.equal(escort.health, 10)
})

test('escort immunity does not protect other civilians or block allied pushes', () => {
  const g = game()
  const original = g.map.flat().find(cell => cell.unit?.unitID === 6)!
  const escort = original.unit!; original.unit = null
  g.map[3][4].unit = escort
  const civilian = put(g, p(3, 5), 5, 0)
  put(g, p(3, 3), 2, 1)
  g.turn = 1
  assert.ok(awaitAttack(g, p(3, 3), p(3, 5)))
  assert.equal(escort.health, 10)
  assert.equal(civilian.health, 3)
  g.map[3][3].unit = null
  g.map[3][5].unit = null
  const pusher = put(g, p(3, 3), 3, 0)
  pusher.moved = true
  g.turn = 0
  assert.ok(awaitAttack(g, p(3, 3), p(3, 4)))
  assert.equal(g.map[3][5].unit, escort)
})

test('destruction objective places a building in the enemy quarter', () => {
  const map: Cell[][] = Array.from({ length: 8 }, () => Array.from({ length: 12 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[7][11].unit = { unitID: 1, teamID: 1 }
  map[1][1].buildingID = 1
  const g = createGame(map, () => 0, false, 'destroy-building')
  assert.ok(g.mission.targetBuilding!.column >= 9, 'enemy quarter')
})

test('destruction objective preserves bridges and creates its target on ordinary terrain', () => {
  const map: Cell[][] = Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[3][11].unit = { unitID: 0, teamID: 1 }
  map[0][9] = { groundTypeID: 1, buildingID: 3, unit: null }
  const g = createGame(map, () => 0, false, 'destroy-building')
  const target = g.mission.targetBuilding!
  assert.equal(g.map[target.row][target.column].buildingID, 2, 'target is a fortress, not a bridge')
  assert.equal(g.map[0][9].buildingID, 3, 'existing bridge remains intact')
  assert.equal(g.map[0][9].buildingHealth, null, 'bridge never becomes a destructible mission target')
})

test('equally effective building defenders prefer the nearer position', () => {
  const map: Cell[][] = Array.from({ length: 12 }, () => Array.from({ length: 20 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[4][11].unit = { unitID: 0, teamID: 0 }
  map[6][17].unit = { unitID: 1, teamID: 1 }
  map[6][16].buildingID = 1
  const g = createGame(map, () => 0, false, 'destroy-building')
  // Keep the authored guard scenario independent of the randomized starting army.
  for (const cell of g.map.flat()) if (cell.unit?.teamID === 1) cell.unit = null
  const enemy = put(g, p(6, 17), 1, 1)
  for (const intent of g.enemyIntents) intent.offset = null
  tick(g)
  const position = g.map.flatMap((row, r) => row.flatMap((c, column) => c.unit === enemy ? [p(r, column)] : []))[0]
  assert.ok(Math.abs(position.row - 6) + Math.abs(position.column - 16) <= 2, `prefer close position: ${JSON.stringify(position)}`)
})

test('building defenders hold near their objective but intercept approaching players', () => {
  const map: Cell[][] = Array.from({ length: 12 }, () => Array.from({ length: 20 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[6][17].unit = { unitID: 0, teamID: 1 }
  map[6][16].buildingID = 1
  const g = createGame(map, () => 0, false, 'destroy-building')
  // Keep the authored guard scenario independent of the randomized starting army.
  for (const cell of g.map.flat()) if (cell.unit?.teamID === 1) cell.unit = null
  const enemy = put(g, p(6, 17), 0, 1)
  for (const intent of g.enemyIntents) intent.offset = null
  tick(g)
  let position = g.map.flatMap((row, r) => row.flatMap((c, column) => c.unit === enemy ? [p(r, column)] : []))[0]
  assert.ok(Math.abs(position.row - 6) + Math.abs(position.column - 16) <= 1, 'guard stays near building without threat')
  const hero = g.map[0][0].unit!; g.map[0][0].unit = null; g.map[6][11].unit = hero
  for (const intent of g.enemyIntents) intent.offset = null
  tick(g)
  position = g.map.flatMap((row, r) => row.flatMap((c, column) => c.unit === enemy ? [p(r, column)] : []))[0]
  assert.ok(Math.abs(position.row - 6) + Math.abs(position.column - 16) > 1 && Math.abs(position.row - 6) + Math.abs(position.column - 11) < 6, `defender leaves building to intercept: ${JSON.stringify(position)}`)
})

test('escort levels initialize inclusive armies and instance HP without changing ordinary roles', () => {
  for (const [difficulty, health, low, high] of [[1, 10, 3, 4], [2, 7, 4, 5], [3, 5, 6, 8]] as const) {
    for (const [roll, count] of [[0, low], [.999999, high]]) {
      const g = game(difficulty, () => roll)
      const escort = g.map.flat().find(cell => cell.unit?.unitID === 6)!.unit!
      const enemies = g.map.flat().flatMap(cell => cell.unit?.teamID === 1 ? [cell.unit] : [])
      assert.equal(g.mission.difficulty, difficulty)
      assert.equal(escort.health, health)
      assert.equal(unitMaxHealth(escort), health)
      assert.equal(enemies.length, count)
      assert.ok(enemies.every(unit => unit.unitID === Math.floor(roll * 5) && unit.health === UNIT_STATS[unit.unitID].health))
      assert.ok(g.map.every(row => row.slice(0, 3).every(cell => cell.unit?.teamID !== 1)))
      assert.equal(g.mission.turnLimit, null)
      assert.equal(g.mission.nextWaveTurn, null)
    }
    for (const role of [0, 1, 2, 3, 4]) {
      const g = game(difficulty, () => (role + .1) / 5)
      const enemies = g.map.flat().flatMap(cell => cell.unit?.teamID === 1 ? [cell.unit] : [])
      assert.ok(enemies.length > 0 && enemies.every(unit => unit.unitID === role))
      if (role === 4) assert.ok(enemies.every(unit => unit.darts === 3))
    }
  }
})

test('escort generated maps fit all high-bound armies and preserve reusable scenarios and deployment', () => {
  for (const [difficulty, count] of [[1, 4], [2, 5], [3, 8]] as const) for (let seed = 1; seed <= 8; seed++) {
    let state = seed
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296)
    const map = createScenario(10, 12, null, random), before = JSON.stringify(map)
    const g = createGame(map, () => .999999, true, 'escort', difficulty)
    assert.equal(g.map.flat().filter(cell => cell.unit?.teamID === 1).length, count)
    assert.equal(g.winner, null)
    assert.ok(g.pendingDeployment.length > 0)
    assert.ok(g.mission.escortRoute!.length > 1)
    assert.equal(JSON.stringify(map), before)
  }
})

test('escort levels show T-1 after the first step and resolve recurring waves while waiting beyond turn 25', () => {
  for (const [difficulty, interval, low, high] of [[1, 5, 2, 3], [2, 5, 3, 4], [3, 4, 4, 5]] as const) for (const [roll, count, role] of [[0, low, 0], [.999999, high, 4]]) {
    const g = setup(difficulty)
    put(g, p(3, 7), 0, 0)
    for (let wait = 0; wait < 3; wait++) {
      tick(g, () => roll)
      assert.equal(g.mission.nextWaveTurn, null)
      assert.equal(g.mission.spawns.length, 0)
    }
    g.map[3][7].unit = null
    tick(g, () => roll)
    const firstArrival = g.playerTurn + 1
    assert.equal(g.mission.spawns.length, count)
    assert.equal(g.waveReport.length, 0)
    put(g, p(3, 6), 0, 0)
    for (let turn = firstArrival - 1; turn <= 31; turn++) {
      const next = firstArrival + (Math.floor((turn - firstArrival) / interval) + 1) * interval
      assert.equal(g.playerTurn, turn)
      assert.equal(g.mission.nextWaveTurn, next)
      const announced = structuredClone(g.mission.spawns)
      assert.equal(announced.length, turn + 1 === next ? count : 0)
      assert.ok(announced.every(spawn => spawn.unitID === role))
      for (const cell of g.map.flat()) if (cell.unit?.teamID === 1) cell.unit = null
      tick(g, () => roll)
      assert.equal(g.map.flat().filter(cell => cell.unit?.teamID === 1).length, announced.length)
      for (const { position, unitID } of announced) assert.equal(g.map[position.row][position.column].unit?.unitID, unitID)
      assert.equal(g.mission.escortRouteIndex, 1, 'waiting cannot postpone a wave or advance the fixed route')
      assert.equal(g.winner, null, 'zero enemies alone never wins an escort mission')
    }
  }
})

test('escort wave capacity and occupied markers retain cancellation, damage and cadence at every level', () => {
  for (const [difficulty, interval] of [[1, 5], [2, 5], [3, 4]] as const) {
    for (const capacity of [0, 1]) {
      const g = setup(difficulty)
      for (const row of g.map) for (const cell of row) cell.groundTypeID = 4
      g.map[3][7].groundTypeID = 2
      if (capacity) g.map[2][2].groundTypeID = 2
      tick(g, () => .999999)
      assert.equal(g.mission.spawns.length, capacity)
      const arrival = g.mission.nextWaveTurn!
      tick(g)
      assert.equal(g.waveReport.length, capacity)
      assert.equal(g.mission.nextWaveTurn, arrival + interval)
    }
    const g = setup(difficulty)
    tick(g, () => .999999)
    const announced = structuredClone(g.mission.spawns)
    const first = announced[0].position
    const blocker = put(g, first, 3, 0)
    const arrival = g.mission.nextWaveTurn!
    put(g, p(3, 6), 0, 0)
    const actions = tick(g)
    assert.equal(blocker.health, 8)
    assert.equal(actions.filter(action => action.kind === 'spawn-block').length, 1)
    assert.equal(g.map[first.row][first.column].unit, blocker)
    for (const { position, unitID } of announced.slice(1)) assert.equal(g.map[position.row][position.column].unit?.unitID, unitID)
    assert.equal(g.mission.nextWaveTurn, arrival + interval)
  }
})

test('escort difficulty maxima clamp real Medic healing and dialogue keeps its action requirements', () => {
  for (const [difficulty, health] of [[1, 10], [2, 7], [3, 5]] as const) {
    const g = setup(difficulty)
    g.mission.escortActive = false
    const hero = g.map[4][8].unit!
    hero.attacked = false
    hero.moved = false
    assert.equal(talkToEscort(g, p(4, 8), p(3, 8)), false)
    hero.moved = true
    hero.attacked = true
    assert.equal(talkToEscort(g, p(4, 8), p(3, 8)), false)
    hero.attacked = false
    assert.equal(talkToEscort(g, p(4, 8), p(3, 8)), true)
    assert.equal(hero.attacked, true)
    const medic = put(g, p(4, 8), 4, 0)
    medic.moved = true
    g.map[3][8].unit!.health = health - 1
    const healed = awaitAttack(g, p(4, 8), p(3, 8))
    assert.equal(healed?.effects[0].healing, 1)
    assert.equal(g.map[3][8].unit!.health, health)
  }
})

test('escort losses cancel announced waves before and after dialogue and extraction wins before attacks', () => {
  for (const difficulty of [1, 2, 3] as const) {
    for (const active of [false, true]) for (const loss of ['escort', 'soldiers']) {
      const g = setup(difficulty)
      if (active) tick(g)
      else g.mission.escortActive = false
      for (const cell of g.map.flat()) if (cell.unit?.teamID === 0 && (loss === 'escort' ? cell.unit.unitID === 6 : cell.unit.unitID <= 4)) cell.unit = null
      tick(g)
      assert.equal(g.winner, 1)
      assert.equal(g.mission.nextWaveTurn, null)
      assert.equal(g.mission.spawns.length, 0)
      assert.equal(g.waveReport.length, 0)
    }
    const g = setup(difficulty)
    const escort = g.map[3][8].unit!
    g.map[3][8].unit = null
    g.map[3][3].unit = escort
    g.mission.escortRouteIndex = 5
    g.map[4][8].unit!.health = 1
    put(g, p(4, 7), 0, 1)
    const actions = tick(g)
    assert.equal(g.winner, 0)
    assert.equal(g.resultReason, 'objective')
    assert.equal(actions.filter(action => action.kind === 'attack').length, 0)
    assert.equal(g.map[4][8].unit!.health, 1)
    assert.equal(g.mission.nextWaveTurn, null)
  }
})

test('escort HUD retains each instance maximum after damage and death and reports its actual cadence', () => {
  for (const [difficulty, health, interval] of [[1, 10, 5], [2, 7, 5], [3, 5, 4]] as const) {
    const g = setup(difficulty)
    for (const active of [false, true]) {
      g.mission.escortActive = active
      assert.ok(missionObjective(g).includes(`${health}/${health} PV`))
    }
    assert.ok(missionCountdowns(g)!.end.includes(`tous les ${interval} tours`))
    g.map[3][8].unit!.health -= 2
    assert.ok(missionObjective(g).includes(`${health - 2}/${health} PV`))
    g.map[3][8].unit = null
    assert.ok(missionObjective(g).includes(`0/${health} PV`))
  }
})

// Finish an empty opening to plan real intents after arranging the fixture, without moving the escort.
function planEscortFixture(g: Game) {
  g.phase = 'opening'
  g.turn = 1
  g.enemyIntents = []
  Array.from(enemyTurnActions(g, () => 0))
}

for (const role of [0, 1, 2, 3, 4] as const) test(`${UNIT_STATS[role].name} prioritizes the returning escort over a vulnerable soldier in preview and live combat`, () => {
  for (const difficulty of [1, 2, 3] as const) for (const blocked of [false, true]) {
    const g = setup(difficulty)
    const column = blocked ? 8 : 7
    if (blocked) g.map[3][7].groundTypeID = 4
    const from = role === 1 ? p(3, 11) : role === 2 ? p(1, column) : p(2, column)
    const alternative = role === 1 ? p(2, 11) : p(from.row, from.column - 1)
    const hero = g.map[4][8].unit!
    g.map[4][8].unit = null
    g.map[alternative.row][alternative.column].unit = hero
    hero.health = 1
    hero.moved = false
    hero.attacked = false
    if (role === 3) g.map[alternative.row][alternative.column - 1].groundTypeID = 1
    put(g, from, role, 1)
    planEscortFixture(g)
    const before = JSON.stringify(g)
    const forecast = enemyAttackPreviews(g).find(action => action.from.row === from.row && action.from.column === from.column)
    assert.ok(forecast?.outcome?.effects.some(effect => effect.unit?.unitID === 6)
      || forecast?.outcome?.push?.from.row === 3 && forecast.outcome.push.from.column === column, 'announced attack must affect the escort, not eliminate the soldier')
    assert.equal(JSON.stringify(g), before)
    const attacks = tick(g).filter(action => action.kind === 'attack')
    assert.equal(attacks.length, 1)
    const attack = attacks[0]
    if (attack.kind !== 'attack') throw new Error('expected attack')
    assert.ok(attack.outcome.effects.some(effect => effect.unit?.unitID === 6)
      || attack.outcome.push?.from.row === 3 && attack.outcome.push.from.column === column, 'live attack matches escort priority')
    assert.equal(hero.health, 1)
  }
})

test('enemy movement prefers a firing position against the escort over staying to eliminate the soldier', () => {
  const g = setup()
  g.map[3][7].groundTypeID = 4
  const hero = g.map[4][8].unit!
  g.map[4][8].unit = null
  g.map[7][10].unit = hero
  hero.health = 1
  hero.moved = false
  hero.attacked = false
  const enemy = put(g, p(6, 10), 1, 1)
  planEscortFixture(g)
  for (const intent of g.enemyIntents) intent.offset = null
  assert.ok(tick(g).some(action => action.kind === 'move' && action.from.row === 6 && action.from.column === 10))
  const position = g.map.flatMap((row, r) => row.flatMap((cell, column) => cell.unit === enemy ? [p(r, column)] : []))[0]
  const forecast = enemyAttackPreviews(g).find(action => action.from.row === position.row && action.from.column === position.column)
  assert.ok(forecast?.outcome?.effects.some(effect => effect.unit?.unitID === 6))
  assert.equal(hero.health, 1)
})

test('enemy still attacks a legal soldier when the returning escort is behind blocked line of sight', () => {
  const g = setup()
  g.map[3][7].groundTypeID = 4
  g.map[3][10].groundTypeID = 4
  const hero = g.map[4][8].unit!
  g.map[4][8].unit = null
  g.map[2][11].unit = hero
  hero.health = 1
  hero.moved = false
  hero.attacked = false
  put(g, p(3, 11), 1, 1)
  planEscortFixture(g)
  assert.ok(enemyAttackPreviews(g).some(action => action.outcome?.effects.some(effect => effect.unit?.unitID === 0)), JSON.stringify(enemyAttackPreviews(g)))
  tick(g)
  assert.equal(hero.health, 0)
  assert.equal(g.map[3][8].unit?.health, 10)
})

if (failures) throw new Error(`${failures} escort checks failed`)
