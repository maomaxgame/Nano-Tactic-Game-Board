import { createGame, endTurn, moveUnit, runEnemyTurn, canStartBattle, deployUnit, deploymentCells, attackOutcome, attackForecast, attackRange, reachableCells, enemyAttackPreviews, enemyTurnActions, UNIT_STATS, type Game, type Position } from './game.js'
import { chooseCell, missionObjective, missionText, missionCountdowns, matchStatus, enemyHoverPreview } from './interaction.js'
import * as engine from './game.js'
import type { Cell, UnitID, TeamID } from './map.js'
import { createScenario } from './map.js'
import { OBJECTIVES } from './objectives.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) } catch (error) { failures++; console.error(`✗ ${name}: ${String(error)}`) }
}
const p = (row: number, column: number) => ({ row, column })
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
function mission(id: string, roll = 0, deployment = false): Game {
  const game = Reflect.apply(createGame, null, [field(), () => roll, deployment, id]) as Game
  if (id.startsWith('defend-') || id === 'destroy-building' || id === 'escort') {
    // Isolate result and timing checks from the newly randomized starting army.
    for (const cell of game.map.flat()) if (cell.unit?.teamID === 1) cell.unit = null
    game.map[7][11].unit = { unitID: 3, teamID: 1, health: 10, moved: false, attacked: false }
    game.enemyIntents = []
  }
  if (id === 'escort' && !deployment) {
    const cell = game.map.flat().find(cell => cell.unit?.unitID === 6)!
    const escort = cell.unit
    cell.unit = null
    game.map[0][1].unit = escort
    game.mission.extraction = p(1, 0)
    game.mission.escortRoute = [p(0, 1), p(1, 1), p(1, 0)]
  }
  return game
}
function tick(game: Game, random = () => 0) {
  assert(endTurn(game), 'player turn must end')
  runEnemyTurn(game, random)
}
function settle(game: Game) {
  const unit = game.map[0][0].unit!
  unit.moved = false
  assert(moveUnit(game, p(0, 0), p(0, 0)), 'staying updates mission result')
}

test('Easy building defense designates one full-health building and completes its rolled 10 rounds', () => {
  const game = mission('defend-building-timed')
  const target = Reflect.get(game.mission, 'targetBuilding') as Position
  assert(game.mission.turnLimit === 10 && game.mission.nextWaveTurn === 4, 'Easy duration and first wave')
  assert(target?.row === 0 && target.column === 2 && game.map[0][2].buildingHealth === 10, 'designated building has 10 PV')
  game.playerTurn = 10
  game.completedRounds = 9
  tick(game)
  assert(game.winner === 0 && game.resultReason === 'defense', 'survive full round 10')
  assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length && !endTurn(game), 'terminal result cancels waves and freezes turns')
})

test('designated defense building loss fails while other buildings survive', () => {
  const game = mission('defend-building-unlimited')
  game.map[1][2].buildingID = 1
  game.map[1][2].buildingHealth = 4
  game.map[0][2].buildingHealth = 0
  settle(game)
  assert(game.winner === 1, 'designated target loss must fail')
})

test('unlimited defense has no deadline or reinforcement and wins on enemy elimination', () => {
  for (const id of ['defend-building-unlimited', 'defend-civilians-unlimited']) {
    const game = mission(id)
    assert(game.mission.turnLimit === null && game.mission.nextWaveTurn === null, 'unlimited mode has no waves')
    for (let round = 0; round < 16; round++) tick(game)
    assert(game.winner === null && game.map.flat().filter(cell => cell.unit?.teamID === 1).length === 1, 'still playable without new enemies')
    game.map[7][11].unit = null
    settle(game)
    assert(Number(game.winner) === 0, 'elimination wins with target protected')
  }
})

test('Easy unlimited civilian defense fixes three controllable 5-PV civilians with partial losses allowed', () => {
  for (const roll of [0, .5, .99999]) {
    const game = mission('defend-civilians-unlimited', roll)
    const civilians = game.map.flat().filter(cell => Number(cell.unit?.unitID) === 5)
    assert(civilians.length === 3 && civilians.every(cell => cell.unit?.teamID === 0 && cell.unit.health === 5), 'fixed Easy civilian count, health and team')
    for (const cell of civilians.slice(1)) cell.unit = null
    settle(game)
    assert(game.winner === null, 'one surviving civil keeps mission active')
    civilians[0].unit = null
    settle(game)
    assert(Number(game.winner) === 1, 'losing every civil fails')
  }
})

test('Easy defense announces 1–3 ordinary enemies on turn 3, spawns on 4 and schedules 8', () => {
  const game = mission('defend-building-timed')
  while (game.playerTurn < 3) tick(game, () => .99999)
  assert(game.mission.spawns.length === 3 && game.mission.spawns.every(spawn => spawn.unitID <= 4), 'announced wave uses ordinary enemy pool')
  tick(game, () => .99999)
  assert(game.playerTurn === 4 && game.mission.nextWaveTurn === 8 && !game.mission.spawns.length, 'explicit four-turn calendar')
  assert(game.map.flat().filter(cell => cell.unit?.teamID === 1).length === 4, 'three reinforcements arrive')
})

