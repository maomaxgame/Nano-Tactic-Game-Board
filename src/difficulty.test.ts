import { attackableCells, attackOutcome, createGame, endTurn, moveUnit, runEnemyTurn, UNIT_STATS, protectedBuildings, type Game } from './game.js'
import { matchStatus, missionCountdowns, missionObjective, missionText } from './interaction.js'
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

test('missing difficulty defaults to Easy for every objective', () => {
  const game = create()
  assert(Reflect.get(game.mission, 'difficulty') === 1 && game.mission.turnLimit === 10 && enemies(game).length === 2, 'existing four-argument callers use Easy')
  const unlimited = create(undefined, 0, field(), 'defend-building-unlimited')
  assert(unlimited.mission.difficulty === 1 && enemies(unlimited).length === 3, 'unlimited defense also defaults to Easy')
  const civilians = create(undefined, 0, field(), 'defend-civilians-timed')
  assert(civilians.mission.difficulty === 1 && civilians.mission.civilianCount === 3 && enemies(civilians).length === 3, 'civilian defense also defaults to Easy')
  const unlimitedCivilians = create(undefined, 0, field(), 'defend-civilians-unlimited')
  assert(unlimitedCivilians.mission.difficulty === 1 && unlimitedCivilians.mission.civilianCount === 3 && enemies(unlimitedCivilians).length === 3, 'unlimited civilian defense also defaults to Easy')
  const assault = create(undefined, 0, field(), 'destroy-building')
  assert(assault.mission.difficulty === 1 && assault.mission.targetBuildingMaxHealth === 10 && enemies(assault).length === 3, 'assault also defaults to Easy')
  const escort = create(undefined, 0, field(), 'escort')
  assert(escort.mission.difficulty === 1 && escort.map.flat().find(cell => cell.unit?.unitID === 6)?.unit?.health === 10 && enemies(escort).length === 3, 'escort also defaults to Easy')
})

test('unlimited difficulties roll inclusive integer HP and enemy bounds with ordinary enemy types', () => {
  for (const [difficulty, roll, hp, count] of [
    [1, 0, 10, 3], [1, .5, 10, 4], [1, .99999, 10, 5],
    [2, 0, 6, 4], [2, .5, 7, 5], [2, .99999, 8, 6],
    [3, 0, 4, 6], [3, .5, 5, 7], [3, .99999, 6, 8],
  ]) {
    const map = field(), original = JSON.stringify(map)
    const game = create(difficulty, roll, map, 'defend-building-unlimited')
    const target = game.mission.targetBuilding!
    assert(game.mission.difficulty === difficulty, `level ${difficulty}: selected difficulty stored`)
    assert(game.map[target.row][target.column].buildingHealth === hp && game.mission.targetBuildingMaxHealth === hp, `level ${difficulty}: starts at ${hp}/${hp} HP`)
    assert(enemies(game).length === count, `level ${difficulty}: exactly ${count} initial enemies`)
    assert(enemies(game).every(cell => cell.unit!.unitID === Math.floor(roll * 5) && cell.unit!.health === UNIT_STATS[cell.unit!.unitID].health), 'ordinary types retain their health and use injected RNG')
    assert(enemies(game).every(cell => cell.unit!.unitID !== 4 || cell.unit!.darts === 3), 'enemy Medics retain three darts')
    assert(game.map.every(row => row.slice(0, 3).every(cell => cell.unit?.teamID !== 1)), 'enemies stay outside allied deployment quarter')
    assert(game.map.flat().filter(cell => cell.unit?.teamID === 0).length === 2 && game.map[target.row][target.column].unit?.teamID !== 1, 'allies and protected target preserved')
    assert(JSON.stringify(map) === original, 'source scenario is unchanged')
  }
})

test('unlimited difficulties keep initial parameters beyond 25 rounds with no deadline or waves', () => {
  for (const [difficulty, maximum] of [[1, 10], [2, 8], [3, 6]]) {
    const game = create(difficulty, .99999, field(), 'defend-building-unlimited')
    quiet(game)
    for (let round = 0; round < 30; round++) {
      tick(game, () => round % 2 ? 0 : .99999)
      assert(game.winner === null && game.mission.turnLimit === null, 'live target, ally and enemy keep the mission playable')
      assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && missionCountdowns(game) === null, 'no reinforcement schedule, warning or countdown')
      assert(enemies(game).length === 1 && !game.waveReport.length, 'no new enemy appears')
      const target = game.mission.targetBuilding!
      assert(game.map[target.row][target.column].buildingHealth === maximum && game.mission.targetBuildingMaxHealth === maximum, 'initial HP never rerolls')
    }
    const target = game.mission.targetBuilding!
    game.map[target.row][target.column].buildingHealth = maximum - 1
    assert(missionObjective(game).includes(`${maximum - 1}/${maximum} PV`) && missionObjective(game).includes('Éliminer tous les ennemis'), 'HUD retains rolled maximum after damage and elimination goal')
    assert(missionText(game).includes(['Facile', 'Moyen', 'Difficile'][difficulty - 1]) && missionText(game).includes('Sans limite de tours'), 'HUD shows actual difficulty and unlimited turns')
    tick(game)
    assert(game.map[target.row][target.column].buildingHealth === maximum - 1, 'damage is not reset on later turns')
  }
})

test('unlimited defense resolves both losses before enemy elimination for every difficulty', () => {
  for (const difficulty of [1, 2, 3]) for (const outcome of ['victory', 'target', 'allies', 'target-and-enemies', 'allies-and-enemies']) {
    const game = create(difficulty, 0, field(), 'defend-building-unlimited')
    quiet(game)
    if (outcome === 'victory' || outcome.endsWith('-and-enemies')) for (const cell of enemies(game)) cell.unit = null
    if (outcome.startsWith('target')) {
      const target = game.mission.targetBuilding!
      game.map[target.row][target.column].buildingHealth = 0
    }
    if (outcome.startsWith('allies')) for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 0) cell.unit = null
    tick(game)
    assert(game.winner === (outcome === 'victory' ? 0 : 1), `${difficulty}/${outcome}: defeat has priority`)
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && !endTurn(game), 'terminal result freezes turns without waves')
  }
})

