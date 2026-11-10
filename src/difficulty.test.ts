import { createGame, endTurn, moveUnit, runEnemyTurn, UNIT_STATS, type Game } from './game.js'
import { missionCountdowns, missionObjective, missionText } from './interaction.js'
import { createScenario, type Cell } from './map.js'

function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) } catch (error) { failures++; console.error(`✗ ${name}: ${String(error)}`) }
}
function field(): Cell[][] {
  const map: Cell[][] = Array.from({ length: 8 }, () => Array.from({ length: 12 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][0].unit = { unitID: 0, teamID: 0 }
  map[1][0].unit = { unitID: 1, teamID: 0 }
  map[0][2].buildingID = 1
  map[7][11].unit = { unitID: 3, teamID: 1 }
  map[6][11].groundTypeID = 4
  map[7][10].groundTypeID = 4
  return map
}
const create = (difficulty?: number, roll = 0, map = field(), objective = 'defend-building-timed'): Game =>
  Reflect.apply(createGame, null, [map, () => roll, false, objective, difficulty]) as Game
const enemies = (game: Game) => game.map.flat().filter(cell => cell.unit?.teamID === 1)
// Keep timing checks independent of enemy combat while retaining a live enemy.
function quiet(game: Game) {
  for (const cell of enemies(game)) cell.unit = null
  game.map[7][11].unit = { unitID: 3, teamID: 1, health: 10, moved: false, attacked: false }
  game.enemyIntents = []
}
function tick(game: Game, random = () => 0) {
  assert(endTurn(game), 'player turn ends')
  runEnemyTurn(game, random)
}
function settle(game: Game) {
  game.map[0][0].unit!.moved = false
  assert(moveUnit(game, { row: 0, column: 0 }, { row: 0, column: 0 }), 'staying resolves result')
}

test('each difficulty rolls inclusive initial bounds and starts target at full maximum HP', () => {
  for (const [difficulty, roll, hp, rounds, count] of [
    [1, 0, 10, 10, 2], [1, .99999, 15, 15, 4],
    [2, 0, 10, 15, 3], [2, .99999, 10, 20, 5],
    [3, 0, 5, 20, 4], [3, .99999, 10, 25, 6],
  ]) {
    const map = field(), original = JSON.stringify(map)
    const game = create(difficulty, roll, map)
    const target = game.mission.targetBuilding!
    assert(Reflect.get(game.mission, 'difficulty') === difficulty, 'selected level is stored')
    assert(game.mission.turnLimit === rounds, `level ${difficulty}: complete-round bound ${rounds}`)
    assert(game.map[target.row][target.column].buildingHealth === hp && Reflect.get(game.mission, 'targetBuildingMaxHealth') === hp, 'target starts at 100% of its own maximum')
    assert(enemies(game).length === count, `level ${difficulty}: initial enemy bound ${count}`)
    assert(enemies(game).every(cell => cell.unit!.unitID === Math.floor(roll * 5) && cell.unit!.health === UNIT_STATS[cell.unit!.unitID].health), 'ordinary types use injected RNG and correct health')
    assert(game.map.every(row => row.slice(0, 3).every(cell => cell.unit?.teamID !== 1)), 'initial enemies stay outside deployment quarter')
    assert(JSON.stringify(map) === original, 'input scenario is not mutated')
    quiet(game)
    tick(game, () => 1 - roll - .000001)
    assert(game.mission.turnLimit === rounds && Reflect.get(game.mission, 'targetBuildingMaxHealth') === hp, 'initial parameters never reroll on turn change')
  }
})

test('missing difficulty defaults to Easy and other objectives ignore difficulty', () => {
  const game = create()
  assert(Reflect.get(game.mission, 'difficulty') === 1 && game.mission.turnLimit === 10 && enemies(game).length === 2, 'existing four-argument callers use Easy')
  for (const id of ['defend-building-unlimited', 'defend-civilians-timed', 'defend-civilians-unlimited', 'destroy-building']) {
    assert(JSON.stringify(create(1, .5, field(), id)) === JSON.stringify(create(3, .5, field(), id)), `${id}: unaffected by difficulty`)
  }
})

test('explicit wave calendars announce one turn early, roll each wave and stop at the exact deadline', () => {
  for (const [difficulty, limit, calendar, low, high] of [
    [1, 15, [4, 8, 12], 1, 3],
    [2, 20, [4, 8, 12, 16], 2, 4],
    [3, 25, [4, 8, 12, 16, 20, 24], 3, 5],
  ] as const) {
    const game = create(difficulty, .99999)
    quiet(game)
    let waveIndex = 0
    while (game.completedRounds < limit) {
      const turn = game.playerTurn
      const next = calendar.find(arrival => arrival > turn) ?? null
      assert(game.mission.nextWaveTurn === next, `level ${difficulty}, turn ${turn}: exact next arrival`)
      const announced = calendar.some(arrival => arrival === turn + 1)
      const count = waveIndex % 2 ? high : low
      assert(game.mission.spawns.length === (announced ? count : 0), 'only preceding turn announces freshly rolled size')
      assert(Boolean(missionCountdowns(game)?.imminent) === announced, 'HUD warning matches actual announced wave')
      if (announced) {
        assert(game.mission.spawns.every(spawn => spawn.unitID === (waveIndex % 2 ? 4 : 0)), 'each wave independently rolls ordinary types')
        waveIndex++
      }
      quiet(game)
      tick(game, () => waveIndex % 2 ? .99999 : 0)
      if (calendar.some(arrival => arrival === turn + 1)) assert(enemies(game).length === 1 + count, 'announced wave actually arrives')
      if (turn < limit) assert(game.winner === null, 'no premature survival victory')
    }
    assert(game.winner === 0 && game.resultReason === 'defense' && game.completedRounds === limit, 'win after exact final complete round')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && !endTurn(game), 'terminal result clears and freezes waves')
  }
})

test('lower durations suppress later waves and deadline arrival keeps existing phase order', () => {
  for (const [difficulty, limit, finalWave] of [[1, 10, 8], [2, 15, 12], [3, 20, 20]]) {
    const game = create(difficulty)
    quiet(game)
    while (game.completedRounds < limit) {
      if (game.playerTurn >= finalWave && finalWave < limit) assert(game.mission.nextWaveTurn === null, 'no wave scheduled beyond rolled deadline')
      quiet(game)
      tick(game)
    }
    assert(game.winner === 0 && game.completedRounds === limit, 'lower bound requires all complete rounds')
  }
})

test('early elimination and both losses cancel announced waves, with defeat priority', () => {
  for (const outcome of ['elimination', 'target', 'allies', 'simultaneous']) {
    const game = create(3)
    quiet(game)
    tick(game)
    tick(game)
    assert(game.mission.spawns.length === 3, 'hard wave announced at turn 3')
    for (const cell of enemies(game)) cell.unit = null
    if (outcome === 'target' || outcome === 'simultaneous') game.map[0][2].buildingHealth = 0
    if (outcome === 'allies') {
      game.map[0][0].unit = null
      game.map[1][0].unit = null
      tick(game)
    } else settle(game)
    assert(game.winner === (outcome === 'elimination' ? 0 : 1), `${outcome}: correct terminal result`)
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length, 'announced and future arrivals canceled')
  }
})