test('assault waves announce at 4/9/14/19 and arrive at 5/10/15/20 without a deadline', () => {
  const game = mission('destroy-building')
  assert(game.mission.turnLimit === null && game.mission.nextWaveTurn === 5, 'unlimited assault schedules its first wave at turn 5')
  const waves = [
    { warning: 4, arrival: 5, roll: .999999, count: 3, unitID: 4, next: 10 },
    { warning: 9, arrival: 10, roll: 0, count: 2, unitID: 0, next: 15 },
    { warning: 14, arrival: 15, roll: .5, count: 3, unitID: 2, next: 20 },
    { warning: 19, arrival: 20, roll: .999999, count: 3, unitID: 4, next: 25 },
  ]
  for (const wave of waves) {
    while (game.playerTurn < wave.warning) {
      // Clearing every current enemy must not end the assault or stop its future waves.
      for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 1) cell.unit = null
      assert(!game.mission.spawns.length, 'no warning before the preceding player turn')
      tick(game, () => wave.roll)
      assert(game.winner === null, 'clearing enemies cannot win the assault')
      assert(!game.map.flat().some(cell => cell.unit?.teamID === 1), 'no arrival before the scheduled date')
    }
    const announced = structuredClone(game.mission.spawns)
    assert(announced.length === wave.count && announced.every(spawn => spawn.unitID === wave.unitID), 'each wave rerolls its count and ordinary types')
    assert(new Set(announced.map(spawn => JSON.stringify(spawn.position))).size === wave.count, 'announced cells are distinct')
    assert(endTurn(game), 'announced player turn can end')
    assert(JSON.stringify(game.mission.spawns) === JSON.stringify(announced), 'ending the player turn preserves announced cells and types')
    runEnemyTurn(game, () => 1 - wave.roll)
    assert(game.playerTurn === wave.arrival && game.winner === null && game.mission.turnLimit === null, 'wave arrives at entry to the next player turn without a deadline')
    assert(game.mission.nextWaveTurn === wave.next && !game.mission.spawns.length, 'wave clears markers and schedules the next multiple of 5')
    for (const { position, unitID } of announced) {
      const unit = game.map[position.row][position.column].unit
      assert(unit?.teamID === 1 && unit.unitID === unitID && unit.health === UNIT_STATS[unitID].health, 'announced enemy arrives unchanged with full health')
      if (unitID === 4) assert(unit.darts === 3, 'reinforced Medic starts with three darts')
    }
    assert(game.waveReport.length === wave.count, 'each arrival is reported')
    const snapshot = JSON.stringify(game)
    runEnemyTurn(game)
    assert(JSON.stringify(game) === snapshot, 'repeated processing cannot duplicate a wave')
  }
})

test('assault waves independently draw 2–3 enemies from all five ordinary roles with duplicates allowed', () => {
  for (const [countRoll, count] of [[0, 2], [.5, 3], [.999999, 3]]) for (const unitID of [0, 1, 2, 3, 4] as const) {
    const game = mission('destroy-building')
    while (game.playerTurn < 3) tick(game)
    const rolls = [countRoll, 0, (unitID + .1) / 5, 0, (unitID + .1) / 5, 0, (unitID + .1) / 5]
    tick(game, () => rolls.shift() ?? 0)
    const announced = structuredClone(game.mission.spawns)
    assert(announced.length === count && announced.every(spawn => spawn.unitID === unitID), `count ${count}, role ${unitID}: independent draws allow repeated ordinary types`)
    tick(game, () => .999999)
    for (const { position } of announced) assert(game.map[position.row][position.column].unit?.unitID === unitID, 'arrival preserves each announced role')
  }
})

test('one assault wave can announce different enemy roles independently', () => {
  const game = mission('destroy-building')
  while (game.playerTurn < 3) tick(game)
  const rolls = [.999999, 0, 0, 0, .999999, 0, .3]
  tick(game, () => rolls.shift() ?? 0)
  assert(JSON.stringify(game.mission.spawns.map(spawn => spawn.unitID)) === '[0,4,1]', 'each enemy has its own type draw, independent of position and count')
  const announced = structuredClone(game.mission.spawns)
  tick(game, () => .5)
  for (const { position, unitID } of announced) assert(game.map[position.row][position.column].unit?.unitID === unitID, 'mixed roles arrive at their own announced positions')
})

test('reduced and empty assault waves keep their cadence and recover when cells become available', () => {
  for (const capacity of [0, 1]) {
    const game = mission('destroy-building')
    for (const row of game.map) for (const cell of row) if (!cell.unit && cell.buildingHealth === null) cell.groundTypeID = 4
    if (capacity) game.map[3][5].groundTypeID = 2
    while (game.playerTurn < 4) tick(game, () => .999999)
    assert(game.mission.spawns.length === capacity, 'announcement is limited to actual available cells')
    tick(game)
    assert(game.playerTurn === 5 && !game.mission.spawns.length && game.mission.nextWaveTurn === 10, 'even an empty wave resolves and schedules turn 10')
    assert(game.waveReport.length === capacity, 'only selected arrivals have reports')
    for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 1) {
      cell.unit = null
      cell.groundTypeID = 4
    }
    game.map[3][5].groundTypeID = 2
    while (game.playerTurn < 9) tick(game, () => .999999)
    assert(game.winner === null && game.mission.spawns.length === 1, 'later wave retries available terrain after empty or reduced predecessor')
    tick(game)
    assert(game.map[3][5].unit?.teamID === 1 && Number(game.mission.nextWaveTurn) === 15, 'later enemy arrives without postponing the fixed cadence')
  }
})