test('generated maps fit up to eight unlimited enemies without replacing allies or target', () => {
  for (const [difficulty, count] of [[1, 5], [2, 6], [3, 8]]) for (let seed = 1; seed <= 12; seed++) {
    let state = seed
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296)
    const game = create(difficulty, .99999, createScenario(10, 12, null, random), 'defend-building-unlimited')
    assert(enemies(game).length === count, `${difficulty}/${seed}: full high-bound army fits generated terrain`)
    assert(game.map.flat().filter(cell => cell.unit?.teamID === 0).length === 5, 'all five allied classes preserved')
    const target = game.mission.targetBuilding!
    assert(game.map[target.row][target.column].unit?.teamID !== 1, 'protected target never overwritten')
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
  assert(game.map[position.row][position.column].unit?.health === 6, 'blocking costs exactly 1 HP')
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

test('timed civilian difficulties fix civilian count and duration and roll inclusive initial armies', () => {
  for (const [difficulty, count, limit, low, middle, high] of [
    [1, 3, 15, 3, 4, 4], [2, 2, 20, 4, 5, 5], [3, 1, 25, 5, 6, 7],
  ]) for (const [roll, army] of [[0, low], [.5, middle], [.99999, high]]) {
    const map = field(), original = JSON.stringify(map)
    const game = create(difficulty, roll, map, 'defend-civilians-timed')
    const civilians = game.map.flat().filter(cell => cell.unit?.unitID === 5)
    assert(game.mission.difficulty === difficulty && game.mission.turnLimit === limit, 'difficulty and fixed complete-round deadline stored')
    assert(game.mission.civilianCount === count && civilians.length === count, 'civilian count is fixed, never randomly rolled')
    assert(civilians.every(cell => cell.unit?.teamID === 0 && cell.unit.health === 5), 'all civilians start allied at 5 HP')
    assert(enemies(game).length === army, `${difficulty}/${roll}: inclusive initial army ${army}`)
    assert(enemies(game).every(cell => cell.unit!.unitID === Math.floor(roll * 5) && cell.unit!.health === UNIT_STATS[cell.unit!.unitID].health), 'ordinary enemy roles and full HP use injected RNG')
    assert(enemies(game).every(cell => cell.unit!.unitID !== 4 || cell.unit!.darts === 3), 'enemy Medics retain three darts')
    assert(game.map.every(row => row.slice(0, 3).every(cell => cell.unit?.teamID !== 1)), 'initial army stays outside deployment quarter')
    assert(game.map[0][0].unit?.unitID === 0 && game.map[1][0].unit?.unitID === 1 && game.map[0][2].buildingHealth === 4, 'original allies and buildings preserved')
    assert(JSON.stringify(map) === original, 'source scenario unchanged')
    assert(missionText(game).includes(['Facile', 'Moyen', 'Difficile'][difficulty - 1]) && missionText(game).includes(`/ ${limit}`), 'HUD identifies actual difficulty and duration')
    assert(missionObjective(game).includes(`${count}/${count}`) && missionObjective(game).includes(`Tenir ${limit} tours`), 'HUD uses actual civilian target and duration')
    quiet(game)
    tick(game, () => 1 - roll - .000001)
    assert(game.mission.turnLimit === limit && game.mission.civilianCount === count && game.mission.difficulty === difficulty, 'parameters never reroll on a later turn')
  }
})

test('timed civilian calendars preserve announcements and require the exact final complete round', () => {
  for (const [difficulty, limit, calendar, low, high] of [
    [1, 15, [4, 8, 12], 1, 3],
    [2, 20, [4, 8, 12, 16], 2, 4],
    [3, 25, [4, 8, 12, 16, 20, 24], 3, 5],
  ] as const) {
    const game = create(difficulty, 0, field(), 'defend-civilians-timed')
    quiet(game)
    let waveIndex = 0
    while (game.completedRounds < limit) {
      const turn = game.playerTurn
      const announced = calendar.some(arrival => arrival === turn + 1)
      const count = waveIndex % 2 ? high : low
      assert(game.winner === null && game.mission.nextWaveTurn === (calendar.find(arrival => arrival > turn) ?? null), `${difficulty}/${turn}: no early victory or extra scheduled wave`)
      assert(game.mission.spawns.length === (announced ? count : 0), 'only the preceding player turn announces the independently rolled wave')
      const countdown = missionCountdowns(game)!
      assert(countdown.end.includes(`${limit - game.completedRounds} tour`) && countdown.imminent === announced, 'remaining full rounds and urgency match engine state')
      assert(Reflect.get(countdown, 'calendar') === `Renforts : tours ${calendar.join(' / ')}`, 'HUD keeps the full active civilian calendar, including after the last wave')
      const arrivals = structuredClone(game.mission.spawns)
      if (announced) {
        assert(arrivals.every(spawn => spawn.unitID === (waveIndex % 2 ? 4 : 0)), 'wave types reroll independently')
        assert(new Set(arrivals.map(spawn => JSON.stringify(spawn.position))).size === count, 'announcement positions distinct')
        waveIndex++
      }
      quiet(game)
      assert(endTurn(game) && game.winner === null, 'ending player phase alone never wins survival')
      assert(JSON.stringify(game.mission.spawns) === JSON.stringify(arrivals), 'ending player phase keeps announced types and positions')
      runEnemyTurn(game, () => waveIndex % 2 ? .99999 : 0)
      if (announced) {
        assert(enemies(game).length === count + 1, 'all announced arrivals occur once at start of next player turn')
        for (const { position, unitID } of arrivals) {
          const unit = game.map[position.row][position.column].unit
          assert(unit?.teamID === 1 && unit.unitID === unitID && unit.health === UNIT_STATS[unitID].health, 'announced type and position do not reroll on arrival')
          assert(unitID !== 4 || unit.darts === 3, 'reinforced Medics retain three darts')
        }
      }
      const snapshot = JSON.stringify(game)
      runEnemyTurn(game)
      assert(JSON.stringify(game) === snapshot, 'repeated enemy-turn processing cannot duplicate arrivals')
    }
    assert(game.winner === 0 && game.resultReason === 'defense' && game.completedRounds === limit, 'win after exactly 15/20/25 complete rounds')
    assert(matchStatus(game).includes(`${limit} tours`), 'result message uses actual survival duration')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && missionCountdowns(game) === null && !endTurn(game), 'terminal result cancels all wave state and freezes play')
  }
})

test('a surviving timed civilian remains controllable and keeps the mission alive without soldiers', () => {
  for (const difficulty of [1, 2, 3]) {
    const game = create(difficulty, 0, field(), 'defend-civilians-timed')
    quiet(game)
    const positions = game.map.flatMap((row, r) => row.flatMap((cell, c) => cell.unit?.unitID === 5 ? [{ row: r, column: c }] : []))
    for (const cell of game.map.flat()) if (cell.unit?.teamID === 0 && cell.unit.unitID <= 4) cell.unit = null
    for (const position of positions.slice(1)) game.map[position.row][position.column].unit = null
    const survivor = game.map[positions[0].row][positions[0].column].unit!
    const to = { row: positions[0].row - 1, column: positions[0].column }
    assert(moveUnit(game, positions[0], to) && game.map[to.row][to.column].unit === survivor, 'Civil can really move with normal commands')
    tick(game)
    assert(game.winner === null && missionObjective(game).includes(`1/${4 - difficulty}`), 'partial civilian losses and loss of all soldiers do not defeat the mission')
    game.map[to.row][to.column].unit = null
    tick(game)
    assert(game.winner === 1 && game.resultReason === 'civilians', 'last civilian loss defeats even without any soldiers')
  }
})

test('timed civilian victory and defeat cancel future or announced waves with defeat priority', () => {
  for (const difficulty of [1, 2, 3]) for (const announced of [false, true]) for (const lostCivilians of [false, true]) {
    const game = create(difficulty, 0, field(), 'defend-civilians-timed')
    quiet(game)
    if (announced) { tick(game); tick(game) }
    assert(game.mission.nextWaveTurn === 4 && Boolean(game.mission.spawns.length) === announced, 'future/announced wave exists before resolution')
    for (const cell of enemies(game)) cell.unit = null
    if (lostCivilians) {
      for (const cell of game.map.flat()) if (cell.unit?.unitID === 5) cell.unit = null
      game.completedRounds = game.mission.turnLimit!
    }
    settle(game)
    assert(game.winner === (lostCivilians ? 1 : 0) && game.resultReason === (lostCivilians ? 'civilians' : 'elimination'), 'last civilian loss beats simultaneous elimination and deadline victory')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && !endTurn(game), 'all remaining announcements and arrivals canceled')
    const snapshot = JSON.stringify(game)
    runEnemyTurn(game)
    assert(JSON.stringify(game) === snapshot, 'terminal result immutable')
  }
})

