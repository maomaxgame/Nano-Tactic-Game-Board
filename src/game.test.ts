import { attack, attackForecast, attackRange, canUndoMovement, createGame as createBalancedGame, endTurn, enemyTurnActions, hasAvailableActions, moveUnit, movementPath, previewUnit, reachableCells, runEnemyTurn, undoLastMovement, unitStatus } from './game.js'
import * as engine from './game.js'
import type { Game, GameCell, Position } from './game.js'
import { createExampleMap, type Cell } from './map.js'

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
  try {
    run()
    console.log(`✓ ${name}`)
  } catch (error) {
    failures++
    console.error(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function field(rows = 5, columns = 8): Cell[][] {
  const map: Cell[][] = Array.from({ length: rows }, () => Array.from({ length: columns }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][columns - 1].buildingID = 2
  map[2][1].unit = { unitID: 0, teamID: 0 }
  map[2][2].unit = { unitID: 0, teamID: 1 }
  return map
}
const p = (row: number, column: number): Position => ({ row, column })
const hp = (game: Game, row: number, column: number) => (game.map[row][column] as GameCell & { buildingHealth: number }).buildingHealth

// Combat scenarios enter phase 2 through the same stationary validation as player input.
function validateMovement(game: Game, from: Position) {
  if (game.map[from.row][from.column].unit?.teamID === 0) assert(moveUnit(game, from, from), 'validate movement before combat')
}

test('resolved effects retain immutable victims after lethal water and collision damage', () => {
  const game = createGame(field())
  validateMovement(game, p(2, 1))
  game.map[2][3].groundTypeID = 1
  const resolve = (engine as unknown as { attackOutcome?: (game: Game, from: Position, to: Position) => import('./game.js').AttackForecast | null }).attackOutcome
  assert(typeof resolve === 'function', 'committed attacks must expose their resolved outcome')
  const outcome = resolve(game, p(2, 1), p(2, 2))!
  const effects = outcome.effects as (typeof outcome.effects[number] & { unit?: import('./game.js').GameUnit | null })[]
  assert(effects.map(({ cause }) => cause).join(',') === 'hit,water', 'events must preserve causal resolution order')
  assert(effects[0].unit?.health === 12 && effects[1].unit?.health === 8, 'each victim snapshot must retain health before its own event')
  assert(effects[1].unit?.unitID === 0 && game.map[2][3].unit === null, 'drowned sprite must survive removal from game state')
  assert(resolve(game, p(2, 1), p(2, 2)) === null, 'animation data must not allow a second attack')
})

type IntentPreview = { order: number, from: Position, to: Position | null, status: string, outcome: { damage: number, defeated: boolean } | null }
function intentions(game: Game): IntentPreview[] {
  const preview = (engine as unknown as { enemyAttackPreviews?: (game: Game) => IntentPreview[] }).enemyAttackPreviews
  assert(typeof preview === 'function', 'engine must expose the exact ordered enemy intentions')
  return preview(game)
}

test('forecast and commit include a direct hit and one-cell push without preview mutation', () => {
  const game = createGame(field())
  validateMovement(game, p(2, 1))
  const before = JSON.stringify(game)
  const outcome = attackForecast(game, p(2, 1), p(2, 2))
  assert(outcome?.damage === 4 && outcome.remainingHealth === 8 && !outcome.defeated, 'direct damage must preserve unit stats')
  assert(JSON.stringify(game) === before, 'forecast must leave units, buildings, intents and flags unchanged')
  assert(attack(game, p(2, 1), p(2, 2)), 'legal attack must succeed')
  assert(game.map[2][2].unit === null && game.map[2][3].unit?.health === 8, 'survivor must be pushed exactly one cell')
  assert(game.map[2][1].unit?.attacked === true, 'attack budget must be spent once')
})

test('diagonal Rifle attacks are rejected without moving or damaging the target', () => {
  const map = field()
  map[2][1].unit!.unitID = 1
  map[2][2].unit = null
  map[3][2].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  validateMovement(game, p(2, 1))
  assert(!attack(game, p(2, 1), p(3, 2)), 'diagonal Rifle attack must reject')
  assert(game.map[3][2].unit?.health === 12 && game.map[3][3].unit === null, 'ranged shot must leave the survivor on its original cell')
})

test('direct-fire shooters never push at any range or damage cells behind the victim on either team', () => {
  for (const team of [0, 1] as const) for (const unitID of [1] as const) {
    for (const distance of [1, unitID === 1 ? 3 : 5]) for (const behind of ['water', 'mountain', 'unit', 'building', 'edge']) {
      const map = field(5, behind === 'edge' ? distance + 2 : 9)
      map[2][2].unit = null
      map[2][1].unit = { unitID, teamID: team }
      const target = p(2, 1 + distance), next = map[2][target.column + 1]
      map[2][target.column].unit = { unitID: 0, teamID: team === 0 ? 1 : 0 }
      if (next && behind === 'water') next.groundTypeID = 1
      if (next && behind === 'mountain') next.groundTypeID = 4
      if (next && behind === 'unit') next.unit = { unitID: 0, teamID: team }
      if (next && behind === 'building') next.buildingID = 1
      const game = createGame(map)
      validateMovement(game, p(2, 1))
      game.turn = team
      const before = JSON.stringify(game)
      const outcome = attackForecast(game, p(2, 1), target)!
      assert(outcome?.push === null && outcome.effects.length === 1 && outcome.effects[0].cause === 'hit', `${team}/${unitID}/${distance}/${behind}: shot must produce only dégâts directs`)
      assert(outcome.remainingHealth === (unitID === 1 ? 9 : 10), 'ranged damage must keep existing stats')
      assert(JSON.stringify(game) === before, 'ranged forecast must not mutate any state')
      assert(JSON.stringify(engine.attackOutcome(game, p(2, 1), target)) === JSON.stringify(outcome), 'forecast must equal committed outcome')
      assert(game.map[2][target.column].unit?.health === outcome.remainingHealth, 'ranged victim must stay on its cell')
      if (next?.unit) assert(game.map[2][target.column + 1].unit?.health === 12, 'neighbor must not suffer collision damage')
      if (next?.buildingID === 1) assert(hp(game, 2, target.column + 1) === 4, 'neighbor building must not suffer collision damage')
    }
  }
})

function pusherField(): Cell[][] {
  assert(engine.UNIT_STATS.length > 3, 'Pusher must be available before it can act')
  const map = field()
  map[2][1].unit!.unitID = 3
  return map
}

test('Pusher moves and pushes once with zero direct damage and an immutable exact forecast', () => {
  const game = createGame(pusherField())
  assert(game.map[2][1].unit?.health === 12, 'Pusher must start with 12 HP')
  assert(attackRange(game, p(2, 1)).length === 4, 'Pusher range must be one orthogonal cell')
  assert(reachableCells(game, p(2, 1)).some(({ row, column }) => row === 4 && column === 2), 'Pusher keeps three-step movement')
  validateMovement(game, p(2, 1))
  const before = JSON.stringify(game)
  const outcome = attackForecast(game, p(2, 1), p(2, 2))!
  assert(outcome?.damage === 0 && outcome.remainingHealth === 12 && outcome.effects.length === 0, 'pure push must not create a damaging or zero-value hit event')
  assert(JSON.stringify(game) === before, 'push forecast must not change health, flags, intents or position')
  assert(JSON.stringify(engine.attackOutcome(game, p(2, 1), p(2, 2))) === JSON.stringify(outcome), 'push forecast must match actual result')
  assert(game.map[2][2].unit === null && game.map[2][3].unit?.health === 12, 'push must move the unharmed enemy one cell')
  assert(game.map[2][1].unit?.attacked === true && !attack(game, p(2, 1), p(2, 3)), 'one push consumes the normal attack action')
  assert(!moveUnit(game, p(2, 1), p(3, 1)) && !hasAvailableActions(game), 'push consumes any remaining player movement')
})

test('Pusher preserves blocked collisions, terrain deaths and safe bridges', () => {
  for (const scenario of ['water', 'bridge', 'mountain', 'unit', 'building', 'edge']) {
    const map = pusherField()
    if (scenario === 'water' || scenario === 'bridge') map[2][3].groundTypeID = 1
    if (scenario === 'bridge') map[2][3].buildingID = 3
    if (scenario === 'mountain') map[2][3].groundTypeID = 4
    if (scenario === 'unit') map[2][3].unit = { unitID: 1, teamID: 0 }
    if (scenario === 'building') map[2][3].buildingID = 1
    if (scenario === 'edge') map[2] = map[2].slice(0, 3)
    const game = createGame(map)
    validateMovement(game, p(2, 1))
    const outcome = attackForecast(game, p(2, 1), p(2, 2))!
    assert(!outcome.effects.some(({ cause }) => cause === 'hit'), 'Pusher never causes a direct hit')
    assert(JSON.stringify(engine.attackOutcome(game, p(2, 1), p(2, 2))) === JSON.stringify(outcome), `${scenario}: forecast and action must agree`)
    if (scenario === 'water') assert(outcome.defeated && game.map[2][3].unit === null && outcome.effects[0].cause === 'water', 'open water must destroy the pushed enemy')
    else if (scenario === 'bridge') assert(!outcome.push?.blocked && game.map[2][3].unit?.health === 12, 'bridge must support an unharmed pushed enemy')
    else {
      assert(outcome.push?.blocked === true && game.map[2][2].unit?.health === (scenario === 'unit' ? 10 : 11), 'blocked victim takes the expected collision damage and stays put')
      if (scenario === 'unit') assert(game.map[2][3].unit?.health === 10, 'blocker allied to Pusher is immune to opposing collision')
      if (scenario === 'building') assert(hp(game, 2, 3) === 3, 'blocking building suffers existing collision damage')
    }
  }
})

test('opposing units pushed into an attacker ally take two collision HP on both teams', () => {
  for (const team of [0, 1] as const) for (const unitID of [0, 3] as const) for (const afterHit of [0, 1, 2, 3, 12]) {
    const directDamage = engine.UNIT_STATS[unitID].damage
    if (directDamage + afterHit === 0) continue
    const map = field()
    map[2][1].unit = { unitID, teamID: team }
    map[2][2].unit = { unitID: 0, teamID: team === 0 ? 1 : 0 }
    map[2][3].unit = { unitID: 1, teamID: team }
    const game = createGame(map)
    validateMovement(game, p(2, 1))
    game.turn = team
    const victim = game.map[2][2].unit!, blocker = game.map[2][3].unit!
    victim.health = directDamage + afterHit
    const before = JSON.stringify(game), blockerBefore = JSON.stringify(blocker)
    const forecast = attackForecast(game, p(2, 1), p(2, 2))!
    const remaining = Math.max(0, afterHit - 2)
    assert(forecast.remainingHealth === remaining && forecast.damage === directDamage + afterHit - remaining, 'collision adds two HP to direct damage, capped to remaining health')
    assert(forecast.defeated === (remaining === 0), 'collision and direct kills must report the actual defeat')
    const collisions = forecast.effects.filter(({ cause }) => cause === 'collision')
    assert(collisions.length === (afterHit ? 1 : 0), 'only a living victim collides; the attacker ally takes no collision damage')
    if (afterHit) {
      assert(collisions[0].damage === Math.min(2, afterHit) && collisions[0].position.column === 2, 'collision effect must report actual damage to the pushed unit')
      assert(forecast.push?.blocked === true && forecast.push.to.column === 3, 'collision stays blocked against the allied occupant')
    } else assert(forecast.push === null, 'a direct kill must not push a corpse')
    assert(JSON.stringify(game) === before, 'collision forecast must not mutate any game state')
    const outcome = engine.attackOutcome(game, p(2, 1), p(2, 2))
    assert(JSON.stringify(outcome) === JSON.stringify(forecast), 'collision forecast and committed outcome must agree exactly')
    assert(victim.health === remaining && game.map[2][2].unit === (remaining ? victim : null), 'survivors stay put and defeated victims are removed')
    assert(game.map[2][3].unit === blocker && JSON.stringify(blocker) === blockerBefore && game.map[2][4].unit === null, 'blocking ally stays intact without displacement or chain pushing')
    assert(game.map[2][1].unit!.attacked, 'collision must consume the attack action')
  }
})

test('collision damages both units without chain pushing or overwriting either', () => {
  const map = field()
  map[2][3].unit = { unitID: 1, teamID: 1 }
  const game = createGame(map)
  validateMovement(game, p(2, 1))
  const outcome = attackForecast(game, p(2, 1), p(2, 2))
  assert(outcome?.damage === 5 && outcome.remainingHealth === 7, 'forecast must include direct and collision damage')
  attack(game, p(2, 1), p(2, 2))
  assert(game.map[2][2].unit?.health === 7 && game.map[2][3].unit?.health === 9, 'both collision participants must lose one HP')
  assert(game.map[2][4].unit === null, 'blocked unit must not chain push')
})

test('collision damages a building and ruins become traversable', () => {
  const map = field()
  map[2][3].buildingID = 1
  map[2][4].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  validateMovement(game, p(2, 1))
  assert(hp(game, 2, 3) === 4 && reachableCells(game, p(2, 4)).some(({ row, column }) => row === 2 && column === 3), 'live building must allow walking')
  game.map[2][3].buildingHealth = 1
  attack(game, p(2, 1), p(2, 2))
  assert(hp(game, 2, 3) === 0 && game.map[2][2].unit?.health === 7, 'collision must destroy a one-HP building and hurt pushed unit')
  assert(moveUnit(game, p(2, 4), p(2, 3)), 'destroyed building must leave traversable ruins')
})

test('mountains and map edges block pushes with one collision damage', () => {
  for (const edge of [false, true]) {
    const map = field()
    if (edge) {
      map[2][1].unit = null
      map[2][2].unit = null
      map[2][6].unit = { unitID: 0, teamID: 0 }
      map[2][7].unit = { unitID: 0, teamID: 1 }
    } else map[2][3].groundTypeID = 4
    const game = createGame(map)
    const from = p(2, edge ? 6 : 1), target = p(2, edge ? 7 : 2)
    validateMovement(game, from)
    const outcome = attackForecast(game, from, target)
    assert(outcome?.damage === 5 && outcome.remainingHealth === 7, 'blocked push must be forecast as five total damage')
    attack(game, from, target)
    assert(game.map[target.row][target.column].unit?.health === 7, 'blocked survivor must remain at original position')
  }
})

test('water destroys pushed units while bridges safely support them', () => {
  for (const bridge of [false, true]) {
    const map = field()
    map[2][3].groundTypeID = 1
    if (bridge) map[2][3].buildingID = 3
    const game = createGame(map)
    validateMovement(game, p(2, 1))
    const outcome = attackForecast(game, p(2, 1), p(2, 2))
    assert(outcome?.remainingHealth === (bridge ? 8 : 0) && outcome.defeated === !bridge, 'forecast must distinguish bridge from open water')
    attack(game, p(2, 1), p(2, 2))
    assert(game.map[2][2].unit === null && (bridge ? game.map[2][3].unit?.health === 8 : game.map[2][3].unit === null), 'water/bridge result must match preview')
    assert(game.winner === (bridge ? null : 0), 'eliminating final enemy must now win survival immediately')
  }
})

test('a direct kill never pushes a corpse or damages the cell behind it', () => {
  const map = field()
  map[2][3].buildingID = 1
  const game = createGame(map)
  validateMovement(game, p(2, 1))
  game.map[2][2].unit!.health = 3
  assert(attackForecast(game, p(2, 1), p(2, 2))?.damage === 3, 'overkill must clamp reported damage')
  attack(game, p(2, 1), p(2, 2))
  assert(game.map[2][2].unit === null && hp(game, 2, 3) === 4, 'direct kill must not cause a push collision')
})

test('invalid, used, out-of-turn and terminal attacks never mutate state', () => {
  const game = createGame(field())
  validateMovement(game, p(2, 1))
  for (const target of [p(2, 1), p(0, 7), p(2, 5), p(-1, 1), p(50, 50)]) {
    const before = JSON.stringify(game)
    assert(attackForecast(game, p(2, 1), target) === null && !attack(game, p(2, 1), target), 'invalid target must reject')
    assert(JSON.stringify(game) === before, 'invalid attack must not change anything')
  }
  for (const state of ['used', 'enemy', 'terminal']) {
    const blocked = createGame(field())
    validateMovement(blocked, p(2, 1))
    if (state === 'used') blocked.map[2][1].unit!.attacked = true
    if (state === 'enemy') endTurn(blocked)
    if (state === 'terminal') blocked.winner = 0
    const before = JSON.stringify(blocked)
    assert(attackForecast(blocked, p(2, 1), p(2, 2)) === null && !attack(blocked, p(2, 1), p(2, 2)), 'unavailable attack must reject')
    assert(JSON.stringify(blocked) === before, 'rejected attack must leave flags and intentions intact')
  }
})

test('movement retains allied passage, role budget and single-use movement', () => {
  const map = field()
  map[2][2].unit!.teamID = 0
  map[4][0].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  const ally = game.map[2][2].unit
  assert(JSON.stringify(movementPath(game, p(2, 1), p(2, 4))) === JSON.stringify([p(2, 2), p(2, 3), p(2, 4)]), 'path must cross ally along shortest route')
  assert(!moveUnit(game, p(2, 1), p(2, 2)) && !moveUnit(game, p(2, 1), p(2, 7)), 'occupied and beyond-five-step destinations must reject')
  assert(moveUnit(game, p(2, 1), p(2, 4)) && game.map[2][2].unit === ally, 'allied passage must preserve ally')
  assert(!moveUnit(game, p(2, 4), p(2, 5)), 'second move must reject')
})

test('mountains and open water block paths; buildings, forest and bridges do not', () => {
  const map = field()
  map[1][1].groundTypeID = 4
  map[3][1].groundTypeID = 1
  map[2][0].buildingID = 2
  map[2][2].unit = null
  map[2][2].groundTypeID = 3
  map[4][7].unit = { unitID: 0, teamID: 1 }
  map[2][3].groundTypeID = 1
  map[2][3].buildingID = 3
  const game = createGame(map)
  const moves = reachableCells(game, p(2, 1)).map(({ row, column }) => `${row},${column}`)
  assert(!moves.includes('1,1') && !moves.includes('3,1') && moves.includes('2,0'), 'blocked terrain is excluded while buildings remain reachable')
  assert(moves.includes('2,2') && moves.includes('2,3'), 'forest and bridge must be walkable')
})

test('unit ranges and move-before-attack are preserved while attacks end player actions', () => {
  for (const [unitID, range] of [[0, 1], [1, 3], [2, 5], [3, 1]] as const) {
    for (const moveFirst of [false, true]) {
      const map = field(5, 10)
      map[2][1].unit!.unitID = unitID
      map[2][2].unit = null
      map[2][1 + range].unit = { unitID: 0, teamID: 1 }
      const game = createGame(map)
      assert(attackRange(game, p(2, 1)).some(({ row, column }) => row === 2 && column === 1 + range), 'maximum range must remain legal')
      assert(attackRange(game, p(2, 1)).some(({ row, column }) => row === 2 && column === 2 + range) === (unitID === 1), 'only Rifle extends to board edge')
      if (moveFirst) assert(moveUnit(game, p(2, 1), unitID === 1 ? p(2, 2) : p(1, 2)), 'move before attack must work')
      else validateMovement(game, p(2, 1))
      const from = moveFirst ? (unitID === 1 ? p(2, 2) : p(1, 2)) : p(2, 1)
      assert(attack(game, from, p(2, 1 + range)), 'attack must remain available')
      if (!moveFirst) assert(!moveUnit(game, from, p(3, 1)), 'move after attack must be rejected')
      assert(!hasAvailableActions(game), 'sole player must have no action after both budgets are spent')
    }
  }
})

test('enemy inspection and status previews do not refresh live action flags', () => {
  const game = createGame(field())
  const enemy = game.map[2][2].unit!
  enemy.moved = true
  enemy.attacked = true
  const before = JSON.stringify(game)
  const preview = previewUnit(game, p(2, 2))
  assert(preview.moves.length > 0 && preview.targets.some(({ row, column }) => row === 2 && column === 1), 'enemy inspection must expose geometry')
  assert(JSON.stringify(game) === before && unitStatus(enemy) === 'Deux phases terminées', 'inspection must not spend or refresh actions')
})

test('enemy intention is visible before input and does not follow a moved player', () => {
  const game = createGame(field())
  const before = JSON.stringify(game)
  const initial = intentions(game)[0]
  assert(initial.from.row === 2 && initial.from.column === 2 && initial.to?.row === 2 && initial.to.column === 1 && initial.outcome?.damage === 4, 'initial attack must announce exact origin, target and damage')
  assert(JSON.stringify(game) === before, 'ordered preview must not mutate live match')
  assert(moveUnit(game, p(2, 1), p(3, 1)), 'player must be able to evade')
  assert(intentions(game)[0].to?.row === 2 && intentions(game)[0].status === 'miss', 'enemy must keep announced cell, now empty')
  endTurn(game)
  const actions = Array.from(enemyTurnActions(game))
  const shot = actions.find((action) => action.kind === 'attack')
  assert(shot?.kind === 'attack' && shot.to.row === 2 && shot.to.column === 1 && shot.damage === 0, 'enemy must miss rather than retarget')
  assert(game.map[3][1].unit?.health === 12, 'evading unit must not take hidden damage')
})

test('pushing translates locked intent with attacker and death cancels it', () => {
  const game = createGame(field())
  validateMovement(game, p(2, 1))
  attack(game, p(2, 1), p(2, 2))
  const shifted = intentions(game)[0]
  assert(shifted.from.column === 3 && shifted.to?.column === 2 && shifted.status === 'miss', 'pushed enemy must attack translated cell, not old player')
  endTurn(game)
  runEnemyTurn(game)
  assert(game.map[2][1].unit?.health === 12, 'shifted attack must not secretly reacquire player')
  const killed = createGame(field())
  validateMovement(killed, p(2, 1))
  killed.map[2][2].unit!.health = 4
  attack(killed, p(2, 1), p(2, 2))
  assert(intentions(killed).length === 0 && killed.winner === 0, 'final attacker death must cancel intent and win survival')
})

test('ordered preview simulates friendly fire and cancels an enemy killed before its attack', () => {
  const map = field()
  map[2][1].unit = null
  map[2][1].buildingID = 1
  map[1][2].unit = { unitID: 0, teamID: 0 }
  map[3][1].unit = { unitID: 0, teamID: 1 }
  const game = createGame(map)
  validateMovement(game, p(1, 2))
  game.map[3][1].unit!.health = 4
  attack(game, p(1, 2), p(2, 2))
  const before = JSON.stringify(game)
  const plans = intentions(game)
  assert(plans.length === 1 && plans[0].from.row === 3 && plans[0].to?.column === 1 && plans[0].outcome?.defeated === true, 'first projected strike must kill friendly enemy and cancel its later shot')
  assert(JSON.stringify(game) === before, 'multi-strike simulation must leave all real units intact')
  endTurn(game)
  const actions = Array.from(enemyTurnActions(game)).filter(({ kind }) => kind === 'attack')
  assert(actions.length === 1 && game.map[3][1].unit === null, 'resolved attacks must agree with friendly-fire cancellation')
  assert(hp(game, 2, 1) === 4, 'cancelled enemy must not damage protected building')
})

test('enemies prioritize buildings and building damage matches locked forecast', () => {
  const map = field()
  map[2][3].buildingID = 2
  const game = createGame(map)
  const planned = intentions(game)[0]
  assert(planned.to?.column === 3 && planned.outcome?.damage === 4, 'adjacent building must be prioritized over adjacent player')
  endTurn(game)
  runEnemyTurn(game)
  assert(hp(game, 2, 3) === 0 && game.map[2][1].unit?.health === 12, 'only announced building must receive direct damage')
})

test('building destruction on final round defeats before survival can win', () => {
  const map = field()
  map[0][7].buildingID = 0
  map[2][3].buildingID = 1
  const game = createGame(map)
  game.playerTurn = game.mission.turnLimit!
  game.completedRounds = game.playerTurn - 1
  game.map[2][3].buildingHealth = 4
  endTurn(game)
  runEnemyTurn(game)
  assert(game.winner === 1 && String(game.resultReason) === 'buildings' && hp(game, 2, 3) === 0, 'last building loss must defeat, including final round')
})

test('losing one building is allowed while losing all players defeats immediately', () => {
  const map = field()
  map[2][3].buildingID = 1
  const game = createGame(map)
  game.map[2][3].buildingHealth = 4
  endTurn(game)
  runEnemyTurn(game)
  assert(game.winner === null && hp(game, 2, 3) === 0, 'another intact building must keep mission alive')
  const loss = createGame(field())
  loss.map[2][1].unit!.health = 4
  endTurn(loss)
  runEnemyTurn(loss)
  assert(loss.winner === 1 && String(loss.resultReason) === 'elimination', 'last player loss must defeat immediately')
})

test('fortress entry never captures and building-free maps use elimination', () => {
  const map = field()
  map[2][0].buildingID = 2
  const game = createGame(map)
  assert(moveUnit(game, p(2, 1), p(2, 0)) && game.winner === null, 'fortress entry must not cause capture victory')
  const empty = field()
  empty[0][7].buildingID = 0
  assert(createGame(empty).winner === null, 'building-free elimination must remain playable')
})

test('enemy preparation routes around terrain and publishes next intentions before player control', () => {
  const map = field()
  map[2][2].unit = null
  map[4][7].unit = { unitID: 0, teamID: 1 }
  map[3][7].groundTypeID = 4
  const game = createGame(map)
  assert(intentions(game)[0].status === 'wait', 'out-of-range enemy must not invent a hidden first attack')
  endTurn(game)
  const actions = Array.from(enemyTurnActions(game))
  const move = actions.find((action) => action.kind === 'move')
  assert(move?.kind === 'move' && move.path.length <= 5 && !move.path.some(({ row, column }) => row === 3 && column === 7), 'preparation must use legal route around mountain')
  assert(game.turn === 0 && game.playerTurn === 2 && intentions(game).length === 1, 'next intention must exist when player receives control')
})

test('resuming a completed enemy generator does not advance or attack twice', () => {
  const game = createGame(field())
  moveUnit(game, p(2, 1), p(4, 1))
  endTurn(game)
  const actions = enemyTurnActions(game)
  Array.from(actions)
  const before = JSON.stringify(game)
  assert(actions.next().done === true && JSON.stringify(game) === before && game.playerTurn === 2, 'completed generator must remain inert')
  assert(Array.from(enemyTurnActions(game)).length === 0 && JSON.stringify(game) === before, 'out-of-turn generator must remain inert')
})

test('a translated off-map intention cancels rather than retargeting', () => {
  const map = field()
  map[2][1].unit = { unitID: 2, teamID: 1 }
  map[2][2].unit = { unitID: 0, teamID: 0 }
  map[1][0].buildingID = 1
  const game = createGame(map)
  validateMovement(game, p(2, 2))
  assert(attack(game, p(2, 2), p(2, 1)), 'player must push attacker to left edge')
  const shifted = intentions(game)[0]
  assert(shifted.from.column === 0 && shifted.to?.column === -1 && shifted.status === 'off-map', 'relative target outside board must be shown as cancelled')
  endTurn(game)
  const shots = Array.from(enemyTurnActions(game)).filter(({ kind }) => kind === 'attack')
  assert(shots.length === 0 && hp(game, 1, 0) === 4, 'cancelled attack must never reacquire the building')
})

test('authored battle opening disrupts threats while preserving the squad and western house', () => {
  const game = createGame(createExampleMap(), () => .999999)
  validateMovement(game, p(3, 2))
  validateMovement(game, p(6, 3))
  assert(moveUnit(game, p(6, 4), p(5, 3)) && attack(game, p(5, 3), p(5, 4)), 'Pusher must flank and push the river-side enemy into water')
  assert(attack(game, p(3, 2), p(3, 3)) && attack(game, p(6, 3), p(3, 4)), 'coordinated pushes must disrupt the melee threat')
  endTurn(game)
  runEnemyTurn(game)
  assert(game.winner === null && game.playerTurn === 2 && hp(game, 4, 2) === 4, 'coordinated opening must protect the western house through the first enemy preparation')
  assert(game.map.flat().filter(({ unit }) => unit?.teamID === 0).length === 5, 'all five player roles must survive the opening')
})

test('enemy turn order follows the same living units through pushes and deaths without spending actions', () => {
  const order = (engine as unknown as { enemyTurnOrder?: (game: Game) => { order: number, position: Position, unitID: number, resolved: boolean }[] }).enemyTurnOrder
  assert(typeof order === 'function', 'game must expose current enemy initiative identities and positions')
  const map = field()
  map[4][6].unit = { unitID: 3, teamID: 1 }
  const game = createGame(map)
  validateMovement(game, p(2, 1))
  const before = JSON.stringify(game)
  assert(order(game).map(({ order, unitID }) => `${order}:${unitID}`).join(',') === '1:0,2:3', 'rail must follow actual engine attack order and unit types')
  assert(JSON.stringify(game) === before, 'initiative inspection cannot change turn, selection or actions')
  attack(game, p(2, 1), p(2, 2))
  assert(order(game)[0].position.column === 3, 'pushed enemy must retain identity at its new position')
  game.map[2][3].unit!.health = 4
  game.map[2][1].unit!.attacked = false
  game.map[2][1].unit!.moved = false
  moveUnit(game, p(2, 1), p(2, 2))
  attack(game, p(2, 2), p(2, 3))
  assert(order(game).length === 1 && order(game)[0].order === 2, 'dead enemy disappears without relabelling remaining attack order')
})

test('player attacks require validated movement, invalid attacks spend nothing, and enemies still reposition', () => {
  for (const unitID of [0, 1, 2, 3, 4] as const) {
    const map = field()
    map[2][1].unit!.unitID = unitID
    const game = createGame(map)
    const before = JSON.stringify(game)
    assert(!attack(game, p(2, 1), p(2, 2)) && JSON.stringify(game) === before, 'premature attack must be atomic')
    validateMovement(game, p(2, 1))
    assert(attack(game, p(2, 1), p(2, 2)), 'valid player attack must resolve')
    assert(game.map[2][1].unit!.moved && game.map[2][1].unit!.attacked && reachableCells(game, p(2, 1)).length === 0, 'every player attack type must preserve completed movement')
    assert(!moveUnit(game, p(2, 1), p(3, 1)), 'player may not move after attacking')
    const moving = createGame(map)
    assert(moveUnit(moving, p(2, 1), p(3, 2)) && attack(moving, p(3, 2), p(2, 2)), 'move then attack must remain legal')
    const invalid = createGame(map)
    assert(!attack(invalid, p(2, 1), p(0, 7)) && !invalid.map[2][1].unit!.moved && !invalid.map[2][1].unit!.attacked, 'failed attack cannot spend movement or attack')
  }
  const enemy = createGame(field())
  endTurn(enemy)
  const phases = Array.from(enemyTurnActions(enemy))
  assert(phases.some(({ kind }) => kind === 'attack') && phases.some(({ kind }) => kind === 'move'), 'enemy attack then reposition must remain unchanged')
})

test('direct fire hits only the first unit on its path, including allies, on both teams', () => {
  for (const team of [0, 1] as const) {
    const map = field()
    map[2][1].unit = { unitID: 1, teamID: team }
    map[2][2].unit = { unitID: 0, teamID: team }
    map[2][3].unit = { unitID: 0, teamID: team === 0 ? 1 : 0 }
    map[2][4].unit = { unitID: 0, teamID: team === 0 ? 1 : 0 }
    const game = createGame(map)
    validateMovement(game, p(2, 1))
    game.turn = team
    const before = JSON.stringify(game)
    const forecast = attackForecast(game, p(2, 1), p(2, 4))!
    assert(forecast.effects.length === 1 && forecast.effects[0].position.column === 2, 'nearest unit must intercept the shot')
    assert(forecast.damage === 3 && forecast.push === null, 'direct shot keeps base damage without push')
    assert(JSON.stringify(game) === before, 'interception forecast must be pure')
    assert(JSON.stringify(engine.attackOutcome(game, p(2, 1), p(2, 4))) === JSON.stringify(forecast), 'interception forecast must equal actual shot')
    assert(game.map[2][2].unit?.health === 9 && game.map[2][3].unit?.health === 12 && game.map[2][4].unit?.health === 12, 'only first unit takes damage')
  }
})

test('direct shots stop at intact buildings and mountains, but pass ruins and nonblocking terrain', () => {
  for (const obstacle of ['building', 'mountain', 'ruin', 'forest', 'water', 'bridge']) {
    const map = field()
    map[2][1].unit!.unitID = 1
    map[2][2].unit = null
    map[2][4].unit = { unitID: 0, teamID: 1 }
    if (obstacle === 'building' || obstacle === 'ruin') map[2][2].buildingID = 1
    if (obstacle === 'mountain') map[2][2].groundTypeID = 4
    if (obstacle === 'forest') map[2][2].groundTypeID = 3
    if (obstacle === 'water' || obstacle === 'bridge') map[2][2].groundTypeID = 1
    if (obstacle === 'bridge') map[2][2].buildingID = 3
    const game = createGame(map)
    validateMovement(game, p(2, 1))
    if (obstacle === 'ruin') game.map[2][2].buildingHealth = 0
    const result = engine.attackOutcome(game, p(2, 1), p(2, 4))!
    const blocked = obstacle === 'building' || obstacle === 'mountain'
    assert(game.map[2][4].unit?.health === (blocked ? 12 : 9), `${obstacle}: target damage must reflect obstruction`)
    assert(result.effects.length === (obstacle === 'mountain' ? 0 : 1), 'obstacles cannot create additional hits')
    if (obstacle === 'building') assert(hp(game, 2, 2) === 1, 'building must receive the direct hit')
  }
})

test('Rifle rejects non-cardinal aim in both directions without changing any state', () => {
  for (const reverse of [false, true]) {
    const map = field()
    for (const row of map) for (const cell of row) cell.unit = null
    const from = reverse ? p(2, 3) : p(1, 1), to = reverse ? p(1, 1) : p(2, 3)
    map[from.row][from.column].unit = { unitID: 1, teamID: 0 }
    map[to.row][to.column].unit = { unitID: 0, teamID: 1 }
    const game = createGame(map)
    validateMovement(game, from)
    const before = JSON.stringify(game)
    assert(engine.attackOutcome(game, from, to) === null && JSON.stringify(game) === before, 'non-cardinal shot must reject without spending actions or damage')
  }
})

test('grenades cross intervening units and damage the five-cell cross, allies and stacked buildings once', () => {
  for (const team of [0, 1] as const) {
    const map = field()
    map[2][1].unit = { unitID: 2, teamID: team }
    map[2][2].unit = { unitID: 1, teamID: team }
    const cross = [p(2, 4), p(1, 4), p(3, 4), p(2, 3), p(2, 5)]
    for (const [index, pos] of cross.entries()) map[pos.row][pos.column].unit = { unitID: 0, teamID: index % 2 === 0 ? (team === 0 ? 1 : 0) : team }
    map[2][4].buildingID = 1
    map[1][4].buildingID = 1
    map[1][3].unit = { unitID: 0, teamID: team }
    const game = createGame(map)
    validateMovement(game, p(2, 1))
    game.turn = team
    game.secondaryObjective.id = 'perfect-buildings'
    const before = JSON.stringify(game)
    const forecast = attackForecast(game, p(2, 1), p(2, 4))!
    assert(forecast.effects.length === 7 && forecast.effects.every(({ damage, position }) => damage === (position.row === 2 && position.column === 4 ? 2 : 1)), 'five units and two stacked buildings must each take one hit: 2 at center, 1 around it')
    assert(JSON.stringify(game) === before, 'blast forecast must preserve all state and objectives')
    assert(JSON.stringify(engine.attackOutcome(game, p(2, 1), p(2, 4))) === JSON.stringify(forecast), 'blast forecast must exactly equal actual outcome')
    assert(cross.every(({ row, column }) => game.map[row][column].unit?.health === (row === 2 && column === 4 ? 10 : 11)), 'blast falloff must apply to both teams equally')
    assert(hp(game, 2, 4) === 2 && hp(game, 1, 4) === 3 && game.secondaryObjective.failed, 'building hits must apply falloff and update mission objectives')
    assert(game.map[2][2].unit?.health === 10 && game.map[1][3].unit?.health === 12, 'flight path and diagonals outside cross stay unaffected')
  }
})

test('grenade cross clips at corners without diagonal damage or duplicate hits', () => {
  const map = field()
  map[2][1].unit = { unitID: 2, teamID: 0 }
  map[2][2].unit = null
  map[0][0].unit = { unitID: 0, teamID: 1 }
  map[0][1].buildingID = 1
  map[1][0].buildingID = 1
  map[1][1].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  validateMovement(game, p(2, 1))
  const outcome = engine.attackOutcome(game, p(2, 1), p(0, 0))!
  assert(outcome.effects.length === 3 && hp(game, 0, 1) === 3 && hp(game, 1, 0) === 3, 'corner blast affects only three valid cells, with lower damage around center')
  assert(game.map[1][1].unit?.health === 12 && game.map[0][0].unit?.health === 10, 'diagonal unit is safe and target takes damage only once')
})

test('ordered enemy previews and real attacks share intercepted and grenade impacts', () => {
  for (const unitID of [1, 2] as const) {
    const map = field()
    map[2][1].unit = { unitID, teamID: 1 }
    map[2][2].unit = { unitID: 0, teamID: 1 }
    map[2][4].unit = { unitID: 0, teamID: 0 }
    const game = createGame(map)
    game.enemyIntents[0].offset = { row: 0, column: 3 }
    const before = JSON.stringify(game)
    const plan = engine.enemyAttackPreviews(game)[0]
    assert(plan.to?.column === 4 && plan.outcome?.impact?.column === (unitID === 1 ? 2 : 4), 'intent keeps planned cell and exposes resolved impact')
    assert((plan.outcome?.blast?.length ?? 0) === (unitID === 2 ? 5 : 0), 'only grenades expose a five-cell blast')
    assert(JSON.stringify(game) === before, 'ordered previews must not change live state')
    endTurn(game)
    const action = enemyTurnActions(game).next().value
    assert(action?.kind === 'attack' && JSON.stringify(action.outcome) === JSON.stringify(plan.outcome), 'enemy preview and actual first attack must agree')
    assert(action.to.column === plan.outcome!.impact!.column, 'enemy presentation must end at actual impact')
  }
})

test('grenade self-damage can end a mission with the exact forecast effects', () => {
  const map = field()
  map[2][1].unit!.unitID = 2
  const game = createGame(map)
  validateMovement(game, p(2, 1))
  game.map[2][1].unit!.health = 1
  game.map[2][2].unit!.health = 2
  const forecast = attackForecast(game, p(2, 1), p(2, 2))!
  assert(forecast.effects.filter(({ defeated }) => defeated).length === 2, 'forecast must include both target and launcher death')
  assert(JSON.stringify(engine.attackOutcome(game, p(2, 1), p(2, 2))) === JSON.stringify(forecast), 'terminal blast must resolve once as forecast')
  assert(game.winner === 1 && game.map[2][1].unit === null, 'friendly-fire defeat must use existing mission result rules')
})


test('live houses and fortresses allow player entry and passage without relaxing enemy navigation', () => {
  for (const buildingID of [1, 2] as const) {
    const map = field()
    map[2][2].unit = null
    map[2][2].buildingID = buildingID
    map[4][7].unit = { unitID: 0, teamID: 1 }
    const game = createGame(map)
    assert(reachableCells(game, p(2, 1)).some((cell) => cell.row === 2 && cell.column === 2), 'live building must be reachable')
    assert(JSON.stringify(movementPath(game, p(2, 1), p(2, 3))) === JSON.stringify([p(2, 2), p(2, 3)]), 'path must pass through building')
    assert(moveUnit(game, p(2, 1), p(2, 2)), 'player must be able to stop on building')
    assert(game.map[2][2].buildingHealth === 4, 'entering must preserve building')
    game.turn = 1
    game.map[4][6].buildingID = buildingID
    game.map[4][6].buildingHealth = 4
    assert(!reachableCells(game, p(4, 7)).some((cell) => cell.row === 4 && cell.column === 6), 'enemy must still avoid buildings')
  }
})

test('undo uses reverse order, locks the acting unit, and preserves other actions', () => {
  const map = field()
  map[2][1].unit = null
  map[2][2].unit = null
  for (const column of [1, 3, 5]) map[3][column].unit = { unitID: 0, teamID: 0 }
  map[1][3].unit = { unitID: 0, teamID: 1 }
  map[3][3].unit!.unitID = 1
  const game = createGame(map)
  assert(moveUnit(game, p(3, 1), p(2, 1)), 'A moves')
  assert(moveUnit(game, p(3, 3), p(2, 3)), 'B moves')
  assert(moveUnit(game, p(3, 5), p(2, 5)), 'C moves')
  const beforePreview = JSON.stringify(game)
  assert(attackForecast(game, p(2, 3), p(1, 3)) !== null && JSON.stringify(game) === beforePreview, 'forecast is pure')
  assert(attack(game, p(2, 3), p(1, 3)), 'B acts')
  assert(canUndoMovement(game), 'eligible moves remain')
  assert(JSON.stringify(undoLastMovement(game)) === JSON.stringify({ from: p(2, 5), to: p(3, 5) }), 'undo C first')
  assert(JSON.stringify(undoLastMovement(game)) === JSON.stringify({ from: p(2, 1), to: p(3, 1) }), 'skip B and undo A')
  assert(!canUndoMovement(game) && undoLastMovement(game) === null, 'B remains locked')
  assert(game.map[1][3].unit!.health === 9 && game.map[2][3].unit!.attacked, 'other action and damage remain')
  assert(!moveUnit(game, p(2, 3), p(3, 3)) && moveUnit(game, p(3, 1), p(2, 1)), 'only undone actor may move again')
})

test('rejected actions keep undo available while an intercepted shot locks movement', () => {
  const map = field()
  map[2][1].unit = null
  map[2][2].unit = null
  map[3][1].unit = { unitID: 1, teamID: 0 }
  map[2][4].unit = { unitID: 0, teamID: 1 }
  map[2][2].buildingID = 1
  const game = createGame(map)
  assert(moveUnit(game, p(3, 1), p(2, 1)), 'move succeeds')
  assert(attackForecast(game, p(2, 1), p(2, 4)) !== null, 'valid forecast')
  assert(!attack(game, p(2, 1), p(4, 7)) && canUndoMovement(game), 'rejected attack leaves undo available')
  const result = engine.attackOutcome(game, p(2, 1), p(2, 4))
  assert(result?.impact?.column === 2 && game.map[2][4].unit?.health === 12, 'shot misses intended target when intercepted')
  assert(!canUndoMovement(game) && !moveUnit(game, p(2, 1), p(3, 1)), 'committed miss locks movement and undo')
})

test('blocked origins keep chronology until free and undo the current living actor', () => {
  const map = field()
  map[2][1].unit = null
  map[2][2].unit = null
  map[4][7].unit = { unitID: 0, teamID: 1 }
  for (const column of [1, 3, 5]) map[3][column].unit = { unitID: 0, teamID: 0 }
  const game = createGame(map)
  assert(moveUnit(game, p(3, 5), p(2, 5)), 'D moves')
  assert(moveUnit(game, p(3, 1), p(2, 1)), 'A leaves origin')
  assert(moveUnit(game, p(3, 3), p(3, 1)), 'B occupies A origin')
  game.map[4][1].unit = { unitID: 0, teamID: 1, health: 12, moved: false, attacked: false }
  assert(attack(game, p(3, 1), p(4, 1)), 'B acts')
  assert(JSON.stringify(undoLastMovement(game)) === JSON.stringify({ from: p(2, 5), to: p(3, 5) }), 'skip blocked A and undo D')
  assert(!canUndoMovement(game), 'all remaining origins blocked')
  game.map[3][1].unit = null
  const actor = game.map[2][1].unit!
  actor.health = 3
  game.map[2][1].unit = null
  game.map[1][1].unit = actor
  assert(canUndoMovement(game), 'free origin restores eligibility')
  assert(JSON.stringify(undoLastMovement(game)) === JSON.stringify({ from: p(1, 1), to: p(3, 1) }), 'undo from displaced position')
  assert((game.map[3][1] as GameCell).unit === actor && actor.health === 3 && !actor.moved, 'restore same damaged actor and movement')
})

test('undo ignores removed actors, enforces turn and winner guards, and clears at end turn', () => {
  const game = createGame(field())
  assert(moveUnit(game, p(2, 1), p(3, 1)), 'move succeeds')
  game.winner = 0
  assert(!canUndoMovement(game) && undoLastMovement(game) === null, 'winner blocks undo')
  game.winner = null
  game.turn = 1
  assert(!canUndoMovement(game) && undoLastMovement(game) === null, 'enemy turn blocks undo')
  game.turn = 0
  const actor = game.map[3][1].unit!
  game.map[3][1].unit = null
  assert(!canUndoMovement(game) && undoLastMovement(game) === null, 'removed actor cannot be resurrected')
  game.map[3][1].unit = actor
  assert(endTurn(game), 'end turn succeeds')
  game.turn = 0
  assert(!canUndoMovement(game), 'new turn cannot undo old movement')
})

test('Pushers on either team can push every allied role without spending the recipients actions', () => {
  for (const team of [0, 1] as const) for (const unitID of [0, 1, 2, 3, 4] as const) {
    for (const moved of [false, true]) for (const attacked of [false, true]) {
      const map = field()
      map[2][1].unit = { unitID: 3, teamID: team }
      map[2][2].unit = { unitID, teamID: team }
      map[4][7].unit = { unitID: 0, teamID: team === 0 ? 1 : 0 }
      const game = createGame(map, () => 0)
      validateMovement(game, p(2, 1))
      game.turn = team
      const ally = game.map[2][2].unit!
      ally.moved = moved
      ally.attacked = attacked
      const before = JSON.stringify(game)
      const forecast = attackForecast(game, p(2, 1), p(2, 2))
      assert(forecast?.damage === 0 && forecast.push?.to.column === 3 && !forecast.push.blocked, 'allied push must have a legal one-cell destination and no direct damage')
      assert(previewUnit(game, p(2, 1)).targets.some(({ row, column }) => row === 2 && column === 2), 'allied target must appear in the shared target preview')
      assert(JSON.stringify(game) === before, 'allied forecast must leave the entire game unchanged')
      const outcome = engine.attackOutcome(game, p(2, 1), p(2, 2))
      assert(JSON.stringify(outcome) === JSON.stringify(forecast), 'allied forecast and actual outcome must agree exactly')
      assert(game.map[2][2].unit === null && game.map[2][3].unit === ally, 'push must move the same allied unit')
      assert(ally.moved === moved && ally.attacked === attacked, 'push must neither spend nor restore the recipients actions')
      assert(game.map[2][1].unit!.attacked && game.map[2][1].unit!.moved === (team === 0), 'Pusher must pay the original actor action cost for its team')
      assert(!attack(game, p(2, 1), p(2, 3)), 'spent Pusher must not push twice')
    }
  }
})

test('allied pushes preserve lethal water, safe bridges and actual collision damage on both teams', () => {
  for (const team of [0, 1] as const) for (const landing of ['water', 'bridge', 'mountain', 'building', 'unit', 'edge', 'fire']) {
    const map = field()
    map[2][1].unit = { unitID: 3, teamID: team }
    map[2][2].unit = { unitID: 0, teamID: team }
    map[4][7].unit = { unitID: 0, teamID: team === 0 ? 1 : 0 }
    if (landing === 'water' || landing === 'bridge') map[2][3].groundTypeID = 1
    if (landing === 'bridge') map[2][3].buildingID = 3
    if (landing === 'mountain') map[2][3].groundTypeID = 4
    if (landing === 'building') map[2][3].buildingID = 1
    if (landing === 'unit') map[2][3].unit = { unitID: 0, teamID: team }
    if (landing === 'edge') map[2].length = 3
    const game = createGame(map, () => 0)
    validateMovement(game, p(2, 1))
    game.turn = team
    const ally = game.map[2][2].unit!
    if (landing === 'fire') game.map[2][3].fireUntilRound = 3
    const before = JSON.stringify(game)
    const forecast = attackForecast(game, p(2, 1), p(2, 2))
    assert(forecast !== null, 'allied pushes must use the same terrain forecasts as offensive pushes')
    assert(JSON.stringify(game) === before, 'dangerous allied forecast must remain pure')
    assert(attack(game, p(2, 1), p(2, 2)), 'player/engine may choose a legal risky allied push')
    if (landing === 'water') {
      assert(forecast.defeated && forecast.effects[0]?.cause === 'water' && ally.health === 0 && game.map[2][3].unit === null, 'unbridged water must drown the ally exactly as announced')
    } else if (landing === 'bridge') {
      assert(!forecast.defeated && ally.health === 12 && game.map[2][3].unit === ally, 'bridge must preserve the pushed ally without water damage')
    } else if (landing === 'fire') {
      assert(forecast.effects[0]?.cause === 'fire' && ally.health === 11 && ally.burnUntilRound === 2, 'burning landing must preserve existing contact damage and future tick')
    } else {
      assert(forecast.push?.blocked === true && ally.health === 11 && game.map[2][2].unit === ally, 'blocked push must deal one collision damage without displacement')
      if (landing === 'unit') assert(game.map[2][3].unit?.health === 11, 'blocking unit must also take one collision damage')
      if (landing === 'building') assert(game.map[2][3].buildingHealth === 3, 'blocking building must also take one collision damage')
    }
  }
})

test('Cutter rejects allied targets while ranged roles and Pusher permit them without self-targeting', () => {
  for (const unitID of [0, 1, 2, 3] as const) {
    const map = field()
    map[2][1].unit = { unitID, teamID: 0 }
    map[2][2].unit = { unitID: 0, teamID: 0 }
    map[4][7].unit = { unitID: 0, teamID: 1 }
    const game = createGame(map, () => 0)
    const before = JSON.stringify(game)
    assert(attackForecast(game, p(2, 1), p(2, 1)) === null, 'self targeting must stay illegal')
    assert((attackForecast(game, p(2, 1), p(2, 2)) !== null) === (unitID !== 0), 'Cutter alone rejects direct allied targeting')
    assert(JSON.stringify(game) === before, 'rejected targets must leave all flags and state untouched')
  }
})

if (failures) throw new Error(`${failures} game checks failed`)