test('assault blocking preserves damage, cancellation, departure and individual wave reports', () => {
  for (const scenario of ['block', 'lethal', 'depart', 'enemy', 'terrain']) {
    const game = mission('destroy-building')
    while (game.playerTurn < 4) tick(game, () => .999999)
    const [first, ...rest] = structuredClone(game.mission.spawns)
    assert(first && rest.length === 2, 'three assault reinforcements are announced')
    const target = game.map[first.position.row][first.position.column]
    const blocker = game.map[0][0].unit!
    if (scenario === 'terrain') target.groundTypeID = 4
    else if (scenario === 'enemy') target.unit = { ...blocker, teamID: 1 }
    else {
      game.map[0][0].unit = null
      target.unit = blocker
      if (scenario === 'block') blocker.health = 2
      if (scenario === 'lethal') blocker.health = 1
      if (scenario === 'depart') {
        game.map[0][0].unit = blocker
        target.unit = null
      }
    }
    const health = blocker.health
    assert(endTurn(game), 'announced turn can end')
    assert(blocker.health === health, 'spawn damage must wait for the reinforcement action')
    const events = Array.from(enemyTurnActions(game))
    assert(events.filter(event => event.kind === 'spawn-block').length === (scenario === 'block' || scenario === 'lethal' ? 1 : 0), 'only a friendly blocker takes one animated hit')
    assert(blocker.health === health - (scenario === 'block' || scenario === 'lethal' ? 1 : 0), 'blocking costs exactly 1 PV and departing costs none')
    if (scenario === 'block') assert(blocker.health === 1 && target.unit === blocker, 'a 2-HP blocker survives at 1 HP without allowing the canceled enemy spawn')
    assert(scenario === 'depart' ? target.unit?.teamID === 1 : scenario === 'lethal' || scenario === 'terrain' ? target.unit === null : target.unit?.teamID === (scenario === 'enemy' ? 1 : 0), 'canceled spawn never replaces an occupant or moves elsewhere')
    for (const { position } of rest) assert(game.map[position.row][position.column].unit?.teamID === 1, 'unblocked members still arrive')
    assert(game.winner === null && !game.mission.spawns.length && game.mission.nextWaveTurn === 10, 'partial cancellation preserves the next wave')
    assert(game.waveReport.length === 3 && game.waveReport.filter(message => message.includes('annulé')).length === (scenario === 'depart' ? 0 : 1), 'every arrival and cancellation is reported')
    const snapshot = JSON.stringify(game)
    runEnemyTurn(game)
    assert(JSON.stringify(game) === snapshot, 'processing the same turn again cannot repeat damage or arrivals')
  }
})

test('assault deployment and opening keep the first warning at player turn 4', () => {
  const game = mission('destroy-building', 0, true)
  runEnemyTurn(game)
  assert(game.playerTurn === 1 && game.completedRounds === 0 && !game.mission.spawns.length, 'deployment does not advance waves or rounds')
  while (game.pendingDeployment.length) {
    const next = deploymentCells(game).find(position => !game.map[position.row][position.column].unit)!
    assert(deployUnit(game, null, next), 'each soldier deploys normally')
  }
  assert(engine.startBattle(game), 'complete deployment starts the enemy opening')
  runEnemyTurn(game)
  assert(game.phase === 'battle' && game.turn === 0 && game.playerTurn === 1 && game.completedRounds === 0, 'opening returns control at player turn 1')
  assert(game.mission.nextWaveTurn === 5 && !game.mission.spawns.length, 'opening neither announces nor resolves a wave')
  while (game.playerTurn < 4) tick(game)
  assert(game.mission.spawns.length === 2, 'first warning appears at player turn 4 even after real deployment')
  tick(game)
  assert(Number(game.playerTurn) === 5 && game.waveReport.length === 2, 'first arrival remains at player turn 5')
})

test('assault victory or defeat before arrival clears pending waves and freezes the result', () => {
  for (const result of ['victory', 'defeat']) {
    const game = mission('destroy-building')
    while (game.playerTurn < 4) tick(game, () => .999999)
    assert(game.mission.spawns.length === 3, 'terminal test begins with an announced wave')
    if (result === 'victory') {
      const target = game.mission.targetBuilding!
      const hero = game.map[0][0].unit!
      game.map[0][0].unit = null
      const adjacent = p(target.row, target.column - 1)
      game.map[adjacent.row][adjacent.column].unit = hero
      hero.moved = true
      game.map[target.row][target.column].buildingHealth = 4
      assert(attackOutcome(game, adjacent, target), 'real attack destroys the target')
    } else {
      game.map[0][0].unit = null
      game.map[1][0].unit = null
      assert(endTurn(game), 'real turn transition starts the enemy phase')
      runEnemyTurn(game)
    }
    assert(game.winner === (result === 'victory' ? 0 : 1) && game.resultReason === (result === 'victory' ? 'objective' : 'elimination'), 'existing assault result condition wins or loses normally')
    assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length, 'terminal result clears future waves and markers')
    const snapshot = JSON.stringify(game)
    runEnemyTurn(game)
    assert(!endTurn(game) && JSON.stringify(game) === snapshot, 'no later call can advance the mission or spawn enemies')
  }
})

test('last-soldier blocking defeat stops the remaining assault wave during its first damage action', () => {
  const game = mission('destroy-building')
  while (game.playerTurn < 4) tick(game, () => .999999)
  const [first, ...rest] = structuredClone(game.mission.spawns)
  assert(first && rest.length === 2, 'three members announced before lethal blocking')
  const blocker = game.map[0][0].unit!
  game.map[0][0].unit = null
  game.map[1][0].unit = null
  game.map[first.position.row][first.position.column].unit = blocker
  blocker.health = 1
  assert(endTurn(game), 'blocking turn starts')
  const sequence = enemyTurnActions(game)
  const hit = sequence.next()
  assert(hit.value?.kind === 'spawn-block' && hit.value.defeated && game.winner === 1, 'first blocking hit immediately resolves squad defeat')
  assert(game.mission.nextWaveTurn === null && !game.mission.spawns.length, 'pending state clears before yielding the lethal animation')
  assert(sequence.next().done, 'resuming after the animation cannot resolve another wave member')
  for (const { position } of rest) assert(!game.map[position.row][position.column].unit, 'later members never arrive after defeat')
  assert(game.waveReport.length === 1, 'only the resolved blocking action is reported')
})