test('last timed civilian dying during final enemy phase cannot win the survival deadline', () => {
  for (const [difficulty, limit] of [[1, 15], [2, 20], [3, 25]]) {
    const game = create(difficulty, 0, field(), 'defend-civilians-timed')
    quiet(game)
    const civilians = game.map.flat().filter(cell => cell.unit?.unitID === 5)
    for (const cell of civilians.slice(1)) cell.unit = null
    Object.assign(civilians[0].unit!, { health: 1, poisonDamage: 1, poisonTurns: 1 })
    game.playerTurn = limit
    game.completedRounds = limit - 1
    tick(game)
    assert(game.winner === 1 && game.resultReason === 'civilians', 'lethal final-phase poison defeats before survival result')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length, 'defeat clears every pending wave')
  }
})

test('civilian waves keep blocked-cell damage and stop when the last civilian blocks a lethal arrival', () => {
  for (const lethal of [false, true]) {
    const game = create(3, 0, field(), 'defend-civilians-timed')
    quiet(game)
    tick(game); tick(game)
    assert(game.mission.spawns.length === 3, 'Hard announces minimum three arrivals on turn 3')
    const position = game.mission.spawns[0].position
    const civilianCell = game.map.flat().find(cell => cell.unit?.unitID === 5)!
    const civilian = civilianCell.unit!
    civilianCell.unit = null
    game.map[position.row][position.column].unit = civilian
    if (lethal) civilian.health = 1
    tick(game)
    assert(civilian.health === (lethal ? 0 : 4), 'blocking costs exactly 1 HP')
    assert(game.winner === (lethal ? 1 : null), 'only lethal last-civilian block defeats')
    assert(enemies(game).length === (lethal ? 1 : 3), 'remaining arrivals canceled on defeat, otherwise continue')
    assert(game.waveReport.some(line => line.includes('blocage')), 'blocking feedback preserved')
    if (lethal) assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length, 'no warning or arrival remains after defeat')
  }
  const reduced = create(3, 0, field(), 'defend-civilians-timed')
  quiet(reduced)
  for (const row of reduced.map) for (const cell of row) if (!cell.unit && !cell.buildingID) cell.groundTypeID = 4
  reduced.map[3][3].groundTypeID = 2
  tick(reduced); tick(reduced)
  assert(reduced.mission.spawns.length === 1, 'capacity rules still reduce a wave to available cells')
})

test('generated maps fit the civilian army and all civilians without replacing existing allies', () => {
  for (const [difficulty, count, army] of [[1, 3, 4], [2, 2, 5], [3, 1, 7]]) for (let seed = 1; seed <= 12; seed++) {
    let state = seed
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296)
    const game = create(difficulty, .99999, createScenario(10, 12, null, random), 'defend-civilians-timed')
    assert(enemies(game).length === army && game.map.flat().filter(cell => cell.unit?.unitID === 5).length === count, `${difficulty}/${seed}: full army and civilian target fit`)
    assert(game.map.flat().filter(cell => cell.unit?.teamID === 0 && cell.unit.unitID <= 4).length === 5, 'all original allied classes preserved')
  }
})