test('hard waves retain blocked-cell damage and reduced placement capacity', () => {
  const game = create(3)
  quiet(game)
  tick(game)
  tick(game)
  assert(game.mission.spawns.length === 3, 'hard wave is announced before blocking')
  const position = game.mission.spawns[0].position
  game.map[position.row][position.column].unit = { unitID: 1, teamID: 0, health: 7, moved: false, attacked: false }
  tick(game)
  assert(game.map[position.row][position.column].unit?.health === 5, 'blocking costs exactly 2 HP')
  assert(enemies(game).length === 3 && game.waveReport.some(line => line.includes('blocage')), 'one canceled arrival, other two arrive')
  const reduced = create(3)
  quiet(reduced)
  for (const row of reduced.map) for (const cell of row) if (!cell.unit && !cell.buildingID) cell.groundTypeID = 4
  reduced.map[3][3].groundTypeID = 2
  tick(reduced)
  tick(reduced)
  assert(reduced.mission.spawns.length === 1, 'hard wave reduced to one available cell')
})

test('HUD uses rolled maximum and duration after damage and identifies difficulty', () => {
  const game = create(1, .5)
  const target = game.mission.targetBuilding!
  game.map[target.row][target.column].buildingHealth = 9
  assert(missionObjective(game).includes('9/13 PV') && missionObjective(game).includes('Tenir 13 tours'), 'HP denominator and objective use rolled values')
  assert(missionText(game).includes('Facile') && missionText(game).includes('/ 13'), 'difficulty and actual duration visible during play')
})

test('generated maps support every initial enemy count without replacing allies or targets', () => {
  for (const difficulty of [1, 2, 3]) for (let seed = 1; seed <= 12; seed++) {
    let state = seed
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296)
    const map = createScenario(10, 12, null, random)
    const game = create(difficulty, .99999, map)
    assert(enemies(game).length === difficulty + 3, 'full high-bound army fits generated terrain')
    assert(game.map.flat().filter(cell => cell.unit?.teamID === 0).length === 5, 'all five existing allied classes preserved')
    const target = game.mission.targetBuilding!
    assert(game.map[target.row][target.column].unit?.teamID !== 1, 'enemy does not overwrite target')
  }
})

if (failures) throw new Error(`${failures} difficulty checks failed`)
