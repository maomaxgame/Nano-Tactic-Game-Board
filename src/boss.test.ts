import { attackForecast, attackOutcome, createGame, deployUnit, deploymentCells, endTurn, enemyAttackPreviews, moveUnit, plantShield, planEnemyAttacks, reachableCells, runEnemyTurn, startBattle, type Game, type Position } from './game.js'
import type { Cell, UnitID } from './map.js'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
let failures = 0
function test(name: string, run: () => void) {
  try { run(); console.log(`✓ ${name}`) } catch (error) { failures++; console.error(`✗ ${name}: ${String(error)}`) }
}
const p = (row: number, column: number): Position => ({ row, column })
const key = (position: Position) => `${position.row},${position.column}`
type Arena = { threatened: Position[], nextDestructionTurn: number }
const arena = (game: Game) => Reflect.get(game.mission, 'arena') as Arena
function field(): Cell[][] {
  const map: Cell[][] = Array.from({ length: 10 }, () => Array.from({ length: 12 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[4][1].unit = { unitID: 3, teamID: 0 }
  map[4][8].unit = { unitID: 7, teamID: 1 }
  return map
}
function mission(roll = 0, deployment = false, difficulty = 1): Game {
  return Reflect.apply(createGame, null, [field(), () => roll, deployment, 'boss', difficulty]) as Game
}
function tick(game: Game, roll = 0) {
  game.enemyIntents = []
  assert(endTurn(game), 'round must be playable')
  runEnemyTurn(game, () => roll)
}
function duel(mode: 7 | 8 | 9, final = true): Game {
  const game = createGame(field(), () => 0)
  const boss = game.map[4][8].unit!
  boss.unitID = (final ? 10 : mode) as UnitID
  boss.health = final ? 50 : 10
  boss.maxHealth = boss.health
  Reflect.set(boss, 'bossAttack', mode)
  if (final) Reflect.set(game.mission, 'objective', 'boss')
  return game
}
function relocate(game: Game, from: Position, to: Position) {
  game.map[to.row][to.column].unit = game.map[from.row][from.column].unit
  game.map[from.row][from.column].unit = null
}

test('BOSS has 50 HP, movement 3, one difficulty and exactly the three existing mini-boss guards', () => {
  for (const difficulty of [1, 2, 3]) {
    const game = mission(.5, false, difficulty)
    const enemies = game.map.flat().flatMap(cell => cell.unit?.teamID === 1 ? [cell.unit] : [])
    const boss = enemies.find(unit => Number(unit.unitID) === 10)
    assert(boss?.health === 50 && boss.maxHealth === 50, 'one final BOSS with 50 HP')
    assert(enemies.length === 4 && enemies.filter(unit => unit.guard).map(unit => unit.unitID).sort((a, b) => a - b).join(',') === '7,8,9', 'three distinct existing mini-boss guards')
    assert(enemies.filter(unit => unit.guard).every(unit => unit.health === 10), 'preserve default mini-boss health')
    assert((game.mission.difficulty ?? 1) === 1 && game.mission.turnLimit === null && game.mission.nextWaveTurn === null, 'fixed difficulty, no deadline or additional enemies')
  }
})

test('arena announces once on odd rounds and destroys 1–3 fixed unique cells on rounds 2/4/6', () => {
  for (const roll of [0, .5, .99999]) {
    const game = mission(roll)
    const count = 1 + Math.floor(roll * 3)
    for (let round = 1; round <= 5; round += 2) {
      const wave = arena(game)?.threatened.map(position => ({ ...position }))
      assert(wave?.length === count && new Set(wave.map(key)).size === count, 'roll quantity and unique positions once per wave')
      assert(wave.every(({ row, column }) => !Reflect.get(game.map[row][column], 'destroyed')), 'announcements do not destroy terrain')
      tick(game, roll)
      assert(game.playerTurn === round + 1, 'advance one full round')
      assert(wave.every(({ row, column }) => Reflect.get(game.map[row][column], 'destroyed')), 'destroy exactly announced cells on next even round')
      assert(arena(game).threatened.length === 0, 'no new warning on destruction round')
      if (round < 5) {
        const destroyed = game.map.flat().filter(cell => Reflect.get(cell, 'destroyed')).length
        tick(game, roll)
        assert(game.map.flat().filter(cell => Reflect.get(cell, 'destroyed')).length === destroyed, 'no destruction on odd rounds')
      }
    }
  }
})

test('rivers, bridges and empty cells remain intact and cannot block destruction toward the center', () => {
  const game = mission(.99999)
  for (let row = 0; row < 10; row++) for (let column = 0; column < 12; column++) {
    const cell = game.map[row][column]
    if (row === 0 || row === 9 || column === 0 || column === 11) cell.groundTypeID = 1
  }
  game.map[1][1].groundTypeID = 0
  game.map[1][2].buildingID = 3
  arena(game).threatened = []
  tick(game)
  tick(game, .99999)
  assert(arena(game).threatened.length === 3, 'indestructible outer ring does not stop next eligible boundary')
  for (const { row, column } of arena(game).threatened) {
    const cell = game.map[row][column]
    assert(cell.groundTypeID !== 0 && cell.groundTypeID !== 1 && cell.buildingID !== 3, 'all terrain exclusions respected')
    assert(row === 1 || row === 8 || column === 1 || column === 10, 'remaining outer boundary selected before center')
  }
})

test('arena caps scarce waves and safely stops when no destructible cells remain', () => {
  const game = mission()
  for (const cell of game.map.flat()) cell.buildingID = 3
  game.map[0][0].buildingID = 0
  game.map[0][1].buildingID = 0
  arena(game).threatened = []
  tick(game)
  tick(game, .99999)
  assert(arena(game).threatened.length === 2, 'only two eligible cells remain')
  tick(game)
  tick(game)
  assert(arena(game).threatened.length === 0 && game.winner === null, 'empty eligibility does not throw or force a result')
})

test('destroyed cells reject movement, deployment and push placement while a blocked push deals 1 HP', () => {
  const game = duel(7)
  relocate(game, p(4, 1), p(4, 6))
  relocate(game, p(4, 8), p(4, 7))
  Reflect.set(game.map[4][8], 'destroyed', true)
  game.map[4][6].unit!.moved = true
  const forecast = attackForecast(game, p(4, 6), p(4, 7))
  assert(forecast?.push?.blocked && forecast.effects.some(effect => effect.cause === 'collision' && effect.damage === 1), 'forecast preserves collision rule')
  assert(attackOutcome(game, p(4, 6), p(4, 7)) && game.map[4][7].unit?.health === 49 && !game.map[4][8].unit, 'BOSS loses 1 HP without entering the void')
  game.map[4][6].unit!.moved = false
  assert(!reachableCells(game, p(4, 6)).some(position => key(position) === '4,8') && !moveUnit(game, p(4, 6), p(4, 8)), 'void cannot be a movement destination')
  const deployment = mission(0, true)
  const target = deploymentCells(deployment)[0]
  Reflect.set(deployment.map[target.row][target.column], 'destroyed', true)
  assert(!deploymentCells(deployment).some(position => key(position) === key(target)), 'void cannot be deployed on')
})

test('only final BOSS survives river pushes and can leave with its normal three-cell move', () => {
  for (const final of [false, true]) {
    const game = duel(7, final)
    relocate(game, p(4, 1), p(4, 6))
    relocate(game, p(4, 8), p(4, 7))
    game.map[4][8].groundTypeID = 1
    game.map[4][6].unit!.moved = true
    assert(attackOutcome(game, p(4, 6), p(4, 7)), 'push succeeds')
    if (final) {
      assert(game.map[4][8].unit?.health === 50 && !game.map[4][7].unit, 'BOSS remains on river without repositioning')
      game.turn = 1
      assert(reachableCells(game, p(4, 8)).some(position => key(position) === '4,11'), 'normal movement exits river within three steps')
      assert(!reachableCells(game, p(4, 8)).some(position => key(position) === '4,4'), 'movement remains limited to three steps')
    } else assert(!game.map[4][8].unit, 'existing mini-boss still drowns')
  }
})

test('BOSS weapons reuse existing mini-boss damage, rifle impact and grenade blast effects', () => {
  for (const mode of [7, 8, 9] as const) {
    const outcomes = [false, true].map(final => {
      const game = duel(mode, final)
      if (mode === 7) relocate(game, p(4, 8), p(4, 2))
      if (mode === 9) {
        relocate(game, p(4, 1), p(4, 4))
        game.map[3][4].unit = { unitID: 1, teamID: 0, health: 7, moved: false, attacked: false }
        game.map[3][4].groundTypeID = 3
      }
      game.turn = 1
      const from = mode === 7 ? p(4, 2) : p(4, 8)
      const to = mode === 9 ? p(4, 4) : p(4, 1)
      const forecast = attackForecast(game, from, to)
      assert(forecast, `attack ${mode} is legal`)
      return JSON.stringify({ damage: forecast.damage, push: forecast.push, blast: forecast.blast, impact: forecast.impact, effects: forecast.effects.map(effect => [effect.position, effect.cause, effect.damage, effect.remainingHealth]) })
    })
    assert(outcomes[0] === outcomes[1], `weapon ${mode} behaves exactly like existing mini-boss`)
  }
})

test('BOSS AI selects melee at contact, rifle at long distance and grenade against clustered targets', () => {
  const melee = duel(8)
  relocate(melee, p(4, 8), p(4, 2))
  planEnemyAttacks(melee)
  assert(Reflect.get(melee.map[4][2].unit!, 'bossAttack') === 7 && enemyAttackPreviews(melee).some(preview => preview.outcome?.push), 'contact Cutter selection and matching push preview')
  const rifle = duel(7)
  planEnemyAttacks(rifle)
  assert(Reflect.get(rifle.map[4][8].unit!, 'bossAttack') === 8 && enemyAttackPreviews(rifle).some(preview => preview.outcome?.damage === 4), 'long-distance rifle selection and truthful preview')
  const grenade = duel(7)
  relocate(grenade, p(4, 1), p(4, 4))
  for (const row of [3, 5]) grenade.map[row][4].unit = { unitID: 1, teamID: 0, health: 7, moved: false, attacked: false }
  planEnemyAttacks(grenade)
  assert(Reflect.get(grenade.map[4][8].unit!, 'bossAttack') === 9 && enemyAttackPreviews(grenade).some(preview => preview.outcome?.blast?.length), 'clustered grenade selection and matching preview')
})

test('deployment and opening enemy movement never consume the first collapse warning', () => {
  const game = mission(0, true)
  const threatened = arena(game).threatened.map(position => ({ ...position }))
  assert(deployUnit(game, null, p(4, 1)) && startBattle(game), 'deploy a player and start the opening')
  runEnemyTurn(game, () => 0)
  assert(game.playerTurn === 1 && game.phase === 'battle' && threatened.every(({ row, column }) => !game.map[row][column].destroyed), 'player receives the entire first round to react')
  tick(game)
  assert(Number(game.playerTurn) === 2 && threatened.every(({ row, column }) => game.map[row][column].destroyed), 'first destruction occurs only after the first complete round')
})

test('losing only the last player to collapse defeats the player while BOSS remains alive', () => {
  const game = duel(8)
  Reflect.set(game.mission, 'arena', { threatened: [p(4, 1)], nextDestructionTurn: 2 })
  tick(game)
  assert(game.winner === 1 && Number(game.map[4][8].unit?.unitID) === 10, 'player elimination loses when BOSS survives')
  assert(!endTurn(game), 'terminal defeat freezes further turns')
})

test('a planted shield keeps the Pusher and its tile intact during a collapse', () => {
  const game = duel(8)
  const tile = p(4, 2)
  Reflect.set(game.mission, 'arena', { threatened: [tile, p(4, 3)], nextDestructionTurn: 2 })
  const pusher = game.map[4][1].unit!
  const health = pusher.health
  assert(moveUnit(game, p(4, 1), tile) && plantShield(game, tile), 'anchor the Pusher to the threatened tile')
  tick(game)
  assert(!game.map[4][2].destroyed && game.map[4][2].unit === pusher && pusher.health === health, 'shield prevents collapse on its anchored tile')
  assert(game.map[4][3].destroyed && !pusher.shieldActive, 'other tiles collapse and the next turn lowers the shield')
})

test('BOSS escapes announced collapse when a safe legal destination exists', () => {
  const game = duel(8)
  Reflect.set(game.mission, 'arena', { threatened: [p(4, 8)], nextDestructionTurn: 2 })
  planEnemyAttacks(game)
  assert(endTurn(game), 'enemy gets a movement phase')
  runEnemyTurn(game, () => 0)
  assert(game.map.flat().some(cell => Number(cell.unit?.unitID) === 10) && !game.map[4][8].unit, 'BOSS survives by leaving the threatened tile')
})

test('BOSS death always wins even when the last player is lost in the same collapse wave', () => {
  for (const reverse of [false, true]) {
    const game = duel(7)
    const threatened = [p(4, 1), p(4, 8)]
    Reflect.set(game.mission, 'arena', { threatened: reverse ? threatened.reverse() : threatened, nextDestructionTurn: 2 })
    tick(game)
    assert(game.winner === 0 && game.resultReason === 'objective', 'BOSS death takes precedence over player elimination')
    assert(!game.map.flat().some(cell => cell.unit), 'entire wave resolves independently of cell iteration order')
  }
})

test('a trapped BOSS follows legal movement rules and dies to the announced collapse', () => {
  const game = duel(8)
  for (const position of [p(3, 8), p(5, 8), p(4, 7), p(4, 9)]) Reflect.set(game.map[position.row][position.column], 'destroyed', true)
  Reflect.set(game.mission, 'arena', { threatened: [p(4, 8)], nextDestructionTurn: 2 })
  planEnemyAttacks(game)
  assert(endTurn(game), 'enemy turn begins')
  runEnemyTurn(game, () => 0)
  assert(game.winner === 0 && !game.map[4][8].unit, 'no teleport or illegal void escape when every exit is blocked')
})

test('BOSS escapes an isolated threatened pocket without choosing lethal fire over a safe exit', () => {
  for (const burning of [false, true]) {
    const game = duel(8)
    relocate(game, p(4, 8), p(5, 5))
    relocate(game, p(4, 1), p(9, 11))
    if (burning) {
      game.map[5][5].unit!.health = 1
      game.map[4][5].fireUntilRound = 8
    }
    for (let row = 0; row < 10; row++) game.map[row][6].destroyed = true
    for (let column = 0; column < 12; column++) game.map[6][column].destroyed = true
    Reflect.set(game.mission, 'arena', { threatened: [p(5, 5)], nextDestructionTurn: 2 })
    game.turn = 1
    assert(reachableCells(game, p(5, 5)).length > 0, 'safe legal destinations exist inside the isolated pocket')
    game.turn = 0
    planEnemyAttacks(game)
    assert(endTurn(game), 'enemy turn begins')
    runEnemyTurn(game, () => 0)
    assert(game.winner === null && game.map.flat().some(cell => cell.unit?.unitID === 10) && !game.map[5][5].unit, `survival outranks approaching an inaccessible player${burning ? ' or entering lethal fire' : ''}`)
  }
})

test('an actually collapsed mountain no longer intercepts rifle forecasts or shots', () => {
  const game = duel(8)
  const player = game.map[4][1].unit!
  player.unitID = 1
  game.map[4][4].groundTypeID = 4
  Reflect.set(game.mission, 'arena', { threatened: [p(4, 4)], nextDestructionTurn: 2 })
  tick(game)
  assert(game.map[4][4].destroyed, 'mountain was destroyed by the real round transition')
  player.moved = true
  const forecast = attackForecast(game, p(4, 1), p(4, 8))
  assert(forecast?.impact?.column === 8 && forecast.damage === 3, 'forecast crosses the void to reach the BOSS')
  assert(attackOutcome(game, p(4, 1), p(4, 8))?.damage === 3 && game.map[4][8].unit?.health === 47, 'real rifle shot agrees with the forecast')
})

test('BOSS death wins when the last player and BOSS die to the same grenade', () => {
  const game = duel(7)
  relocate(game, p(4, 1), p(4, 7))
  const player = game.map[4][7].unit!
  player.unitID = 2
  player.health = 1
  player.moved = true
  game.map[4][8].unit!.health = 1
  assert(attackOutcome(game, p(4, 7), p(4, 8)) && game.winner === 0, 'final victory overrides simultaneous area-attack self-destruction')
})

test('BOSS death wins when a shared poison or fire tick kills both sides', () => {
  for (const cause of ['poison', 'fire']) {
    const game = duel(8)
    for (const position of [p(4, 1), p(4, 8)]) {
      const unit = game.map[position.row][position.column].unit!
      unit.health = 1
      if (cause === 'poison') { unit.poisonDamage = 1; unit.poisonTurns = 1 }
      else unit.burnUntilRound = 2
    }
    tick(game)
    assert(game.winner === 0 && !game.map.flat().some(cell => cell.unit), `${cause}: resolve all simultaneous losses before the result`)
  }
})

if (failures) throw new Error(`${failures} final BOSS tests failed`)