test('unlimited civilian difficulties fix 3/2/1 civilians and roll inclusive 3–5/5–7/7–9 armies', () => {
  for (const [difficulty, roll, count, army] of [
    [1, 0, 3, 3], [1, .5, 3, 4], [1, .99999, 3, 5],
    [2, 0, 2, 5], [2, .5, 2, 6], [2, .99999, 2, 7],
    [3, 0, 1, 7], [3, .5, 1, 8], [3, .99999, 1, 9],
  ]) {
    const map = field(), original = JSON.stringify(map)
    const game = create(difficulty, roll, map, 'defend-civilians-unlimited')
    const civilians = game.map.flat().filter(cell => cell.unit?.unitID === 5)
    assert(game.mission.difficulty === difficulty, `level ${difficulty}: selected difficulty stored`)
    assert(game.mission.civilianCount === count && civilians.length === count, `level ${difficulty}: exactly ${count} civilians regardless of RNG`)
    assert(civilians.every(cell => cell.unit?.teamID === 0 && cell.unit.health === 5), 'all civilians are allied and start with 5 HP')
    assert(enemies(game).length === army, `level ${difficulty}: exactly ${army} initial enemies`)
    assert(game.map.every(row => row.slice(0, 3).every(cell => cell.unit?.teamID !== 1)), 'enemies stay outside the allied deployment quarter')
    assert(game.map[0][0].unit?.unitID === 0 && game.map[1][0].unit?.unitID === 1 && game.map[0][2].buildingHealth === 4, 'soldiers and buildings preserved')
    assert(enemies(game).every(cell => cell.groundTypeID !== 4 && cell.groundTypeID !== 1 && !cell.buildingID), 'initial enemies occupy legal free terrain')
    assert(JSON.stringify(map) === original, 'input scenario is not mutated')
  }
})

test('unlimited civilian armies use all five ordinary enemy roles with their health and Medic darts', () => {
  for (const difficulty of [1, 2, 3]) for (const [roll, unitID, health] of [[0, 0, 5], [.2, 1, 7], [.4, 2, 6], [.6, 3, 10], [.8, 4, 4]]) {
    const game = create(difficulty, roll, field(), 'defend-civilians-unlimited')
    assert(enemies(game).every(cell => cell.unit?.unitID === unitID && cell.unit.health === health), 'injected RNG chooses an ordinary type at its full health')
    if (unitID === 4) assert(enemies(game).every(cell => cell.unit?.darts === 3), 'every enemy Medic starts with three darts')
  }
})

test('unlimited civilians keep their parameters for 30 complete rounds with no deadline or waves', () => {
  for (const [difficulty, count] of [[1, 3], [2, 2], [3, 1]]) {
    const game = create(difficulty, .99999, field(), 'defend-civilians-unlimited')
    quiet(game)
    for (let round = 0; round < 30; round++) {
      tick(game, () => round % 2 ? 0 : .99999)
      assert(game.winner === null && game.completedRounds === round + 1 && game.mission.turnLimit === null, 'battle remains playable beyond timed mission deadlines')
      assert(game.mission.difficulty === difficulty && game.mission.civilianCount === count, 'initial difficulty and civilian count never reroll')
      assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && missionCountdowns(game) === null, 'no wave schedule, warning or countdown')
      assert(enemies(game).length === 1 && !game.waveReport.length, 'no reinforcements appear')
    }
    assert(missionText(game).includes(['Facile', 'Moyen', 'Difficile'][difficulty - 1]) && missionText(game).includes('Sans limite de tours'), 'HUD shows actual difficulty and unlimited turns')
    assert(missionObjective(game).includes(`${count}/${count}`) && missionObjective(game).includes('Éliminer tous les ennemis'), 'HUD shows actual civilian count and elimination goal')
  }
})

test('last unlimited civilian remains controllable after partial losses and loss of every soldier', () => {
  for (const difficulty of [1, 2, 3]) {
    const game = create(difficulty, 0, field(), 'defend-civilians-unlimited')
    quiet(game)
    const positions = game.map.flatMap((row, r) => row.flatMap((cell, c) => cell.unit?.unitID === 5 ? [{ row: r, column: c }] : []))
    for (const cell of game.map.flat()) if (cell.unit?.teamID === 0 && cell.unit.unitID <= 4) cell.unit = null
    for (const position of positions.slice(1)) game.map[position.row][position.column].unit = null
    const survivor = game.map[positions[0].row][positions[0].column].unit!
    const to = { row: positions[0].row - 1, column: positions[0].column }
    assert(moveUnit(game, positions[0], to) && game.map[to.row][to.column].unit === survivor, 'last Civil really moves using normal commands')
    tick(game)
    assert(game.winner === null && missionObjective(game).includes(`1/${4 - difficulty}`), 'one Civil and one enemy keep the mission active without soldiers')
    for (const cell of enemies(game)) cell.unit = null
    tick(game)
    assert(game.winner === 0 && game.resultReason === 'elimination', 'last Civil also permits victory without soldiers')
  }
})