test('assault HUD shows recurring warnings without a mission deadline and hides them on either result', () => {
  const game = mission('destroy-building')
  const initial = missionCountdowns(game)
  assert(initial !== null, 'unlimited assault exposes reinforcement countdowns')
  assert(initial.end.includes('tous les 5 tours') && initial.wave.includes('dans 4 tours'), 'unlimited assault exposes its cadence and next wave immediately')
  assert(!initial.ending && !initial.end.includes('Fin de partie') && !initial.announcement, 'no mission deadline or premature warning')
  while (game.playerTurn < 4) tick(game)
  const warning = missionCountdowns(game)
  assert(warning?.imminent && !warning.ending && warning.wave.includes('dans 1 tour'), 'warning is numeric and urgent for the wave, never for a mission deadline')
  assert(warning.announcement.includes('2 ennemis') && warning.announcement.includes('1 PV'), 'announcement exposes the count and existing blocking cost')
  tick(game)
  const arrived = missionCountdowns(game)
  assert(arrived?.wave.includes('dans 5 tours') && !arrived.imminent && !arrived.announcement && !arrived.ending, 'arrival replaces the warning with the next-wave countdown')
  const empty = mission('destroy-building')
  for (const row of empty.map) for (const cell of row) if (!cell.unit && cell.buildingHealth === null) cell.groundTypeID = 4
  while (empty.playerTurn < 4) tick(empty)
  const unavailable = missionCountdowns(empty)
  assert(unavailable?.wave.includes('dans 1 tour') && unavailable.wave.includes('aucune case disponible') && !unavailable.announcement && !unavailable.imminent, 'empty wave retains its numeric date without inventing enemies or a warning')
  for (const winner of [0, 1] as const) {
    game.winner = winner
    assert(missionCountdowns(game) === null, 'both terminal results hide all reinforcement warnings and countdowns')
  }
})

test('all timed defenses and assault expose first and recurring wave dates and terminal cleanup', () => {
  for (const id of ['defend-building-timed', 'defend-civilians-timed', 'destroy-building']) {
    const game = mission(id, id === 'defend-building-timed' ? .99999 : 0)
    const sentinel = game.map[7][11].unit
    const timedDefense = id.endsWith('-timed')
    for (const turn of timedDefense ? [2, 3, 4, 7, 8] : [3, 4, 5, 9, 10]) {
      while (game.playerTurn < turn) {
        for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 1 && cell.unit !== sentinel) cell.unit = null
        tick(game)
      }
      const countdown = missionCountdowns(game)
      assert(countdown !== null, `${id}: scheduled wave must be visible`)
      const warning = timedDefense ? turn === 3 || turn === 7 : turn === 4 || turn === 9
      const expected = turn === (timedDefense ? 2 : 3) ? 'dans 2 tours' : warning ? 'dans 1 tour' : timedDefense ? 'dans 4 tours' : 'dans 5 tours'
      assert(countdown.wave.includes(expected), `${id}: turn ${turn} must expose ${expected}`)
      assert(Boolean(countdown.imminent) === warning, `${id}: only the full preceding turn is urgent`)
      assert(Boolean(game.mission.spawns.length) === warning, `${id}: marker state follows the same schedule`)
    }
    for (const winner of [0, 1] as const) {
      game.winner = winner
      assert(missionCountdowns(game) === null, `${id}: either result clears countdowns`)
    }
  }
  for (const id of ['defend-building-unlimited', 'defend-civilians-unlimited', 'mini-boss', 'escort']) {
    assert(missionCountdowns(mission(id)) === null, `${id}: no countdown without a schedule or active escort`)
  }
  const assault = mission('destroy-building')
  assault.mission.nextWaveTurn = null
  assert(missionCountdowns(assault) === null, 'cancelled unlimited schedule hides its countdown panel')
})

test('clearing current enemies cancels announced timed reinforcements', () => {
  const game = mission('defend-building-timed')
  while (game.playerTurn < 3) tick(game)
  game.map[7][11].unit = null
  settle(game)
  assert(game.winner === 0 && game.mission.nextWaveTurn === null && !game.mission.spawns.length, 'win does not wait for future waves')
})

test('objective setup keeps civilians on the board while deploying only soldiers', () => {
  const game = mission('defend-civilians-unlimited', .99999, true)
  assert(game.pendingDeployment.length === 2 && game.map.flat().filter(cell => Number(cell.unit?.unitID) === 5).length === 3, 'civilian targets are preplaced, not in deployment queue')
  while (game.pendingDeployment.length) {
    const next = deploymentCells(game).find(position => !game.map[position.row][position.column].unit)!
    assert(deployUnit(game, null, next), 'soldier can deploy around preplaced objectives')
  }
  assert(canStartBattle(game), 'preplaced civilians do not block battle start')
})

