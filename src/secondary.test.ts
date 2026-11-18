import { attackForecast, attackOutcome, createGame as createBalancedGame, endTurn, moveUnit, runEnemyTurn } from './game.js'
import type { Game } from './game.js'
import type { Cell } from './map.js'
import { secondaryObjectiveInfo } from './interaction.js'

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
type BonusID = 'no-unit-loss' | 'no-building-loss' | 'perfect-units' | 'perfect-buildings' | 'masterpiece'
type BonusGame = Game & { secondaryObjective: { id: BonusID, failed: boolean } }
const kinds: BonusID[] = ['no-unit-loss', 'no-building-loss', 'perfect-units', 'perfect-buildings', 'masterpiece']
function field(): Cell[][] {
  const map: Cell[][] = Array.from({ length: 6 }, () => Array.from({ length: 8 }, () => ({ groundTypeID: 2, buildingID: 0, unit: null })))
  map[0][7].buildingID = 1
  map[2][2].unit = { unitID: 0, teamID: 0 }
  map[2][3].unit = { unitID: 0, teamID: 1 }
  return map
}
function match(index: number, map = field()) { return createGame(map, () => (index + .1) / 5) as BonusGame }
for (const [index, kind] of kinds.entries()) {
  const game = match(index)
  assert(game.secondaryObjective?.id === kind && !game.secondaryObjective.failed, `startup must choose ${kind} exactly once`)
  for (const lost of [false, true]) {
    const damaged = match(index)
    if (lost) damaged.map[2][2].unit!.health = 4
    damaged.turn = 1
    attackOutcome(damaged, { row: 2, column: 3 }, { row: 2, column: 2 })
    assert(damaged.secondaryObjective.failed === (kind === 'perfect-units' || kind === 'masterpiece' || lost && kind === 'no-unit-loss'), `${kind}: distinguish injury from unit loss and ignore building-only conditions`)
  }
  for (const destroyed of [false, true]) {
    const map = field()
    map[2][4].buildingID = 1
    map[2][3].unit!.unitID = 2
    const damaged = match(index, map)
    if (destroyed) damaged.map[2][4].buildingHealth = 2
    damaged.enemyIntents[0].offset = { row: 0, column: 1 }
    endTurn(damaged)
    runEnemyTurn(damaged)
    assert(damaged.winner === null, 'losing bonus must not defeat primary mission while protected building and units remain')
    assert(damaged.secondaryObjective.failed === (kind === 'perfect-buildings' || kind === 'masterpiece' || destroyed && kind === 'no-building-loss'), `${kind}: distinguish building injury from destruction and ignore unit-only conditions`)
  }
  const before = JSON.stringify(game.secondaryObjective)
  assert(moveUnit(game, { row: 2, column: 2 }, { row: 2, column: 2 }), 'validate objective attack movement')
  attackOutcome(game, { row: 2, column: 2 }, { row: 2, column: 3 })
  assert(JSON.stringify(game.secondaryObjective) === before, 'hurting enemies cannot fail a player bonus')
}
const map = field()
map[2][4].unit = { unitID: 0, teamID: 0 }
const preview = match(2, map)
preview.map[2][2].unit!.unitID = 2
preview.map[2][3].unit!.health = 2
attackForecast(preview, { row: 2, column: 2 }, { row: 2, column: 3 })
assert(!preview.secondaryObjective.failed, 'preview must never fail live bonus')
assert(moveUnit(preview, { row: 2, column: 2 }, { row: 2, column: 2 }), 'validate collateral attack movement')
attackOutcome(preview, { row: 2, column: 2 }, { row: 2, column: 3 })
assert(preview.secondaryObjective.failed && preview.winner === 0, 'collateral friendly damage fails bonus while allowing primary victory')
assert(secondaryObjectiveInfo(preview).state === 'failed', 'result must distinguish primary victory from failed bonus')
assert(secondaryObjectiveInfo(preview).reason === 'Unité alliée blessée (Grenade) · impact, −1 PV', 'victory explains the allied injury that lost the bonus')

const buildingMap = field()
buildingMap[2][3].unit = null
buildingMap[2][3].buildingID = 1
buildingMap[0][3].unit = { unitID: 2, teamID: 1 }
const damagedBuilding = match(3, buildingMap)
damagedBuilding.turn = 1
const from = { row: 0, column: 3 }, target = { row: 2, column: 3 }
assert(attackForecast(damagedBuilding, from, target) !== null, 'building damage is forecastable')
assert(!secondaryObjectiveInfo(damagedBuilding).reason, 'forecast cannot record a live failure reason')
const buildingHit = attackOutcome(damagedBuilding, from, target)
assert(buildingHit !== null && damagedBuilding.map[2][3].buildingHealth! > 0, 'allied building survives its first hit')
assert(secondaryObjectiveInfo(damagedBuilding).reason === 'Bâtiment allié endommagé · impact, −2 PV', 'Perfect bâtiments explains nonlethal damage')
const firstAndLater = match(4, buildingMap)
firstAndLater.turn = 1
const blast = attackOutcome(firstAndLater, from, target)
assert(blast?.effects.some(effect => effect.team === 0) === true, 'same blast also damages an ally')
assert(secondaryObjectiveInfo(firstAndLater).reason === secondaryObjectiveInfo(damagedBuilding).reason, 'the first disqualifying event survives later allied damage')
firstAndLater.map[0][3].unit!.attacked = false
firstAndLater.map[2][3].buildingHealth = 1
assert(attackOutcome(firstAndLater, from, target)?.defeated === true, 'next blast destroys the building')
assert(secondaryObjectiveInfo(firstAndLater).reason === secondaryObjectiveInfo(damagedBuilding).reason, 'later destruction keeps the original reason')

const lostBuilding = match(1, buildingMap)
lostBuilding.turn = 1
lostBuilding.map[2][3].buildingHealth = 1
attackOutcome(lostBuilding, from, target)
assert(secondaryObjectiveInfo(lostBuilding).reason === 'Bâtiment allié détruit · impact, −1 PV', 'building loss describes actual capped damage and destruction')
const legacy = match(0)
legacy.secondaryObjective.failed = true
assert(secondaryObjectiveInfo(legacy).state === 'failed' && !secondaryObjectiveInfo(legacy).reason, 'legacy failed objective still renders without a reason')

const victory = match(0)
victory.map[2][3].unit!.health = 4
assert(moveUnit(victory, { row: 2, column: 2 }, { row: 2, column: 2 }), 'validate winning attack movement')
attackOutcome(victory, { row: 2, column: 2 }, { row: 2, column: 3 })
assert(secondaryObjectiveInfo(victory).state === 'complete', 'undamaged victory earns secondary objective')
const ongoing = match(2)
assert(secondaryObjectiveInfo(ongoing).state === 'active', 'bonus remains pending while mission runs')
ongoing.turn = 1
attackOutcome(ongoing, { row: 2, column: 3 }, { row: 2, column: 2 })
ongoing.turn = 0
ongoing.map[2][3].unit!.health = 4
moveUnit(ongoing, { row: 2, column: 1 }, { row: 2, column: 2 })
attackOutcome(ongoing, { row: 2, column: 2 }, { row: 2, column: 3 })
assert(ongoing.winner === 0 && ongoing.secondaryObjective.failed, 'injury failure remains permanent until a new match')
assert(!match(2).secondaryObjective.failed, 'new match resets secondary objective progress')
console.log('✓ five random secondary goals track actual friendly/building injury and loss, preserve main outcome, ignore forecasts and reset per match')