test('unlimited civilian defeat takes priority over elimination and ignores surviving soldiers', () => {
  for (const difficulty of [1, 2, 3]) for (const lostCivilians of [false, true]) for (const lostEnemies of [false, true]) {
    const game = create(difficulty, 0, field(), 'defend-civilians-unlimited')
    quiet(game)
    const civilians = game.map.flat().filter(cell => cell.unit?.unitID === 5)
    for (const cell of civilians.slice(lostCivilians ? 0 : 1)) cell.unit = null
    if (lostEnemies) for (const cell of enemies(game)) cell.unit = null
    settle(game)
    const winner = lostCivilians ? 1 : lostEnemies ? 0 : null
    assert(game.winner === winner && game.resultReason === (lostCivilians ? 'civilians' : lostEnemies ? 'elimination' : null), 'civilian loss defeats even with soldiers alive and all enemies dead; otherwise one survivor suffices')
    if (winner !== null) {
      assert(!endTurn(game) && game.mission.nextWaveTurn === null && !game.mission.spawns.length, 'terminal mission freezes turns and has no pending waves')
      const snapshot = JSON.stringify(game)
      runEnemyTurn(game)
      assert(JSON.stringify(game) === snapshot, 'terminal result remains immutable')
    }
  }
})

test('one real grenade killing the last unlimited Civil and last enemy resolves as defeat', () => {
  for (const difficulty of [1, 2, 3]) {
    const game = create(difficulty, 0, field(), 'defend-civilians-unlimited')
    quiet(game)
    const civilians = game.map.flat().filter(cell => cell.unit?.unitID === 5)
    const survivor = civilians[0].unit!
    for (const cell of civilians) cell.unit = null
    survivor.health = 1
    game.map[3][2].unit = survivor
    const enemy = game.map[7][11].unit!
    game.map[7][11].unit = null
    enemy.health = 1
    game.map[3][3].unit = enemy
    Object.assign(game.map[1][0].unit!, { unitID: 2, health: 6, moved: true })
    assert(attackOutcome(game, { row: 1, column: 0 }, { row: 3, column: 3 }) !== null, 'real grenade attack executes')
    assert(!game.map[3][2].unit && !game.map[3][3].unit && game.map[1][0].unit, 'same blast kills both final targets while a soldier survives')
    assert(game.winner === 1 && game.resultReason === 'civilians', 'last civilian loss beats simultaneous elimination')
  }
})

test('generated maps fit unlimited civilian difficulties without replacing existing allies', () => {
  for (const [difficulty, count, army] of [[1, 3, 5], [2, 2, 7], [3, 1, 9]]) for (let seed = 1; seed <= 12; seed++) {
    let state = seed
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296)
    const game = create(difficulty, .99999, createScenario(10, 12, null, random), 'defend-civilians-unlimited')
    assert(enemies(game).length === army && game.map.flat().filter(cell => cell.unit?.unitID === 5).length === count, `${difficulty}/${seed}: full army and civilian target fit`)
    assert(game.map.flat().filter(cell => cell.unit?.teamID === 0 && cell.unit.unitID <= 4).length === 5, 'all original allied classes preserved')
  }
})

// Advance the real round and reinforcement lifecycle without tactical combat.
function bossTick(game: Game, roll = 0) {
  assert(endTurn(game), 'mini-boss player turn ends')
  game.enemyIntents = []
  runEnemyTurn(game, () => roll)
}
const miniBoss = (game: Game) => enemies(game).find(cell => cell.unit!.unitID >= 7)!.unit!

test('mini-boss levels roll both guard bounds for every variant with instance-specific maximum PV', () => {
  for (const [difficulty, hp, low, high] of [[1, 10, 3, 6], [2, 15, 4, 7], [3, 20, 5, 7]] as const) {
    for (const variant of [7, 8, 9]) for (const [roll, count] of [[0, low], [.99999, high]]) {
      let draw = 0
      const draws = [0, roll, 0, (variant - 7) / 3 + .01]
      const game = createGame(field(), () => draws[draw++] ?? roll, false, 'mini-boss', difficulty)
      const boss = miniBoss(game)
      assert(enemies(game).filter(cell => cell.unit!.unitID >= 7).length === 1 && boss.unitID === variant, 'exactly one requested random variant')
      assert(game.mission.difficulty === difficulty && boss.health === hp && Reflect.get(boss, 'maxHealth') === hp, `${difficulty}/${variant}: full instance maximum ${hp}`)
      const guards = enemies(game).filter(cell => cell.unit!.guard)
      assert(guards.length === count && guards.every(cell => cell.unit!.unitID <= 4 && cell.unit!.health === UNIT_STATS[cell.unit!.unitID].health), 'inclusive initial guard bounds exclude boss')
      assert(game.mission.turnLimit === null && game.winner === null, 'unlimited active mission')
      assert(missionText(game).includes(['Facile', 'Moyen', 'Difficile'][difficulty - 1]), 'HUD has selected difficulty')
      assert(missionObjective(game).includes(`${hp}/${hp} PV`) && missionObjective(game).includes(`${count} gardes`), 'HUD has actual maximum and guards')
      boss.health--
      assert(missionObjective(game).includes(`${hp - 1}/${hp} PV`), 'damaged boss keeps maximum')
    }
  }
  const easy = create(undefined, 0, field(), 'mini-boss')
  assert(easy.mission.difficulty === 1 && miniBoss(easy).health === 10 && enemies(easy).filter(cell => cell.unit!.guard).length === 3, 'omitted level defaults to Easy')
  assert(UNIT_STATS.slice(7, 10).every(stats => stats.health === 10), 'shared mini-boss statistics remain unchanged')
})