test('boss mission generates one 10-PV Easy variant with 3–6 ordinary guards near it', () => {
  for (const [roll, count, bossID] of [[0, 3, 7], [.5, 5, 8], [.99999, 6, 9]]) {
    const game = mission('mini-boss', roll)
    const units = game.map.flat().flatMap(cell => cell.unit ? [cell.unit] : [])
    const bosses = units.filter(unit => Number(unit.unitID) >= 7)
    assert(bosses.length === 1 && Number(bosses[0].unitID) === bossID && bosses[0].health === 10, 'one randomly selected boss variant')
    assert(units.filter(unit => unit.teamID === 1 && unit.unitID <= 4).length === count, 'inclusive random guard count')
    assert(game.winner === null, 'boss mission starts active')
  }
})

test('destroy-building and escort missions keep their own goals after enemy elimination', () => {
  for (const id of ['destroy-building', 'escort']) {
    const game = mission(id)
    game.map[7][11].unit = null
    settle(game)
    assert(game.winner === null, 'enemy elimination cannot bypass target mission')
    if (id === 'destroy-building') {
      const target = Reflect.get(game.mission, 'targetBuilding') as Position
      assert(game.map[target.row][target.column].buildingHealth === 10, 'destruction target has 10 PV')
    } else {
      const escort = game.map.flat().find(cell => Number(cell.unit?.unitID) === 6)?.unit
      assert(escort?.teamID === 0 && escort.health === 10 && Boolean(Reflect.get(game.mission, 'extraction')), 'allied escort and extraction are placed')
    }
  }
})

function place(game: Game, position: Position, unitID: UnitID, teamID: TeamID, health: number = UNIT_STATS[unitID].health) {
  const unit = { unitID, teamID, health, moved: false, attacked: false }
  game.map[position.row][position.column].unit = unit
  return unit
}

test('civil moves one cell in phase one then pushes an ally without direct damage in phase two', () => {
  const game = mission('defend-civilians-unlimited')
  for (const row of game.map) for (const cell of row) if (cell.unit?.unitID === 5) cell.unit = null
  const civil = place(game, p(3, 3), 5, 0)
  const ally = place(game, p(3, 4), 0, 0)
  assert(reachableCells(game, p(3, 3)).every(next => Math.abs(next.row - 3) + Math.abs(next.column - 3) === 1), 'one cell movement')
  assert(attackOutcome(game, p(3, 3), p(3, 4)) === null, 'no action before movement validation')
  assert(moveUnit(game, p(3, 3), p(3, 3)), 'stay validates phase one')
  const result = chooseCell(game, p(3, 3), p(3, 4))
  assert(result.effect?.kind === 'attack' && civil.attacked && game.map[3][5].unit === ally && ally.health === 5, 'ordinary ally click executes civilian push')
})

test('boss Rifle keeps cardinal range and hits first obstacle for four damage', () => {
  const game = createGame(field(), () => 0)
  place(game, p(3, 3), 8, 1)
  const victim = place(game, p(3, 6), 1, 0)
  game.turn = 1
  assert(!attackRange(game, p(3, 3)).some(next => next.row === 2 && next.column === 4), 'no diagonal rifle shots')
  const preview = attackForecast(game, p(3, 3), p(3, 11))
  assert(preview?.impact?.column === 6 && preview.damage === 4 && victim.health === 7, 'first unit intercepts without preview mutation')
  const actual = attackOutcome(game, p(3, 3), p(3, 11))
  assert(actual?.damage === 4 && Number(victim.health) === 3, 'live damage matches preview')
})

test('boss grenade damages center by three and all other Manhattan radius-two cells by two', () => {
  const game = createGame(field(), () => 0)
  place(game, p(3, 2), 9, 1)
  place(game, p(3, 7), 0, 0)
  place(game, p(1, 7), 1, 0)
  place(game, p(2, 8), 2, 0)
  const outside = place(game, p(0, 7), 1, 0)
  game.turn = 1
  const before = JSON.stringify(game)
  const preview = attackForecast(game, p(3, 2), p(3, 7))
  assert(preview?.blast?.length === 13 && preview.damage === 3, 'radius two contains 13 tiles')
  assert(preview.effects.filter(effect => effect.damage === 2).length === 2, 'outer ring and inner neighbors share two damage')
  assert(JSON.stringify(game) === before, 'forecast is pure')
  const actual = attackOutcome(game, p(3, 2), p(3, 7))
  assert(JSON.stringify(actual) === JSON.stringify(preview) && outside.health === 7, 'actual blast exactly matches forecast and excludes radius three')
})

test('boss melee uses five damage and killing the boss wins with guards still alive', () => {
  const game = mission('mini-boss')
  const bossPosition = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.unitID === 7 ? [p(row, column)] : []))[0]
  const boss = game.map[bossPosition.row][bossPosition.column].unit!
  game.map[bossPosition.row][bossPosition.column].unit = null
  place(game, p(4, 4), 7, 1)
  const victim = place(game, p(4, 5), 1, 0)
  game.turn = 1
  const strike = attackOutcome(game, p(4, 4), p(4, 5))
  assert(strike?.effects[0].damage === 5 && victim.health === 2, 'five direct melee damage')
  game.map[4][4].unit = null
  boss.health = 0
  game.turn = 0
  settle(game)
  assert(game.winner === 0 && game.map.flat().some(cell => cell.unit?.guard), 'boss elimination completes objective without clearing guards')
})

test('destruction target accepts melee and is excluded from friendly building bonuses', () => {
  for (const id of ['no-building-loss', 'perfect-buildings'] as const) {
    const game = mission('destroy-building')
    game.secondaryObjective.id = id
    const target = game.mission.targetBuilding!
    game.map[target.row][target.column].buildingHealth = 4
    const hero = game.map[0][0].unit!
    game.map[0][0].unit = null
    const adjacent = target.column > 0 ? p(target.row, target.column - 1) : p(target.row, target.column + 1)
    game.map[adjacent.row][adjacent.column].unit = hero
    hero.moved = true
    const strike = attackOutcome(game, adjacent, target)
    assert(strike?.damage === 4 && game.winner === 0 && !game.secondaryObjective.failed, 'destroying adverse target is victory, not friendly loss')
  }
})