test('mini-boss wave schedules use exact player turns, fixed sizes and ordinary roles without deadlines', () => {
  for (const difficulty of [1, 2, 3]) for (const role of [0, 1, 2, 3, 4]) {
    const game = create(difficulty, 0, field(), 'mini-boss')
    const initial = enemies(game).length
    let arrived = 0
    for (let turn = 1; turn <= 16; turn++) {
      const next = difficulty === 1 || difficulty === 2 && turn >= 5 ? null : difficulty === 2 ? 5 : Math.floor(turn / 5) * 5 + 5
      assert(game.playerTurn === turn && game.mission.nextWaveTurn === next, `${difficulty}/${turn}: exact next arrival`)
      const announced = next !== null && next === turn + 1
      assert(game.mission.spawns.length === (announced ? 3 : 0), `${difficulty}/${turn}: precisely three warnings only one turn before`)
      assert(game.mission.spawns.every(spawn => spawn.unitID === role), 'all ordinary roles use existing random selection')
      const countdown = missionCountdowns(game)
      assert(game.mission.turnLimit === null && !countdown?.ending && !countdown?.end.includes('Fin de partie'), 'unlimited mission never has a deadline')
      if (next === null) assert(countdown === null, 'no countdown after single wave or throughout Easy')
      else assert(countdown?.end.includes(difficulty === 2 ? 'tour 5' : 'tous les 5 tours'), 'calendar distinguishes single and recurring waves')
      if (turn === 16) break
      bossTick(game, (role + .01) / 5)
      if (difficulty > 1 && (turn + 1 === 5 || difficulty === 3 && (turn + 1) % 5 === 0)) arrived += 3
      assert(enemies(game).length === initial + arrived, `${difficulty}/${turn + 1}: exactly scheduled arrivals and no extra wave`)
    }
  }
})

test('mini-boss blocked arrivals retain damage and cancellation, including defeat during a wave', () => {
  for (const lethal of [false, true]) {
    const game = create(3, 0, field(), 'mini-boss')
    while (game.playerTurn < 4) bossTick(game)
    assert(game.mission.spawns.length === 3, 'three arrivals announced before blocking')
    const position = game.mission.spawns[0].position
    const ally = game.map[0][0].unit!
    game.map[0][0].unit = null
    if (lethal) game.map[1][0].unit = null
    ally.health = lethal ? 1 : 5
    game.map[position.row][position.column].unit = ally
    const count = enemies(game).length
    bossTick(game)
    if (lethal) {
      assert(game.winner === 1 && game.resultReason === 'elimination' && enemies(game).length === count, 'last ally lost stops remaining arrivals')
      assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && missionCountdowns(game) === null, 'defeat clears pending wave and warnings')
    } else {
      assert(ally.health === 4 && enemies(game).length === count + 2 && game.waveReport.some(message => message.includes('Renfort annulé')), 'blocked spawn costs one PV, no replacement')
      assert(game.mission.nextWaveTurn === 10, 'recurring calendar continues after cancellation')
    }
  }
})

test('mini-boss result rules retain surviving enemies, secondary building failures and defeat precedence', () => {
  for (const difficulty of [1, 2, 3]) for (const outcome of ['boss', 'allies', 'both', 'buildings']) {
    const game = create(difficulty, 0, field(), 'mini-boss')
    game.secondaryObjective.id = 'no-building-loss'
    if (difficulty > 1) while (game.playerTurn < 4) bossTick(game)
    if (outcome === 'boss' || outcome === 'both') for (const cell of enemies(game)) if (cell.unit!.unitID >= 7) cell.unit = null
    if (outcome === 'allies' || outcome === 'both') for (const cell of game.map.flat()) if (cell.unit?.teamID === 0) cell.unit = null
    if (outcome === 'buildings') {
      game.map[0][1].unit = { unitID: 1, teamID: 0, health: 7, moved: true, attacked: false }
      assert(attackOutcome(game, { row: 0, column: 1 }, { row: 0, column: 2 }), 'first building strike')
      game.map[0][1].unit!.attacked = false
      assert(attackOutcome(game, { row: 0, column: 1 }, { row: 0, column: 2 }), 'building destroyed')
      assert(game.winner === null && game.secondaryObjective.failed, 'building loss fails secondary without ending principal')
      continue
    }
    game.turn = 1
    game.enemyIntents = []
    runEnemyTurn(game, () => 0)
    assert(game.winner === (outcome === 'boss' ? 0 : 1), 'boss victory only while allies survive; simultaneous defeat has priority')
    assert(enemies(game).some(cell => cell.unit!.guard), 'surviving guards do not block result')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && missionCountdowns(game) === null && !endTurn(game), 'terminal result cancels future waves and freezes turns')
    if (outcome === 'boss') assert(missionObjective(game).includes(`0/${[10, 15, 20][difficulty - 1]} PV`), 'HUD retains maximum after boss death')
  }
  const deployment = createGame(field(), () => 0, true, 'mini-boss', 3)
  assert(deployment.winner === null && deployment.pendingDeployment.length === 2 && miniBoss(deployment).health === 20, 'pending allied deployment prevents premature defeat')
})

test('mini-boss victory after a wave ignores surviving reinforcements', () => {
  for (const difficulty of [2, 3]) {
    const game = create(difficulty, 0, field(), 'mini-boss')
    while (game.playerTurn < 5) bossTick(game)
    assert(enemies(game).filter(cell => cell.unit!.unitID <= 4 && !cell.unit!.guard).length === 3, 'three reinforcements actually arrived')
    for (const cell of enemies(game)) if (cell.unit!.unitID >= 7) cell.unit = null
    game.turn = 1
    game.enemyIntents = []
    runEnemyTurn(game, () => 0)
    assert(game.winner === 0 && enemies(game).length > 3, 'guards and arrived reinforcements do not prevent boss victory')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && missionCountdowns(game) === null, 'victory cancels any later waves')
  }
})

test('Medic heals an injured enemy mini-boss to its actual maximum and never above it', () => {
  for (const [difficulty, maximum] of [[2, 15], [3, 20]]) {
    const game = create(difficulty, 0, field(), 'mini-boss')
    const boss = miniBoss(game)
    for (const cell of enemies(game)) cell.unit = null
    game.map[3][3].unit = boss
    game.map[3][2].unit = { unitID: 4, teamID: 1, health: 4, moved: true, attacked: false, darts: 3 }
    game.turn = 1
    boss.health = maximum - 1
    assert(attackableCells(game, { row: 3, column: 2 }).some(position => position.row === 3 && position.column === 3), 'injured boss above 10 PV remains healable')
    const healed = attackOutcome(game, { row: 3, column: 2 }, { row: 3, column: 3 })
    assert(healed?.effects[0].healing === 1 && boss.health === maximum, 'healing clamps to instance maximum')
    assert(!attackableCells(game, { row: 3, column: 2 }).some(position => position.row === 3 && position.column === 3), 'full-health boss is not a heal target')
  }
})

test('maximum mini-boss armies fit generated maps while keeping guards near their safe boss', () => {
  for (const difficulty of [1, 2, 3]) for (let seed = 1; seed <= 8; seed++) {
    let state = seed
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296)
    const game = create(difficulty, .99999, createScenario(10, 12, null, random), 'mini-boss')
    const cells = game.map.flatMap((row, r) => row.flatMap((cell, column) => cell.unit?.teamID === 1 ? [{ cell, row: r, column }] : []))
    const boss = cells.find(({ cell }) => cell.unit!.unitID >= 7)!
    const guards = cells.filter(({ cell }) => cell.unit!.guard)
    assert(guards.length === [6, 7, 7][difficulty - 1], `${difficulty}/${seed}: entire high-bound guard group placed`)
    assert(guards.every(position => Math.abs(position.row - boss.row) + Math.abs(position.column - boss.column) <= 3), 'guards retain their initial radius')
    for (const [row, column] of [[boss.row - 1, boss.column], [boss.row + 1, boss.column], [boss.row, boss.column - 1], [boss.row, boss.column + 1]]) {
      const neighbor = game.map[row]?.[column]
      assert(!neighbor || neighbor.groundTypeID !== 1 || neighbor.buildingID === 3, 'boss retains safe placement away from open water')
    }
  }
})


test('assault difficulties initialize inclusive armies and full target maxima without mutating the source', () => {
  for (const [difficulty, health, low, high, interval] of [[1, 10, 3, 5, 5], [2, 15, 4, 6, 4], [3, 20, 5, 7, 4]]) {
    for (const [roll, count] of [[0, low], [.999999, high]]) {
      const map = field(), original = JSON.stringify(map)
      const game = create(difficulty, roll, map, 'destroy-building')
      const target = game.mission.targetBuilding!
      assert(game.mission.difficulty === difficulty && game.mission.targetBuildingMaxHealth === health, 'selected level stores its fixed maximum')
      assert(game.map[target.row][target.column].buildingHealth === health && target.column >= 9, 'full-health target is in enemy quarter')
      assert(enemies(game).length === count && enemies(game).every(cell => cell.unit!.teamID === 1 && cell.unit!.health === UNIT_STATS[cell.unit!.unitID].health), 'inclusive initial count and normal full-health roles')
      assert(game.map.every(row => row.slice(0, 3).every(cell => cell.unit?.teamID !== 1)), 'army does not occupy allied deployment quarter')
      assert(game.mission.turnLimit === null && game.mission.nextWaveTurn === interval, 'unlimited mission schedules its first wave')
      assert(missionObjective(game).includes(`${health}/${health} PV`) && missionText(game).includes(['Facile', 'Moyen', 'Difficile'][difficulty - 1]), 'HUD reports actual maximum and level')
      assert(JSON.stringify(map) === original, 'scenario remains reusable for restart')
    }
    for (const [roll, role] of [[0, 0], [.2, 1], [.4, 2], [.6, 3], [.8, 4]]) {
      const game = create(difficulty, roll, field(), 'destroy-building')
      assert(enemies(game).every(cell => cell.unit!.unitID === role), 'initial ordinary roles are independent draws with duplicates allowed')
    }
    const deployment = createGame(field(), () => 0, true, 'destroy-building', difficulty as 1 | 2 | 3)
    assert(deployment.winner === null && deployment.pendingDeployment.length === 2, 'pending deployment never causes premature defeat')
  }
})

// Isolate mission timing from combat while preserving the real turn/wave lifecycle.
function assaultTick(game: Game, roll = 0) {
  for (const cell of enemies(game)) cell.unit = null
  assert(endTurn(game), 'assault player turn ends')
  game.enemyIntents = []
  runEnemyTurn(game, () => roll)
}

test('assault levels announce and spawn inclusive recurring waves on exact turns beyond turn 20', () => {
  for (const [difficulty, interval, low, high] of [[1, 5, 2, 3], [2, 4, 3, 4], [3, 4, 4, 5]]) for (const [roll, count, role] of [[0, low, 0], [.999999, high, 4]]) {
    const game = create(difficulty, roll, field(), 'destroy-building')
    for (let turn = 1; turn <= 26; turn++) {
      const warning = (turn + 1) % interval === 0
      const next = Math.floor(turn / interval) * interval + interval
      assert(game.playerTurn === turn && game.mission.nextWaveTurn === next, `${difficulty}/${turn}: exact next arrival`)
      assert(game.winner === null && game.mission.turnLimit === null, 'empty enemy roster cannot win or impose a deadline')
      assert(game.mission.spawns.length === (warning ? count : 0), 'only the full preceding player turn has warning markers')
      assert(game.mission.spawns.every(spawn => spawn.unitID === role), 'announced ordinary types use independent RNG')
      const countdown = missionCountdowns(game)!
      assert(countdown.end.includes(`tous les ${interval} tours`) && !countdown.ending && !countdown.end.includes('Fin de partie'), 'HUD cadence follows selected level without a deadline')
      assert(countdown.imminent === warning && countdown.wave.includes(`dans ${next - turn} tour`), 'countdown and urgency match actual date')
      if (warning) assert(countdown.announcement.includes(`${count} ennemis`) && countdown.announcement.includes('1 PV'), 'warning includes actual count and blocking damage')
      const announced = structuredClone(game.mission.spawns)
      assaultTick(game, roll)
      assert(enemies(game).length === announced.length, 'exact announced count arrives, none on other turns')
      for (const { position, unitID } of announced) {
        const unit = game.map[position.row][position.column].unit
        assert(unit?.teamID === 1 && unit.unitID === unitID && unit.health === UNIT_STATS[unitID].health, 'each announced position and full-health role is preserved')
      }
    }
  }
})