test('boss prioritizes lowest-health player when planning its rifle shot', () => {
  const map = field()
  map[0][4].unit = { unitID: 4, teamID: 0 }
  map[4][8].unit = { unitID: 1, teamID: 0 }
  map[4][4].unit = { unitID: 8, teamID: 1 }
  const game = createGame(map, () => 0)
  const boss = enemyAttackPreviews(game).find(plan => plan.from.row === 4 && plan.from.column === 4)
  assert(boss?.to?.row === 0 && boss.to.column === 4, 'fragile Medic takes priority over healthier Rifle')
})

test('boss targets the nearest player when fragile targets have equal health', () => {
  const map = field().map(cells => cells.map(cell => ({ ...cell, buildingID: 0, unit: null }))) as Cell[][]
  map[0][4].unit = { unitID: 4, teamID: 0 }
  map[4][5].unit = { unitID: 4, teamID: 0 }
  map[4][4].unit = { unitID: 8, teamID: 1 }
  const game = createGame(map, () => 0)
  const boss = enemyAttackPreviews(game).find(plan => plan.from.row === 4 && plan.from.column === 4)
  assert(boss?.to?.row === 4 && boss.to.column === 5, 'equal-health priority uses distance before grid order')
})

test('boss advances to a safe frontier when a river prevents a complete attack route', () => {
  const map = field().map(cells => cells.map(cell => ({ ...cell, buildingID: 0, unit: null }))) as Cell[][]
  for (const cells of map) cells[4].groundTypeID = 1
  map[3][4].buildingID = 3
  map[3][7].unit = { unitID: 7, teamID: 1 }
  map[3][1].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map, () => 0)
  const boss = game.map[3][7].unit!
  tick(game)
  const position = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit === boss ? [p(row, column)] : []))[0]
  assert(position.column < 7 && position.column >= 5, 'approach player as far as safe terrain permits')
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const tile = game.map[position.row + dr]?.[position.column + dc]
    assert(!tile || tile.groundTypeID !== 1 || tile.buildingID === 3, 'frontier never borders unbridged water')
  }
  const before = { ...position }
  tick(game)
  assert(game.map[before.row][before.column].unit === boss, 'wait at the safe frontier without stepping beside river water')
})

test('boss movement paths never step beside unbridged water', () => {
  const game = createGame(field(), () => 0)
  place(game, p(3, 8), 7, 1)
  game.map[3][6].groundTypeID = 1
  game.turn = 1
  const moves = reachableCells(game, p(3, 8))
  assert(moves.length > 0 && !moves.some(next => Math.abs(next.row - 3) + Math.abs(next.column - 6) <= 1), 'boss avoids shore and drowning tiles')
})

test('boss moves before guards and ordinary guards stay within three tiles while following', () => {
  const game = mission('mini-boss')
  const initialBoss = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.unitID === 7 ? [p(row, column)] : []))[0]
  for (const intent of game.enemyIntents) intent.offset = null
  assert(endTurn(game), 'begin enemy turn')
  const moves = Array.from(enemyTurnActions(game, () => 0)).filter(action => action.kind === 'move')
  assert(moves[0]?.from.row === initialBoss.row && moves[0].from.column === initialBoss.column, 'formation moves boss first')
  const boss = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.unitID === 7 ? [p(row, column)] : []))[0]
  assert(boss.column < initialBoss.column, 'boss advances toward player')
  assert(game.map.every((cells, row) => cells.every((cell, column) => !cell.unit?.guard || Math.abs(row - boss.row) + Math.abs(column - boss.column) <= 3)), 'guards follow and keep proximity')
})

test('AI movement simulations never apply radius-two collateral damage to live units', () => {
  const map = field()
  map[4][2].unit = { unitID: 9, teamID: 1 }
  map[4][7].unit = { unitID: 1, teamID: 0 }
  map[2][7].unit = { unitID: 1, teamID: 0 }
  const game = createGame(map, () => 0)
  for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 0) cell.unit.health = 20
  game.map[4][7].unit!.health = 4
  for (const intent of game.enemyIntents) intent.offset = null
  const before = game.map.flat().filter(cell => cell.unit?.teamID === 0).map(cell => cell.unit!.health).join(',')
  assert(endTurn(game), 'begin enemy move')
  const first = enemyTurnActions(game, () => 0).next()
  const after = game.map.flat().filter(cell => cell.unit?.teamID === 0).map(cell => cell.unit!.health).join(',')
  assert(first.value?.kind === 'move' && before === after, 'planning movement cannot mutate real collateral victims')
})

test('enemies do not deliberately shoot their own designated destruction building', () => {
  const map = field()
  map[0][3].unit = { unitID: 1, teamID: 1 }
  const game = createGame(map, () => 0, false, 'destroy-building')
  const rifle = enemyAttackPreviews(game).find(plan => plan.from.row === 0 && plan.from.column === 3)
  assert(!rifle?.outcome?.effects.some(effect => effect.target === 'building' && effect.position.row === game.mission.targetBuilding!.row && effect.position.column === game.mission.targetBuilding!.column), 'enemy AI protects its own objective building')
})

function talk(game: Game, from = p(0, 0), to = p(0, 1)): boolean {
  const action = Reflect.get(engine, 'talkToEscort') as ((game: Game, from: Position, to: Position) => boolean) | undefined
  assert(typeof action === 'function', 'escort dialogue action must exist')
  return action(game, from, to)
}
function escortPreview(game: Game): { from: Position, to: Position, path: Position[] } | null {
  const preview = Reflect.get(engine, 'escortMovementPreview') as ((game: Game) => { from: Position, to: Position, path: Position[] } | null) | undefined
  assert(typeof preview === 'function', 'escort movement intent must exist')
  return preview(game)
}

test('adjacent escort dialogue uses phase-two action exactly once and prevents movement undo', () => {
  const game = mission('escort')
  assert(!talk(game), 'phase-one movement must be validated first')
  assert(moveUnit(game, p(0, 0), p(0, 0)), 'stay validates first phase')
  assert(!talk(game, p(0, 0), p(1, 1)), 'dialogue requires adjacent actual escort')
  assert(talk(game) && game.mission.escortActive === true && game.map[0][0].unit!.attacked, 'one action activates escort')
  assert(!talk(game) && !engine.canUndoMovement(game), 'dialogue cannot repeat or be undone')
})

test('a trapped soldier can still act by staying and speaking to an inactive escort', () => {
  const game = mission('escort')
  const from = p(0, 0), escort = p(0, 1)
  game.map[1][0].groundTypeID = 4
  game.map[0][1].groundTypeID = 4
  assert(reachableCells(game, from).length === 0, 'fixture has no reachable movement')
  assert(!engine.canUnitStillAct(game, escort), 'automatic escort is never manually available')
  assert(engine.canUnitStillAct(game, from), 'stay unlocks the adjacent dialogue')
  assert(moveUnit(game, from, from) && engine.canUnitStillAct(game, from), 'dialogue remains available after staying')
  assert(talk(game, from, escort) && !engine.canUnitStillAct(game, from), 'activating the escort spends the only action')
})

test('ordinary escort click activates dialogue while the NPC remains uncontrollable', () => {
  const game = mission('escort')
  assert(reachableCells(game, p(0, 1)).length === 0 && attackRange(game, p(0, 1)).length === 0, 'NPC has no manual move or attack')
  assert(!moveUnit(game, p(0, 1), p(0, 1)) && !moveUnit(game, p(0, 1), p(1, 1)), 'NPC cannot be moved or validated manually')
  assert(moveUnit(game, p(0, 0), p(0, 0)), 'soldier movement validated')
  chooseCell(game, p(0, 0), p(0, 1))
  assert(game.mission.escortActive === true && game.map[0][0].unit!.attacked, 'normal adjacent click talks instead of selecting or attacking target')
  for (const row of game.map) for (const cell of row) if (cell.unit?.teamID === 0 && cell.unit.unitID <= 4) Object.assign(cell.unit, { moved: true, attacked: true })
  assert(!engine.hasAvailableActions(game), 'automatic escort cannot keep player action phase open')
})

test('escort announces one legal cell, waits on blocked routes and resumes when freed', () => {
  const game = mission('escort')
  assert(escortPreview(game) === null, 'no movement before dialogue')
  game.map[0][0].unit!.moved = true
  assert(talk(game), 'activate escort')
  const next = escortPreview(game)
  assert(next?.to.row === 1 && next.to.column === 1 && next.path.length === 1, 'one cell, avoids live building and soldiers')
  game.map[1][1].groundTypeID = 4
  assert(escortPreview(game) === null, 'no route means wait')
  game.map[1][1].groundTypeID = 2
  game.map[1][1].unit = game.map[1][0].unit
  game.map[1][0].unit = null
  assert(escortPreview(game) === null, 'occupied next step means wait')
  game.map[2][0].unit = game.map[1][1].unit
  game.map[1][1].unit = null
  assert(escortPreview(game)?.to.column === 1, 'fixed route resumes after obstacle is removed')
})

test('escort movement occurs before enemy attacks and previews use the future intercept', () => {
  const map = field()
  map[1][5].unit = { unitID: 1, teamID: 1 }
  const game = mission('escort')
  place(game, p(1, 5), 1, 1)
  game.map[0][0].unit!.moved = true
  assert(talk(game), 'activate escort')
  const before = JSON.stringify(game)
  const rifle = enemyAttackPreviews(game).find(plan => plan.from.row === 1 && plan.from.column === 5)
  assert(rifle?.outcome?.effects.some(effect => effect.unit?.unitID === 6 && effect.position.row === 1 && effect.position.column === 1), 'forecast resolves after allied auto movement')
  assert(JSON.stringify(game) === before, 'preview does not move or damage real escort')
  const announced = escortPreview(game)!
  assert(endTurn(game), 'end player turn')
  const actions = enemyTurnActions(game, () => 0)
  const first = actions.next().value
  assert(first?.kind === 'move' && first.from.row === announced.from.row && first.from.column === announced.from.column
    && first.to.row === announced.to.row && first.to.column === announced.to.column, 'first actual action matches announced move')
  const second = actions.next().value
  assert(second?.kind === 'attack' && game.map[1][1].unit?.unitID === 6 && game.map[1][1].unit?.health === 7, 'enemy attack follows and hits the moved ally')
})

test('live extraction wins before enemy actions and freezes terminal escort state', () => {
  const game = mission('escort')
  game.map[0][0].unit!.moved = true
  assert(talk(game), 'activate escort')
  game.mission.extraction = p(1, 1)
  game.mission.escortRoute = [p(0, 1), p(1, 1)]
  assert(endTurn(game), 'begin automatic movement')
  const actions = Array.from(enemyTurnActions(game, () => 0))
  assert(actions.length === 1 && actions[0].kind === 'move' && game.winner === 0, 'extraction completes mission before any enemy action')
  assert(escortPreview(game) === null && !endTurn(game), 'no extra movement after extraction')
})