test('assault results preserve defeat precedence, target exclusion and pending-wave cancellation at every level', () => {
  for (const difficulty of [1, 2, 3]) for (const late of [false, true]) for (const outcome of ['target', 'allies', 'both']) {
    const game = create(difficulty, 0, field(), 'destroy-building')
    const interval = difficulty === 1 ? 5 : 4
    const warning = late ? interval * 6 - 1 : interval - 1
    while (game.playerTurn < warning) assaultTick(game)
    assert(game.mission.spawns.length > 0, 'result begins with a pending early or late wave')
    const target = game.mission.targetBuilding!
    assert(protectedBuildings(game).length === 1 && protectedBuildings(game)[0].position.column === 2, 'only ordinary building is counted while target lives')
    if (outcome !== 'allies') game.map[target.row][target.column].buildingHealth = 0
    assert(protectedBuildings(game).length === 1, 'target destruction does not change secondary building counts')
    game.secondaryObjective.id = 'no-building-loss'
    game.map[7][11].unit = { unitID: 3, teamID: 1, health: 10, moved: false, attacked: false }
    if (outcome !== 'target') for (const cell of game.map.flat()) if (cell.unit?.teamID === 0) cell.unit = null
    game.turn = 1
    game.enemyIntents = []
    runEnemyTurn(game, () => 0)
    assert(game.winner === (outcome === 'target' ? 0 : 1) && !game.secondaryObjective.failed, 'target victory ignores enemies and building bonus, while simultaneous allied loss loses')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && missionCountdowns(game) === null, 'both results clear pending markers, announcements and future waves')
    const snapshot = JSON.stringify(game)
    runEnemyTurn(game)
    assert(!endTurn(game) && JSON.stringify(game) === snapshot, 'terminal mission cannot advance or spawn another enemy')
  }
})

test('ordinary buildings still fail assault secondary goals while striking the enemy target does not', () => {
  for (const difficulty of [1, 2, 3]) for (const ordinary of [false, true]) {
    const game = create(difficulty, 0, field(), 'destroy-building')
    game.secondaryObjective.id = 'perfect-buildings'
    const target = ordinary ? { row: 0, column: 2 } : game.mission.targetBuilding!
    const from = { row: target.row + 1, column: target.column }
    game.map[from.row][from.column].unit = { unitID: 1, teamID: ordinary ? 1 : 0, health: 7, moved: true, attacked: false }
    if (ordinary) game.map[target.row][target.column].buildingHealth = 3
    game.turn = ordinary ? 1 : 0
    assert(attackOutcome(game, from, target), 'real building attack resolves')
    assert(game.secondaryObjective.failed === ordinary, 'only ordinary building damage affects secondary goal')
    assert(protectedBuildings(game).length === (ordinary ? 0 : 1), 'ordinary destruction changes protected count, enemy target never does')
  }
})

test('all assault levels retain reduced waves, blocking cost and lethal cancellation', () => {
  for (const difficulty of [1, 2, 3]) for (const mode of ['empty', 'one-cell', 'block', 'lethal']) {
    const game = create(difficulty, 0, field(), 'destroy-building')
    const interval = difficulty === 1 ? 5 : 4
    while (game.playerTurn < interval - 2) assaultTick(game)
    if (mode === 'empty' || mode === 'one-cell') {
      for (const cell of enemies(game)) cell.unit = null
      for (const row of game.map) for (const cell of row) if (!cell.unit && cell.buildingHealth === null) cell.groundTypeID = 4
      if (mode === 'one-cell') game.map[3][5].groundTypeID = 2
    }
    assaultTick(game)
    const announced = structuredClone(game.mission.spawns)
    if (mode === 'empty' || mode === 'one-cell') assert(announced.length === (mode === 'empty' ? 0 : 1), 'wave respects available capacity')
    else {
      const ally = game.map[0][0].unit!
      game.map[0][0].unit = null
      game.map[announced[0].position.row][announced[0].position.column].unit = ally
      if (mode === 'lethal') { ally.health = 1; game.map[1][0].unit = null }
    }
    assert(endTurn(game), 'announced turn ends')
    game.enemyIntents = []
    runEnemyTurn(game, () => 0)
    if (mode === 'lethal') assert(game.winner === 1 && game.waveReport.length === 1 && enemies(game).length === 0 && game.mission.nextWaveTurn === null, 'last allied blocker loses and cancels remaining wave')
    else {
      assert(game.winner === null && game.mission.nextWaveTurn === interval * 2, 'reduced/blocked waves keep fixed cadence')
      if (mode === 'block') {
        const first = announced[0].position
        assert(game.map[first.row][first.column].unit?.health === 4 && enemies(game).length === announced.length - 1, 'blocked enemy cancelled for one damage without replacement')
      } else assert(enemies(game).length === announced.length, 'available members arrive')
    }
  }
})

test('maximum assault armies fit generated maps and reset cleanly when levels change', () => {
  for (const difficulty of [1, 2, 3]) for (let seed = 1; seed <= 12; seed++) {
    let state = seed
    const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296)
    const map = createScenario(10, 12, null, random)
    const game = create(difficulty, .999999, map, 'destroy-building')
    assert(enemies(game).length === [5, 6, 7][difficulty - 1], `${difficulty}/${seed}: full high-bound starting army`)
    const target = game.mission.targetBuilding!
    game.map[target.row][target.column].buildingHealth = 1
    const restarted = create(difficulty, 0, map, 'destroy-building')
    assert(restarted.mission.targetBuildingMaxHealth === [10, 15, 20][difficulty - 1], 'restart restores selected maximum')
    const changed = create(difficulty === 3 ? 1 : difficulty + 1, 0, map, 'destroy-building')
    assert(changed.mission.targetBuildingMaxHealth === [15, 20, 10][difficulty - 1] && changed.mission.nextWaveTurn === (difficulty === 3 ? 5 : 4), 'new level uses its own health and first arrival')
  }
})

if (failures) throw new Error(`${failures} difficulty checks failed`)