test('losing every soldier or the escort fails before and after dialogue', () => {
  for (const active of [false, true]) for (const target of ['soldiers', 'escort']) {
    const game = mission('escort')
    game.mission.escortActive = active
    if (target === 'soldiers') {
      game.map[0][0].unit = null
      game.map[1][0].unit = null
      place(game, p(3, 3), 0, 0, 1)
      place(game, p(3, 4), 0, 1)
      game.turn = 1
      assert(attackOutcome(game, p(3, 4), p(3, 3)) !== null, 'last soldier is killed by real attack')
    } else {
      if (active) {
        game.map[0][1].unit!.health = 1
        place(game, p(1, 1), 0, 1)
        game.turn = 1
        assert(attackOutcome(game, p(1, 1), p(0, 1)) !== null, 'active escort is killed by real attack')
      } else {
        game.map[0][1].unit = null
        settle(game)
      }
    }
    assert(game.winner === 1 && escortPreview(game) === null, 'both losses fail irrespective of dialogue state')
  }
})

test('objective HUD reports designated building health, living civilians and escort state', () => {
  const defense = mission('defend-building-timed')
  defense.map[0][2].buildingHealth = 3
  assert(missionText(defense).includes('/ 10') && missionObjective(defense).includes('3/10 PV'), 'designated defense health and rolled duration')
  const civilians = mission('defend-civilians-unlimited', .99999)
  civilians.map.flat().find(cell => cell.unit?.unitID === 5)!.unit = null
  assert(missionObjective(civilians).includes('2/3'), 'surviving civilian count')
  const escort = mission('escort')
  assert(missionObjective(escort).toLowerCase().includes('parler'), 'dialogue instruction before activation')
  escort.map[0][0].unit!.moved = true
  assert(talk(escort) && missionObjective(escort).includes('Extraction'), 'extraction progress after activation')
  const destruction = mission('destroy-building')
  const target = destruction.mission.targetBuilding!
  destruction.map[target.row][target.column].buildingHealth = 0
  settle(destruction)
  assert(matchStatus(destruction).includes('bâtiment cible détruit'), 'result explains destruction objective instead of generic defense')
})

test('all objective instructions omit grid coordinates without losing progress or escort actions', () => {
  for (const choice of OBJECTIVES) {
    const game = mission(choice.id)
    const texts = [choice.title, choice.description, missionText(game), missionObjective(game)]
    assert(texts.every(text => !/\d+\s*,\s*\d+/.test(text)), `${choice.id}: objective text must not contain grid coordinates`)
  }
  for (const obstacle of ['none', 'ally', 'enemy']) {
    const game = mission('escort')
    game.map[0][0].unit!.moved = true
    assert(talk(game), 'activate escort through dialogue')
    if (obstacle !== 'none') place(game, p(1, 1), 1, obstacle === 'ally' ? 0 : 1)
    const text = missionObjective(game)
    assert(!/\d+\s*,\s*\d+/.test(text), `active escort (${obstacle}) must describe extraction and next step without coordinates`)
    assert(text.includes('Extraction') && text.includes('10/10 PV') && text.includes('Trajet fixe') && text.includes('Garder au moins un soldat'), 'keep destination, health, route and survival rule')
    assert(text.includes(obstacle === 'none' ? 'Prochain pas' : 'attente'), 'keep movement or blocked-step guidance for both camps')
    assert(!text.includes('Poussée ennemie'), 'escort cannot announce a push against either camp')
  }
})

test('boss grenade hover describes actual outer damage and radius', () => {
  const map = field()
  map[4][4].unit = { unitID: 9, teamID: 1 }
  map[4][7].unit = { unitID: 1, teamID: 0 }
  const game = createGame(map, () => 0)
  const text = enemyHoverPreview(game, p(4, 4))?.text ?? ''
  assert(text.includes('3 dégâts au centre') && text.includes('2 dégâts') && text.includes('rayon de 2'), 'boss blast forecast reports its own stats')
})

test('every objective initializes on real generated terrain without mutating its map or losing the squad', () => {
  for (let seed = 1; seed <= 12; seed++) for (const objective of OBJECTIVES) {
    let value = seed
    const random = () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296 }
    const map = createScenario(seed % 2 ? 10 : 14, seed % 2 ? 12 : 16, null, random)
    const before = JSON.stringify(map)
    const game = createGame(map, random, true, objective.id)
    assert(game.winner === null && game.pendingDeployment.length === 5, `valid mission and full deployment squad: ${objective.id}, seed ${seed}`)
    assert(JSON.stringify(map) === before, 'mission setup preserves original generated map')
    if (objective.id === 'mini-boss') {
      const boss = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit && cell.unit.unitID >= 7 ? [p(row, column)] : []))[0]
      const guards = game.map.flatMap((cells, row) => cells.flatMap((cell, column) => cell.unit?.guard ? [p(row, column)] : []))
      assert(guards.length >= 3 && guards.length <= 6 && guards.every(guard => Math.abs(guard.row - boss.row) + Math.abs(guard.column - boss.column) <= 3), 'whole guard group starts in proximity')
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const tile = game.map[boss.row + dr]?.[boss.column + dc]
        assert(!tile || tile.groundTypeID !== 1 || tile.buildingID === 3, 'boss never starts on an unsafe shore')
      }
    }
  }
})

if (failures) throw new Error(`${failures} objective checks failed`)
